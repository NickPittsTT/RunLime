import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { stepGoal } from '@runlime/shared/training';
import { settled } from './removals';
import { stopSensor } from './stepSensor';

// source: where daily totals come from (absent = Health Connect or Apple Health, as before).
const preferences = z.strictObject({ goal:stepGoal.optional(), connected:z.boolean(), source:z.enum(['health','sensor']).optional() });
export type StepPrefs = z.infer<typeof preferences>;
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
  return queue(async () => {
    await SecureStore.setItemAsync(key(id),raw,options);
    settled(id,'steps');
  });
}
/** Off switch, sign-out and account change: stops the 15-minute step reading and deletes readings and preferences. */
export function forgetSteps(id:string) {
  // FA-10: the choice "off" is stored first, then the phone's reading is stopped. Rejects when either fails, so the
  // screen never says "off" while readings may go on.
  return queue(async () => {
    await SecureStore.deleteItemAsync(key(id),options);
    await stopSensor(id);
  });
}
