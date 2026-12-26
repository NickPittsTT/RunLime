import { eventDistanceFor, liveRace, type CataloguePlan, type CoachGoal, type EventAbility, type EventDistance, type LevelAnswer } from '@runlime/shared/training';

/** "What's next?" (21-11 §7): the next programme's goal and whether it carries on from today's level. */
export interface NextStart { goal?: CoachGoal; level?: LevelAnswer; carry: boolean }
let nextStart: NextStart | undefined;
export function chooseNext(value?: NextStart) { nextStart = value; }
export function takeNext(): NextStart | undefined { const n = nextStart; nextStart = undefined; return n; }

/** A calendar race as Train for an event needs it. `date`: null while it is postponed with no new date. */
export interface PlanRace { id: string; name: string; date: string | null; cancelled: boolean; options: EventDistance[] }
export function planRace(x: { id: string; name: string; starts_at: string; original_starts_at?: string | null; status: string; distances: { distance_km: number }[] }): PlanRace {
  const live = liveRace(x);
  return { id: x.id, name: x.name, date: live.date, cancelled: live.status === 'cancelled', options: [...new Set(x.distances.map((d) => eventDistanceFor(d.distance_km)).filter((d): d is EventDistance => !!d))] };
}
/** A plan can be made: the race has a date after today and a distance with a plan. */
export const canPlan = (x: PlanRace, today: string) => !x.cancelled && !!x.date && x.date > today && x.options.length > 0;

/** A race picked on its own page, on "What's next?" or for a plan of the old screen (`oldKey`), for Train for an event. */
export type PickedRace = PlanRace & { distance?: EventDistance; ability?: EventAbility; days?: number; oldKey?: string };
let race: PickedRace | undefined;
export function chooseRace(value?: PickedRace) { race = value; }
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
