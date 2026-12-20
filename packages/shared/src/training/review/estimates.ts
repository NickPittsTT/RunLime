import { z } from 'zod';
import { activity, type Activity } from '../performance';

// Only use evidence already available from a tracked race. No perceived effort inference.
export const evidence = activity.extend({
  trackedRace: z.boolean().optional(),
  elapsedS: z.number().positive().optional(),
});
export type Effort = z.input<typeof evidence>;

export function comparable(run: z.output<typeof evidence>, targetM: number, maxRatio: number) {
  return run.trackedRace === true && run.elapsedS === run.movingS &&
    Math.max(run.distanceM, targetM) <= Math.min(run.distanceM, targetM) * maxRatio + 1e-6;
}

export const ratio = z.number().min(1).max(2).default(2);
export type RaceEffort = Activity & Required<Pick<Effort, 'trackedRace' | 'elapsedS'>>;
