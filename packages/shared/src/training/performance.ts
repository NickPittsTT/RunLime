import { z } from 'zod';
import { day } from './calendar';

export const limits = z.object({
  fastestSPerKm: z.number().positive().default(155),
  maxAgeDays: z.int().nonnegative().default(90),
  minDistanceM: z.number().positive().default(3000),
  maxDistanceM: z.number().positive().default(42195),
}).refine(l => l.minDistanceM <= l.maxDistanceM).prefault({});
export const activity = z.object({
  date: day, distanceM: z.number().positive(), movingS: z.number().positive(),
  type: z.enum(['run', 'walk']),
  speedStatus: z.enum(['counted', 'approved', 'review', 'excluded', 'rejected']).optional(),
});
export type Activity = z.input<typeof activity>;
export const pace = (run: Activity | z.output<typeof activity>) => run.movingS / run.distanceM * 1000;

/** Riegel power law, using only recent tracked efforts cleared by the speed checks. */
export function predict(run: z.output<typeof activity>, today: number, metres: number, policy: z.output<typeof limits>) {
  if (run.type !== 'run' || (run.speedStatus !== 'counted' && run.speedStatus !== 'approved') ||
      run.date > today || today - run.date > policy.maxAgeDays ||
      run.distanceM < policy.minDistanceM || run.distanceM > policy.maxDistanceM ||
      pace(run) < policy.fastestSPerKm) return null;
  const seconds = run.movingS * (metres / run.distanceM) ** 1.06;
  return Number.isFinite(seconds) && seconds >= metres * policy.fastestSPerKm / 1000 ? seconds : null;
}
