/**
 * Weight-based targets for "Lose weight through activity" (message 2026-12-21-11 §4). Estimates only, never diets.
 *  - kcal = MET × kg × hours, MET from the tracker's ACSM walking equation at the assumed brisk pace;
 *  - the person chooses a pace of 0.25, 0.5 or 0.75 kg a week (never above 1);
 *  - weekly minutes and kcal target, with a plain "can't be reached safely by activity alone" when that is so;
 *  - a 30-day view of planned against actual activity with an activity-only range and its disclaimer;
 *  - re-planned every week from the latest weight.
 * Pure TypeScript: the same on Android, iOS and the web. Nothing here leaves the phone.
 */
import { coachRules, type CoachRules } from './coachRules';
import { kcalPerMinute, type CoachSetup } from './coachPlan';

export type Pace = 0.25 | 0.5 | 0.75;
export interface WeightTarget {
  paceKg: Pace;
  /** kcal a week the chosen pace stands for (pace × 7700). */
  kcalForPace: number;
  /** Brisk walking minutes a week that would cover it from activity alone. */
  minutesNeeded: number;
  /** What Coach plans at most: 300 min a week, and never more than the person's own days × session length. */
  minutesTarget: number;
  kcalTarget: number;
  reachable: boolean;
  /** Weight change a week that the target amount of activity alone could account for: [without, with] resting energy. */
  activityKgPerWeek: [number, number];
  /** The sentence to show. */
  text: string;
}

const round1 = (n: number) => Math.round(n * 100) / 100;
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''));

/** The person's weekly target from their latest weight (weekly re-plan). */
export function weightTarget(setup: Pick<CoachSetup, 'days' | 'sessionMinutes' | 'paceKg'>, kgNow: number, r: CoachRules = coachRules): WeightTarget {
  const lw = r.loseWeight;
  const paceKg = (Math.min(setup.paceKg ?? lw.defaultPaceKg, lw.maxPaceKg)) as Pace;
  const perMin = kcalPerMinute(r.calories.walkKmh, 'walk', kgNow);
  const restPerMin = lw.restingMet * kgNow / 60;
  const kcalForPace = Math.round(paceKg * lw.kcalPerKg);
  const minutesNeeded = Math.ceil(kcalForPace / perMin);
  const cap = Math.min(lw.secondTarget, setup.days * setup.sessionMinutes);
  const minutesTarget = Math.min(minutesNeeded, cap);
  const kcalTarget = Math.round(minutesTarget * perMin);
  const reachable = minutesNeeded <= cap;
  const activityKgPerWeek: [number, number] = [round1(minutesTarget * (perMin - restPerMin) / lw.kcalPerKg), round1(kcalTarget / lw.kcalPerKg)];
  const w = r.wording;
  const text = fill(w.targetLine, { minutes: minutesTarget, kcal: kcalTarget }) + ' ' + (reachable ? w.targetReached
    : fill(w.targetUnreachable, { pace: paceKg, needed: minutesNeeded, minutes: minutesTarget, low: activityKgPerWeek[0], high: activityKgPerWeek[1] }));
  return { paceKg, kcalForPace, minutesNeeded, minutesTarget, kcalTarget, reachable, activityKgPerWeek, text };
}

/** One day of activity: planned (Coach sessions) or actual (outings saved on this phone, or "I did this"). */
export interface DayActivity { date: string; minutes: number; kcal: number }
export interface ThirtyDays {
  from: string;
  to: string;
  planned: { minutes: number; kcal: number };
  actual: { minutes: number; kcal: number };
  /** Per week (7-day blocks ending today, oldest first) for the chart. */
  weeks: { from: string; plannedKcal: number; actualKcal: number; plannedMinutes: number; actualMinutes: number }[];
  /** Weight change the actual activity alone could account for over the 30 days (kg): [low, high]. */
  rangeKg: [number, number];
  disclaimer: string;
}

/**
 * The 30-day view: planned against actual activity, and the activity-only range (low end leaves out the resting
 * energy that would be spent anyway). Dates are TT civil dates (YYYY-MM-DD); `todayDay` is `day.parse` of today.
 */
export function thirtyDays(todayDay: number, planned: DayActivity[], actual: DayActivity[], kg: number, dateOf: (d: number) => string,
  dayOf: (iso: string) => number, r: CoachRules = coachRules): ThirtyDays {
  const lw = r.loseWeight;
  const first = todayDay - lw.viewDays + 1;
  const inView = (a: DayActivity) => { const d = dayOf(a.date); return d >= first && d <= todayDay; };
  const p = planned.filter(inView);
  const a = actual.filter(inView);
  const sum = (xs: DayActivity[]) => ({ minutes: Math.round(xs.reduce((t, x) => t + x.minutes, 0)), kcal: Math.round(xs.reduce((t, x) => t + x.kcal, 0)) });
  const weeks: ThirtyDays['weeks'] = [];
  for (let end = todayDay; end >= first; end -= 7) {
    const start = Math.max(first, end - 6);
    const within = (x: DayActivity) => { const d = dayOf(x.date); return d >= start && d <= end; };
    const pw = sum(p.filter(within));
    const aw = sum(a.filter(within));
    weeks.unshift({ from: dateOf(start), plannedKcal: pw.kcal, actualKcal: aw.kcal, plannedMinutes: pw.minutes, actualMinutes: aw.minutes });
  }
  const act = sum(a);
  const rest = lw.restingMet * kg / 60 * act.minutes;
  return {
    from: dateOf(first), to: dateOf(todayDay), planned: sum(p), actual: act, weeks,
    rangeKg: [round1(Math.max(0, act.kcal - rest) / lw.kcalPerKg), round1(act.kcal / lw.kcalPerKg)],
    disclaimer: r.wording.rangeDisclaimer,
  };
}
