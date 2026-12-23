import { z } from 'zod';
import { getKept, runOwner, setKept } from './runDb';
import { supabase } from './supabase';

/**
 * Monthly challenge, friends part (message 2026-12-21-11 §9). Separate from the Coach store on purpose: the only thing
 * sent is "this account joined, this month", and only after the person turns it on. Never progress, never Coach data.
 */
const friend = z.object({ id: z.string(), display_name: z.string(), nickname: z.string().nullable().optional().transform((v) => v ?? null), avatar_path: z.string().nullable().optional().transform((v) => v ?? null) });
const reply = z.object({ sharing: z.boolean(), friends: z.array(friend) });
export type ChallengeFriends = z.infer<typeof reply>;

export async function challengeFriends(): Promise<ChallengeFriends> {
  const { data, error } = await supabase.rpc('challenge_friends');
  if (error) throw error;
  return reply.parse(data);
}
// One change at a time, in the order pressed: the last one wins on the server too.
let chain: Promise<unknown> = Promise.resolve();
export function shareChallenge(on: boolean): Promise<void> {
  const user = runOwner();
  // FA-11: "take me off the list" is kept on the phone until the server confirms it. Joining again replaces it.
  if (!on) setWaiting(user, true);
  const run = chain.then(() => send(on, user));
  chain = run.catch(() => undefined);
  return run;
}
async function send(on: boolean, user: string | null) {
  if (user !== runOwner()) throw new Error('Another account is signed in');
  const { error } = await supabase.rpc('share_challenge', { p_on: on });
  if (error) throw error;
  setWaiting(user, false);
}

const KEY = 'challenge_off';
const waitingFor = () => getKept<string[]>(KEY) ?? [];
const listeners = new Set<() => void>();
function setWaiting(user: string | null, on: boolean) {
  if (!user) return;
  const rest = waitingFor().filter((u) => u !== user);
  const next = on ? [...rest, user] : rest;
  setKept(KEY, next.length ? next : null);
  listeners.forEach((l) => l());
}
/** True while friends may still see "I joined" although the signed-in person took it back. */
export const unshareWaiting = (): boolean => {
  const user = runOwner();
  return !!user && waitingFor().includes(user);
};
export function onUnshareChange(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
let trying: Promise<void> | null = null;
/** At every opening of the app, on the challenge screen and with Try again. Never rejects. */
export function retryUnshare(): Promise<void> {
  if (!unshareWaiting()) return Promise.resolve();
  const user = runOwner();
  trying ??= (chain = chain.then(() => (unshareWaiting() ? send(false, user) : undefined)).catch(() => undefined)).then(() => undefined).catch(() => undefined).finally(() => {
    trying = null;
  });
  return trying;
}
