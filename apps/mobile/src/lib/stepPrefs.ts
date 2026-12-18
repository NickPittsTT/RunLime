import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { stepGoal } from '@runlime/shared/training';

const preferences = z.strictObject({ goal:stepGoal.optional(), connected:z.boolean() });
const key = (id:string) => 'steps.'+id;
const options = { keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
// Serialise writes and sign-out removal, including a pending save.
let pending = Promise.resolve();
function queue(operation:()=>Promise<void>) {
  const next = pending.then(operation);
  pending = next.catch(() => undefined);
  return next;
}
export async function loadSteps(id:string) {
  await pending;
  const value = await SecureStore.getItemAsync(key(id),options);
  return preferences.parse(value ? JSON.parse(value) : { connected:false });
}
export function saveSteps(id:string,value:z.infer<typeof preferences>) {
  const raw = JSON.stringify(preferences.parse(value));
  return queue(() => SecureStore.setItemAsync(key(id),raw,options));
}
export function forgetSteps(id:string) {
  return queue(() => SecureStore.deleteItemAsync(key(id),options));
}
