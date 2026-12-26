import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { createChunkedStorage } from './chunkedSecureStore';
import { owed, settled } from './removals';

const store = createChunkedStorage(SecureStore);
const key = (user:string) => 'training.plans.' + user;
const schema = z.record(z.string(),z.string());
export const savedPlan = z.object({
  today:z.iso.date(), level:z.enum(['beginner','intermediate']), runsPerWeek:z.int().min(2).max(5),
  distanceKm:z.union([z.literal(5),z.literal(10),z.literal(21.1)]),
  recent:z.object({weeklyMinutes:z.number().nonnegative()}).optional(),
  revision:z.string().default('legacy'), links:z.record(z.iso.date(),z.string().min(1)).default({}),
});
export type SavedPlan = z.infer<typeof savedPlan>;
export type PlanLink = { owner:string; key:string; revision:string; date:string };

// A run save, replacement or sign-out must not race another read-modify-write.
let pending = Promise.resolve();
function queue<T>(operation:()=>Promise<T>) {
  const next = pending.then(operation);
  pending = next.then(()=>undefined,()=>undefined);
  return next;
}
async function read(user:string) {
  // IR13-04: "Remove plan" that has not worked yet comes first: the old plans are never read again.
  if (owed(user).includes('plans')) {
    await store.removeItem(key(user));
    settled(user,'plans');
  }
  const raw = await store.getItem(key(user));
  return raw ? schema.parse(JSON.parse(raw)) : {};
}
export function loadPlan(user:string,race:string) {
  return queue(async () => {
    const raw = (await read(user))[race];
    return raw ? savedPlan.parse(JSON.parse(raw)) : undefined;
  });
}
// Invalidate a pending or visible preview before a local race change is queued.
const listeners = new Set<(owner:string)=>void>();
export function onRaceChange(listener:(owner:string)=>void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function notify(owner:string) {
  for (const listener of listeners) listener(owner);
}
export function writePlan(user:string,race:string,plan?:SavedPlan) {
  notify(user);
  return queue(async () => {
    const plans = await read(user);
    if (plan) plans[race] = JSON.stringify(plan);
    else delete plans[race];
    await store.setItem(key(user),JSON.stringify(plans));
  });
}
export function linkRun(link:PlanLink,id?:string) {
  return queue(async () => {
    const plans=await read(link.owner);
    const raw=plans[link.key];
    if (!raw) return;
    const plan=savedPlan.parse(JSON.parse(raw));
    if (plan.revision!==link.revision) return;
    if (id) {
      if (plan.links[link.date] || Object.values(plan.links).includes(id)) return;
      plan.links[link.date]=id;
    } else delete plan.links[link.date];
    plans[link.key]=JSON.stringify(plan);
    await store.setItem(key(link.owner),JSON.stringify(plans));
    return plan;
  });
}
/** Is a race plan of this account on this phone? */
export function plansOnPhone(user:string) {
  return queue(async () => Object.keys(await read(user)).length > 0);
}
export function clearPlans(user:string) {
  notify(user);
  return queue(()=>store.removeItem(key(user)));
}

/** A race plan made on the screen that RunLime no longer has (B12-2): the person moves it to Train for an event or removes
 *  it. It holds nothing back. `plan` is missing when it can't be read: then it can only be removed. */
export type OldPlan = { key:string; raceId:string; date:string; plan?:SavedPlan };
export function oldPlans(user:string):Promise<OldPlan[]> {
  return queue(async () => Object.entries(await read(user)).map(([k,raw]) => {
    let plan:SavedPlan|undefined;
    try { plan = savedPlan.parse(JSON.parse(raw)); } catch { plan = undefined; }
    return { key:k, raceId:k.slice(('plan.'+user+'.').length,-11), date:k.slice(-10), plan };
  }));
}
