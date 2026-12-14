import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { createChunkedStorage } from './chunkedSecureStore';

const store = createChunkedStorage(SecureStore);
const key = (user:string) => 'training.plans.' + user;
const schema = z.record(z.string(),z.string());

export async function plansFor(user:string) {
  const raw = await store.getItem(key(user));
  return raw ? schema.parse(JSON.parse(raw)) : {};
}
export async function writePlan(user:string, race:string, raw?:string) {
  const plans = await plansFor(user);
  if (raw) plans[race] = raw;
  else delete plans[race];
  await store.setItem(key(user),JSON.stringify(plans));
}
export const clearPlans = (user:string) => store.removeItem(key(user));
