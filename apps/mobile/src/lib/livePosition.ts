import { z } from 'zod';
import { getState, setState } from './runDb';
import { supabase } from './supabase';
import { readPublicSetting } from './settings';

export interface Sharing { owner: string; id: string; run: string; expires: number; interval: number; sent: number; until: number; ttl: number }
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
  setState('share', { owner,run,id,expires:Date.parse(expires),interval:Number(gap)*1000,sent:0,until:Date.now()+duration,ttl:duration } satisfies Sharing);
  return id;
}
export async function stopSharing(expected?:string) {
  const s = currentShare();
  if (expected && s?.id !== expected) return false;
  generation++;
  if (!s?.id || !s.run) return true;
  setState('share', null);
  return close(s.id);
}
export async function sendPosition(run: string, fix: { timestamp:number; coords:{ latitude:number; longitude:number } }) {
  const s = currentShare();
  if (!s || s.run !== run || fix.timestamp - s.sent < s.interval) return;
  if (Date.now() >= Math.min(s.until,s.expires)) return stopSharing();
  // Discard delayed background batches before coordinates reach the network.
  if (!Number.isFinite(fix.timestamp) || fix.timestamp<=Date.now()-s.ttl || fix.timestamp>Date.now()+5000) return;
  setState('share',{ ...s,sent:fix.timestamp });
  const owner = await currentOwner();
  if (currentShare()?.id !== s.id || currentShare()?.sent !== fix.timestamp) return;
  if (!owner || owner !== s.owner) return stopSharing(s.id);
  if (Date.now() >= Math.min(s.until,s.expires,fix.timestamp+s.ttl)) return stopSharing(s.id);
  const { data,error } = await supabase.rpc('live_fix',{ p_id:s.id, p_lat:fix.coords.latitude, p_lng:fix.coords.longitude, p_at:new Date(fix.timestamp).toISOString() });
  const latest = currentShare();
  if (latest?.id !== s.id || latest.sent !== fix.timestamp) return;
  if (!error && data === true) setState('share',{ ...latest,until:Math.min(Date.now(),fix.timestamp)+s.ttl });
  else if (!error) return stopSharing(s.id);
}
