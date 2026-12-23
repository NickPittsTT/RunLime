import { z } from 'zod';
import { deadline } from './deadline';
import { getKept, getState, runOwner, setKept, setState } from './runDb';
import { supabase } from './supabase';
import { readPublicSetting } from './settings';
import { NO_SIGNAL, NO_SIGNAL_MS, SIGNAL_BACK, armNoSignal, disarmNoSignal, liveAlert } from './liveAlerts';

/**
 * until = when the share goes stale without a new accepted fix (shown as "no signal"; the link stays open).
 * accepted = time of the last accepted fix (or the start); noSignal = the runner was told there is no signal.
 * MR7-01: a gap never ends sharing; only the runner, the end of the run or expires does.
 */
export interface Sharing { owner: string; id: string; run: string; expires: number; interval: number; sent: number; until: number; ttl: number; accepted?: number; noSignal?: boolean; armed?: boolean; names?: string[] }
export const currentShare = () => getState<Sharing>('share');
let opening = false;
let generation = 0;
async function currentOwner() {
  return (await supabase.auth.getSession()).data.session?.user.id;
}

/**
 * FA-05 / IR-10: a link stays on this list until the server confirms it is closed, or it has expired. The list outlives
 * the run, the screen and the app, and each link is only ever closed with its own account's sign-in: the server ignores
 * anybody else's request without an error, so asking as the wrong account would look like a success.
 */
interface Closing { id:string; owner:string; expires:number }
const CLOSING = 'live_closing';
const CLOSED = 'live_closed';
export const RETRY_CLOSE_MS = 15_000;
const CLOSE_TIMEOUT_MS = 10_000;
const pending = () => getKept<Closing[]>(CLOSING) ?? [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(f => f());
let trying = 0;
let lastTry = 0;
let chain: Promise<unknown> = Promise.resolve();

function closed(item:Closing) {
  setKept(CLOSING,pending().filter(x => x.id !== item.id));
  setKept(CLOSED,{ owner:item.owner });
}
async function tryClose(item:Closing) {
  return await askToClose(item) || Date.now() >= item.expires; // the server shows nothing after that time
}
async function askToClose(item:Closing) {
  let done: (() => void) | undefined;
  try {
    if (await currentOwner() !== item.owner) return false;
    const answer = await Promise.race([
      supabase.rpc('close_live',{ p_id:item.id }),
      new Promise<null>(resolve => { done = deadline(CLOSE_TIMEOUT_MS,() => resolve(null)); }),
    ]);
    return !!answer && !answer.error && await currentOwner() === item.owner;
  } catch { return false; }
  finally { done?.(); }
}
/** Tries every link still open; one attempt at a time. */
export function retryClosing():Promise<void> {
  lastTry = Date.now();
  const run = chain.then(async () => {
    if (!pending().length) return;
    trying++; changed();
    try { for (const item of pending()) if (await tryClose(item)) closed(item); }
    finally { trying--; changed(); }
  });
  chain = run.catch(() => undefined);
  return run;
}
async function closeLink(item:Closing) {
  setKept(CLOSING,[...pending().filter(x => x.id !== item.id),item]);
  await retryClosing();
  return !pending().some(x => x.id === item.id);
}

export type ClosingNotice = { state:'closing' } | { state:'waiting'; until:number } | { state:'closed' };
/** What to tell the signed-in runner about the last live link they stopped; null = nothing. */
export function closingNotice():ClosingNotice | null {
  const owner = runOwner();
  const mine = pending().filter(x => x.owner === owner);
  if (mine.length) return trying ? { state:'closing' } : { state:'waiting',until:Math.max(...mine.map(x => x.expires)) };
  return owner && getKept<{ owner:string }>(CLOSED)?.owner === owner ? { state:'closed' } : null;
}
export function dismissClosed() { setKept(CLOSED,null); changed(); }
export function onClosingChange(listener:() => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** The followers chosen last time by this account; the Emergency screen offers them first (21-12). */
export function lastPeople():string[] {
  const kept = getKept<{ owner:string; ids:string[] }>('share_people');
  return kept && kept.owner === runOwner() ? kept.ids : [];
}

export async function beginSharing(run:string,ids:string[],names?:string[]) {
  if (opening || currentShare()) throw new Error('Sharing already started');
  opening = true;
  const token = ++generation;
  try {
    const owner = await currentOwner();
    if (!owner || token !== generation) return;
    return await open(run,ids,owner,token,names);
  } finally { opening = false; }
}
async function open(run: string, ids: string[], owner:string, token:number, names?:string[]) {
  const [gap, ttl] = await Promise.all([readPublicSetting('live.interval_seconds',12), readPublicSetting('live.stale_seconds',45)]);
  if (token !== generation) return;
  const { data, error } = await supabase.rpc('open_live', { p_contacts: ids });
  if (error) throw error;
  const { id, expires } = z.object({ id:z.uuid(), expires:z.iso.datetime({ offset:true }) }).parse(data);
  if (owner !== await currentOwner() || token !== generation || getState<{ id:string; stopRequestedAt?:number }>('active')?.id !== run || getState<{stopRequestedAt?:number}>('active')?.stopRequestedAt) {
    await closeLink({ id,owner,expires:Date.parse(expires) });
    return;
  }
  const duration = Number(ttl) * 1000;
  const now = Date.now();
  setState('share', { owner,run,id,expires:Date.parse(expires),interval:Number(gap)*1000,sent:0,until:now+duration,ttl:duration,accepted:now,...(names ? { names } : {}) } satisfies Sharing);
  // The server keeps one link per runner: this one has replaced any older link still waiting to be closed.
  setKept(CLOSING,pending().filter(x => x.owner !== owner));
  setKept(CLOSED,null);
  setKept('share_people',{ owner,ids });
  changed();
  const armed = await armNoSignal(now, Date.parse(expires));
  const s = currentShare();
  if (s?.id !== id) { void disarmNoSignal(); return; } // stopped while the warning was being booked
  setState('share', { ...s, armed });
  return id;
}
export async function stopSharing(expected?:string) {
  const s = currentShare();
  if (expected && s?.id !== expected) return false;
  generation++;
  if (!s?.id || !s.run) return true;
  setState('share', null); // sending stops here, at once, connection or not
  void disarmNoSignal();
  return closeLink({ id:s.id,owner:s.owner,expires:s.expires });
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
  // A run still recording after sharing stopped: a good moment to finish closing the link.
  if (Date.now() - lastTry >= RETRY_CLOSE_MS && pending().length) void retryClosing();
  const s = currentShare();
  if (!s || s.run !== run) return;
  if (Date.now() >= s.expires) return stopSharing();
  await checkSignal();
  if (fix.timestamp - s.sent < s.interval) return;
  // Discard delayed background batches before coordinates reach the network (the server refuses them too).
  if (!Number.isFinite(fix.timestamp) || fix.timestamp<=Date.now()-s.ttl || fix.timestamp>Date.now()+5000) return;
  const before = currentShare();
  if (before?.id !== s.id) return; // IR-10: stopped while waiting; never bring the old share back
  setState('share',{ ...before,sent:fix.timestamp });
  const owner = await currentOwner();
  if (currentShare()?.id !== s.id || currentShare()?.sent !== fix.timestamp) return;
  // Nobody for a moment: a sign-in that could not be renewed without a connection. That is a gap too (MR7-01); a real
  // sign-out stops the sharing itself (session.tsx).
  if (!owner) return;
  if (owner !== s.owner) return stopSharing(s.id);
  const { data,error } = await supabase.rpc('live_fix',{ p_id:s.id, p_lat:fix.coords.latitude, p_lng:fix.coords.longitude, p_at:new Date(fix.timestamp).toISOString() });
  const latest = currentShare();
  if (latest?.id !== s.id || latest.sent !== fix.timestamp) return;
  if (!error && data === true) {
    const now = Date.now();
    setState('share',{ ...latest,until:Math.min(now,fix.timestamp)+s.ttl,accepted:now,noSignal:false });
    const armed = await armNoSignal(now, latest.expires);
    const after = currentShare();
    if (after?.id !== s.id) return void disarmNoSignal(); // stopped meanwhile: no late "no signal" warning
    setState('share',{ ...after,armed });
    if (latest.noSignal) await liveAlert(SIGNAL_BACK);
  }
  // Refused without an error: the link is gone (expired, closed or every chosen follower removed).
  else if (!error) return stopSharing(s.id);
  // A network error is a gap: keep sharing and try again with the next fix.
}
