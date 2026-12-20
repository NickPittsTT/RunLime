import { z } from 'zod';
import { day, dateOf } from './calendar';

/**
 * Daily steps from the phone's step counter (owner message 2026-12-20-02 §4: fallback when Health Connect is missing
 * or refused). The counter counts every step since the phone last started, so steps between two readings are the
 * difference between them. Readings stay on the phone; this turns them into one total per Trinidad and Tobago day.
 *
 * Honest limits, shown in the app as "partial":
 * - steps between two readings on different days go to the later day, and both days are partial;
 * - readings more than one midnight apart are not attributed to any day (the days in between stay unknown);
 * - a restart resets the counter, so steps since the last reading before it are lost (that day is partial);
 * - the first day only counts from the first reading.
 */
export const sensorSample = z.strictObject({
  /** When the reading was taken (epoch ms). */
  at: z.number().int().positive(),
  /** Counter value since the phone started. */
  counter: z.number().nonnegative().finite(),
  /** When the phone started (epoch ms, estimated from the uptime clock). */
  boot: z.number().int().positive(),
});
export type SensorSample = z.infer<typeof sensorSample>;

/** A restart is assumed when the estimated start time moves by more than this (clock jitter is milliseconds). */
export const BOOT_TOLERANCE_MS = 60_000;
/** Faster than this over an interval is rejected, not counted (people sustain under about 3.5 steps a second). */
export const MAX_STEPS_PER_SECOND = 5;

const ttDay = (ms: number) => day.parse(new Date(ms).toISOString());

export function sensorDays(raw: unknown, dates: string[]) {
  const samples = z.array(sensorSample).parse(raw)
    .slice().sort((a, b) => a.at - b.at || a.counter - b.counter);
  const wanted = new Set(dates);
  const counts = new Map<string, number>();
  const partial = new Set<string>();
  const mark = (from: number, to: number) => {
    for (let d = from; d <= to; d++) partial.add(dateOf(d));
  };
  const add = (d: number, steps: number) => {
    const date = dateOf(d);
    counts.set(date, (counts.get(date) ?? 0) + steps);
  };
  if (samples[0]) mark(ttDay(samples[0].at), ttDay(samples[0].at));
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1]!;
    const b = samples[i]!;
    if (b.at === a.at) continue;
    const from = ttDay(a.at);
    const to = ttDay(b.at);
    const delta = b.counter - a.counter;
    const restarted = Math.abs(b.boot - a.boot) > BOOT_TOLERANCE_MS || delta < 0;
    if (restarted || delta > MAX_STEPS_PER_SECOND * ((b.at - a.at) / 1000)) {
      mark(from, to);
      continue;
    }
    if (to === from) add(to, Math.round(delta));
    else if (to === from + 1) {
      add(to, Math.round(delta));
      mark(from, to);
    } else {
      // More than one midnight between readings: the split is unknown, so nothing is attributed.
      mark(from, from);
      mark(to, to);
    }
  }
  return {
    rows: dates.filter(date => counts.has(date)).map(date => ({ date, count: counts.get(date)! })),
    partial: [...partial].filter(date => wanted.has(date)).sort().reverse(),
  };
}

/** Keep readings inside the history window (plus one day, so the first day can still be differenced). */
export function pruneSamples(raw: unknown, now: string, days: number) {
  const first = day.parse(now) - z.int().min(1).max(30).parse(days);
  return z.array(sensorSample).parse(raw).filter(s => ttDay(s.at) >= first);
}
