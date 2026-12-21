import { z } from 'zod';
import { getState, setState } from './runDb';
import { supabase } from './supabase';
import { readPublicSetting } from './settings';
import { NO_SIGNAL, NO_SIGNAL_MS, SIGNAL_BACK, armNoSignal, disarmNoSignal, liveAlert } from './liveAlerts';

/**
 * until = when the share goes stale without a new accepted fix (shown as "no signal"; the link stays open).
 * accepted = time of the last accepted fix (or the start); noSignal = the runner was told there is no signal.
 * MR7-01: a gap never ends sharing; only the runner, the end of the run or expires does.
 */
export interface Sharing { owner: string; id: string; run: string; expires: number; interval: number; sent: number; until: number; ttl: number; accepted?: number; noSignal?: boolean; armed?: boolean }
export const currentShare = () => getState<Sharing>('share');
let opening = false;
let generation = 0;
async function currentOwner() {
  return (await supabase.auth.getSession()).data.session?.user.id;
}
async function close(id:string) {
  try {
    const { error } = await supabase.rpc('close_live',{ p_id:id });
    return !error;
  } catch { return false; }
}

export async function beginSharing(run:string,ids:string[]) {
  if (opening || currentShare()) throw new Error('Sharing already started');
  opening = true;
  const token = ++generation;
  try {
    const owner = await currentOwner();
    if (!owner || token !== generation) return;
    return await open(run,ids,owner,token);
  } finally { opening = false; }
}
async function open(run: string, ids: string[], owner:string, token:number) {
  const [gap, ttl] = await Promise.all([readPublicSetting('live.interval_seconds',12), readPublicSetting('live.stale_seconds',45)]);
  if (token !== generation) return;
  const { data, error } = await supabase.rpc('open_live', { p_contacts: ids });
  if (error) throw error;
  const { id, expires } = z.object({ id:z.uuid(), expires:z.iso.datetime({ offset:true }) }).parse(data);
  if (owner !== await currentOwner() || token !== generation || getState<{ id:string; stopRequestedAt?:number }>('active')?.id !== run || getState<{stopRequestedAt?:number}>('active')?.stopRequestedAt) {
    await close(id);
    return;
  }
  const duration = Number(ttl) * 1000;
  const now = Date.now();
  setState('share', { owner,run,id,expires:Date.parse(expires),interval:Number(gap)*1000,sent:0,until:now+duration,ttl:duration,accepted:now } satisfies Sharing);
  setState('share_people', ids); // the Emergency screen offers the same people first (21-12)
  const armed = await armNoSignal(now, Date.parse(expires));
  const s = currentShare();
  if (s?.id === id) setState('share', { ...s, armed });
  return id;
}
export async function stopSharing(expected?:string) {
  const s = currentShare();
  if (expected && s?.id !== expected) return false;
  generation++;
  if (!s?.id || !s.run) return true;
  setState('share', null);
  void disarmNoSignal();
  return close(s.id);
}
/** True while the share has had a recent accepted fix; false means "no signal" (followers see the last position). */
export const shareFresh = (s:Sharing, now=Date.now()) => now < s.until;

/** Marks "no signal" once no fix has been accepted for 2 minutes. The warning itself was booked in advance (MR7-05);
 *  only if booking failed does the app post it here. Called on every GPS fix and by the run screen. */
export async function checkSignal(now=Date.now()) {
  const s = currentShare();
  if (!s || s.noSignal || now >= s.expires || now - (s.accepted ?? now) < NO_SIGNAL_MS) return;
  setState('share',{ ...s,noSignal:true });
  if (!s.armed) await liveAlert(NO_SIGNAL);
}

export async function sendPosition(run: string, fix: { timestamp:number; coords:{ latitude:number; longitude:number } }) {
  const s = currentShare();
  if (!s || s.run !== run) return;
  if (Date.now() >= s.expires) return stopSharing();
  await checkSignal();
  if (fix.timestamp - s.sent < s.interval) return;
  // Discard delayed background batches before coordinates reach the network (the server refuses them too).
  if (!Number.isFinite(fix.timestamp) || fix.timestamp<=Date.now()-s.ttl || fix.timestamp>Date.now()+5000) return;
  const before = currentShare() ?? s;
  setState('share',{ ...before,sent:fix.timestamp });
  const owner = await currentOwner();
  if (currentShare()?.id !== s.id || currentShare()?.sent !== fix.timestamp) return;
  if (!owner || owner !== s.owner) return stopSharing(s.id);
  const { data,error } = await supabase.rpc('live_fix',{ p_id:s.id, p_lat:fix.coords.latitude, p_lng:fix.coords.longitude, p_at:new Date(fix.timestamp).toISOString() });
  const latest = currentShare();
  if (latest?.id !== s.id || latest.sent !== fix.timestamp) return;
  if (!error && data === true) {
    const now = Date.now();
    setState('share',{ ...latest,until:Math.min(now,fix.timestamp)+s.ttl,accepted:now,noSignal:false });
    const armed = await armNoSignal(now, latest.expires);
    const after = currentShare();
    if (after?.id === s.id) setState('share',{ ...after,armed });
    if (latest.noSignal) await liveAlert(SIGNAL_BACK);
  }
  // Refused without an error: the link is gone (expired, closed or every chosen follower removed).
  else if (!error) return stopSharing(s.id);
  // A network error is a gap: keep sharing and try again with the next fix.
}
