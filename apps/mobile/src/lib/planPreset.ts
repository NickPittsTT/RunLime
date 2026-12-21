import type { CataloguePlan, CoachGoal, EventDistance, LevelAnswer } from '@runlime/shared/training';

/** "What's next?" (21-11 §7): the next programme's goal and whether it carries on from today's level. */
export interface NextStart { goal?: CoachGoal; level?: LevelAnswer; carry: boolean }
let nextStart: NextStart | undefined;
export function chooseNext(value?: NextStart) { nextStart = value; }
export function takeNext(): NextStart | undefined { const n = nextStart; nextStart = undefined; return n; }

/** A race picked on "What's next?", for Train for an event. */
let race: { id: string; distance: EventDistance } | undefined;
export function chooseRace(value?: { id: string; distance: EventDistance }) { race = value; }
export function takeRace() { const r = race; race = undefined; return r; }

/** The catalogue plan chosen on the Plans screen, for the next visit to Coach or Train for an event (21-11 §6). */
let selection: CataloguePlan | undefined;
export function choosePlan(value?: CataloguePlan) { selection = value; }
export function takePlan<K extends CataloguePlan['kind']>(kind: K): Extract<CataloguePlan, { kind: K }> | undefined {
  if (selection?.kind !== kind) return undefined;
  const next = selection as Extract<CataloguePlan, { kind: K }>;
  selection = undefined;
  return next;
}
