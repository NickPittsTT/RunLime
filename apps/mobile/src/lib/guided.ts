import { first5K, intervals, tempo, type Workout } from '@runlime/shared/training';

export type Guided = { title: string; workout: Workout };
// One selection for the next visit to Start. Running progress lives in run_state.
let selection: Guided | undefined;
export function chooseWorkout(value?: Guided) { selection = value; }
export function takeWorkout() {
  const next = selection;
  selection = undefined;
  return next;
}
export function programme(week: number, outing: number): Guided | undefined {
  const workout = first5K[week]?.[outing];
  return workout && { title: 'First 5K · Week ' + (week + 1) + ' · Outing ' + (outing + 1), workout };
}
export const examples = [{ title: 'Intervals · 4 × 400 m', workout: intervals }, { title: 'Tempo · 15 minutes', workout: tempo }];
