import type { PlanLink } from './planStore';
import type { ActivityType } from '@runlime/shared/runs';
import { first5K, shorterOuting, intervals, tempo, type Workout } from '@runlime/shared/training';

/** `coach`: a Personal Coach session started from the plan (message 2026-12-21-09): the saved outing links to that
 *  session date and the summary asks "How did that feel?". `activity` preselects Run or Walk.
 *  `askFeel`: a planned session that is not a Coach day (focus programme, library): the summary still asks, so pain can
 *  pause every plan (FA-01). Older race plans (`plan`) ask too. */
export type Guided = { title: string; workout: Workout; plan?:PlanLink; coach?: { date: string }; askFeel?: boolean; activity?: ActivityType };
// One selection for the next visit to Start. Running progress lives in run_state.
let selection: Guided | undefined;
export function chooseWorkout(value?: Guided) { selection = value; }
export function takeWorkout() {
  const next = selection;
  selection = undefined;
  return next;
}
export function programme(week: number, outing: number, shorter=false): Guided | undefined {
  const workout = shorter ? shorterOuting(week,outing) : first5K[week]?.[outing];
  return workout && { title: 'First 5K · Week ' + (week + 1) + ' · Outing ' + (outing + 1) + (shorter ? ' · Shorter' : ''), workout };
}
export const examples = [{ title: 'Intervals · 4 × 400 m', workout: intervals }, { title: 'Tempo · 15 minutes', workout: tempo }];

/** Retain the plan's full time budget. Avoid adding distance-based reps to a timed plan. */
export function plannedWorkout(type:'easy'|'long'|'tempo'|'intervals', seconds:number):Workout {
  if (seconds < 3 || type==='easy' || type==='long') return { steps:[{ type:'run',durationS:seconds }] };
  const edge = Math.min(300,Math.floor(seconds/3));
  const middle = seconds-2*edge;
  const pieces = type==='intervals' && middle>=5 ? 5 : 1;
  const steps:Workout['steps'] = [{ type:'warm-up',durationS:edge }];
  for (let i=0;i<pieces;i++) steps.push({ type:i%2 ? 'recover' : 'run',
    durationS:Math.floor((i+1)*middle/pieces)-Math.floor(i*middle/pieces) });
  return { steps:[...steps,{ type:'cool-down',durationS:edge }] };
}
