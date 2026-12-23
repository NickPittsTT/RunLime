import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { supabase } from './supabase';

// Slice 6.12: race-day home card. Today's race (Going or checked in) and where the runner is in the three steps.
const raceDaySchema = z.object({
  event_id: z.string(),
  name: z.string(),
  starts_at: z.string(),
  timezone: z.string(),
  opens_at: z.string(),
  closes_at: z.string(),
  checked_in: z.boolean(),
  run_id: z.string().nullable(),
  run_counts: z.boolean(),
});
export type RaceDay = z.infer<typeof raceDaySchema>;

/** Today's race, null when there is none, 'unknown' when it could not be checked (no connection). */
export async function checkRaceDay(): Promise<RaceDay | null | 'unknown'> {
  try {
    const { data, error } = await supabase.rpc('my_race_day');
    if (error) return 'unknown';
    const parsed = raceDaySchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return 'unknown';
  }
}
export async function loadRaceDay(): Promise<RaceDay | null> {
  const today = await checkRaceDay();
  return today === 'unknown' ? null : today;
}

// Whether the finisher card was shared is known only on this phone (the share sheet tells us nothing more).
const SHARED = 'runlime.finisherShared.v1';
export async function markFinisherShared(eventId: string): Promise<void> {
  try {
    const ids = new Set<string>(JSON.parse((await AsyncStorage.getItem(SHARED)) ?? '[]') as string[]);
    ids.add(eventId);
    await AsyncStorage.setItem(SHARED, JSON.stringify([...ids].slice(-50)));
  } catch {
    // a tick that doesn't stick is harmless
  }
}
export async function finisherShared(eventId: string): Promise<boolean> {
  try {
    return (JSON.parse((await AsyncStorage.getItem(SHARED)) ?? '[]') as string[]).includes(eventId);
  } catch {
    return false;
  }
}

export type StepState = 'done' | 'next' | 'later';
/** Check in → Start run (linked) → Share finisher card; the first step not done is "next". */
export function raceDaySteps(d: RaceDay, shared: boolean): { checkIn: StepState; run: StepState; share: StepState } {
  const done = [d.checked_in, d.run_id !== null, shared && d.run_counts];
  const next = done.indexOf(false);
  const s = (i: number): StepState => (done[i] ? 'done' : i === next ? 'next' : 'later');
  return { checkIn: s(0), run: s(1), share: s(2) };
}
