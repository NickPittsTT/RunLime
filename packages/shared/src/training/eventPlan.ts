/**
 * Train for an event (message 2026-12-21-11 §5). A calendar race (or a date and distance), five ability levels, and a
 * plan that never refuses: Base → Build → Peak → Taper → Race week, then a recovery week and "What's next?".
 *  - tapers of 7, 10, 10, 14 and 21 days (5 km, 10 km, 15 km, half, marathon); every 4th week lighter;
 *  - beginners (and novices for the half and the marathon) use walk-run;
 *  - at most 1 harder run a week (2 for advanced and expert from week 9), none in base or lighter weeks, never two hard
 *    days in a row and never the day before the long run;
 *  - optional goal time → race pace for race-pace sessions; tune-up races (rest the day before and after, no harder run
 *    that week); the race plan leads over weight targets;
 *  - a new race date: the plan is re-dated around it, and goes on from the weekly minutes and the walk-run stage that were
 *    reached; postponed with no date: it waits; cancelled: it ends (B12-2).
 * RunLime's own rules (coach_rules.event), not a copy of a branded plan. Week maths uses TT civil days (calendar.ts),
 * the same 8 % growth as the race plans (plans.ts), and racePacePlan for race-day splits on a known course.
 * Pure TypeScript: the same on Android, iOS and the web.
 */
import { z } from 'zod';
import { dateOf, day, longDate } from './calendar';
import { coachRules, type CoachRules } from './coachRules';
import { hardRunCues, strengthFor, type SwapSession } from './content/sessions';
import type { Step, Workout } from './workouts';

type Rules = CoachRules['event'];
export type EventDistance = keyof Rules['distances'];
export type EventAbility = Rules['abilities'][number];
export type Phase = 'base' | 'build' | 'peak' | 'taper' | 'race' | 'recovery';
const distances = Object.keys(coachRules.event.distances) as [EventDistance, ...EventDistance[]];

export const eventInput = z.strictObject({
  today: z.iso.date(),
  raceDate: z.iso.date(),
  distance: z.enum(distances),
  ability: z.enum(coachRules.event.abilities),
  days: z.int().min(3).max(6),
  /** Optional goal finish time (seconds). */
  goalTimeS: z.int().positive().optional(),
  /** Minutes a week of walking or running lately (optional; otherwise from the ability). */
  recentWeeklyMinutes: z.number().min(0).max(900).optional(),
  tuneUps: z.array(z.strictObject({ date: z.iso.date(), distance: z.enum(distances) })).max(3).default([]),
  /** Weeks already in a previous plan for the same race (re-dating keeps the count for the "week 9" rule). */
  weeksDone: z.int().min(0).default(0),
  /** The walk-run stage that the previous plan for the same race had reached (re-dating goes on from it). */
  walkRunFrom: z.int().min(1).max(10).optional(),
}).refine((x) => x.raceDate >= x.today, { message: 'The race date has passed', path: ['raceDate'] });
export type EventInput = z.input<typeof eventInput>;

export type HardKind = 'intervals' | 'tempo' | 'hills' | 'fartlek';
export interface EventSession {
  date: string;
  kind: 'easy' | 'long' | 'hard' | 'race-pace' | 'back-to-back' | 'strength' | 'tune-up' | 'race' | 'recovery';
  minutes: number;
  /** Library module the session stands for (guided cues, instructions, the trainer pack). */
  module: string;
  level: 1 | 2 | 3;
  hard?: HardKind;
  /** Walk-run stage (1–10) for beginners; absent = continuous running. */
  walkRun?: number;
  distance?: EventDistance;
  text: string;
}
export interface EventWeek { index: number; from: string; phase: Phase; lighter: boolean;
  /** What the sessions add up to, without strength (FA-03: the number shown). */
  minutes: number;
  /** What the growth, lighter-week and taper rules allow this week. */
  budget: number;
  /** The weekly minutes grown to so far, before a lighter or taper week makes them less: a re-dated plan goes on from here. */
  reached: number;
  /** The walk-run stage of the week. */
  walkRun?: number;
  sessions: EventSession[]; notes: string[] }
export interface EventPlan {
  input: z.output<typeof eventInput>;
  weeks: EventWeek[];
  short: boolean;
  goalPaceSPerKm?: number;
  /** Last day of the recovery week; after it Coach asks "What's next?". */
  recoveryUntil: string;
  notes: string[];
}

const HARD_ROTATION: HardKind[] = ['intervals', 'tempo', 'hills', 'fartlek'];
const HARD_MODULE: Record<HardKind, string> = { intervals: 'timed-intervals', tempo: 'tempo', hills: 'hill-repeats', fartlek: 'fartlek' };
const weekday = (d: number) => ((d + 3) % 7 + 7) % 7; // Monday = 0 (calendar.ts day 0 is a Thursday)
/** Running and walking minutes: what the week shows (FA-03). Strength is said separately. */
const moving = (sessions: EventSession[]) => sessions.reduce((s, x) => s + (x.kind === 'strength' ? 0 : x.minutes), 0);
/** n of the days, evenly spread, in order. */
const spread = (days: number[], n: number) => n >= days.length ? days : Array.from({ length: n }, (_, k) => days[Math.floor((k + 0.5) * days.length / n)]!);
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
/** 1:52:30 or 24:30 */
export const hms = (s: number) => { const h = Math.floor(s / 3600); const m = Math.floor(s % 3600 / 60); const sec = String(Math.round(s % 60)).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`; };
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');

/** The plan for a race. Throws only for a race date in the past or invalid input; any time before the race gets a plan. */
export function eventPlan(raw: EventInput, r: CoachRules = coachRules): EventPlan {
  const input = eventInput.parse(raw);
  const e = r.event;
  const dist = e.distances[input.distance];
  const t = day.parse(input.today);
  const R = day.parse(input.raceDate);
  const firstMonday = t - weekday(t);
  const raceMonday = R - weekday(R);
  const taperStart = R - dist.taperDays;
  const taperWeeks = Math.ceil(dist.taperDays / 7);
  const peak = e.peakMinutes[input.distance][input.ability];
  const walkRun = (e.walkRun[input.ability as keyof typeof e.walkRun] as readonly string[] | undefined)?.includes(input.distance) ?? false;
  const strong = (e.strongAbilities as readonly string[]).includes(input.ability);
  const notes: string[] = [];
  const short = taperStart - t < e.shortBuildDays;
  if (short) notes.push(r.wording.eventShortBuild);
  let goalPaceSPerKm: number | undefined;
  if (input.goalTimeS) {
    const pace = input.goalTimeS / dist.km;
    if (pace >= e.goalPaceSPerKm.min && pace <= e.goalPaceSPerKm.max) {
      goalPaceSPerKm = Math.round(pace);
      notes.push(fill(r.wording.eventGoalPace, { time: hms(input.goalTimeS), pace: mmss(goalPaceSPerKm) }));
    }
  }
  // Week starts (Mondays) up to race week, then recovery weeks.
  const mondays: number[] = [];
  for (let m = firstMonday; m <= raceMonday; m += 7) mondays.push(m);
  const raceIdx = mondays.length - 1;
  // Taper weeks: the last `taperWeeks` weeks (race week included), but never before today.
  const taperFrom = Math.max(0, raceIdx - taperWeeks + 1);
  const pre = taperFrom; // weeks before the taper
  const nBase = pre >= 3 ? Math.round(pre * e.baseShare) : 0;
  const nBuild = pre >= 3 ? Math.round(pre * e.buildShare) : pre === 2 ? 1 : 0;
  const phaseOf = (i: number): Phase => i === raceIdx ? 'race' : i >= taperFrom ? 'taper' : i < nBase ? 'base' : i < nBase + nBuild ? 'build' : 'peak';

  // Weekly minutes: grow at most 8 % a week from the start towards the peak; every 4th week lighter.
  const start = Math.min(peak, Math.max(30, input.recentWeeklyMinutes ?? e.startMinutes[input.ability]));
  let grown = start;
  let reached = start;
  const minutesOf: number[] = [];
  const reachedBy: number[] = [];
  for (let i = 0; i < mondays.length; i++) {
    const phase = phaseOf(i);
    if (phase === 'taper' || phase === 'race') {
      reachedBy.push(reached);
      const shares = e.taperShares[Math.min(3, raceIdx - taperFrom + 1)] ?? [0.6];
      minutesOf.push(Math.round(reached * shares[i - taperFrom]!));
      continue;
    }
    const lighter = (input.weeksDone + i + 1) % e.lighterEvery === 0;
    if (i > 0) grown = Math.min(peak, Math.round(grown * (1 + e.growth)));
    reached = grown;
    reachedBy.push(reached);
    minutesOf.push(Math.round(grown * (lighter ? e.lighterShare : 1)));
  }

  const tuneUps = input.tuneUps.filter((x) => {
    const d = day.parse(x.date);
    const ok = d >= t && d < taperStart - 3 && (e.tuneUpDistances as readonly string[]).includes(x.distance);
    if (!ok) notes.push(`Tune-up race on ${longDate(x.date)} is too close to the race (or not before it), so it is left out.`);
    return ok;
  }).map((x) => ({ day: day.parse(x.date), distance: x.distance }));

  // Rest the day before and after each tune-up, even when that day falls in the next or previous week.
  const restAround = new Set(tuneUps.flatMap((x) => [x.day - 1, x.day + 1]));
  const stageFrom = input.walkRunFrom ?? 1;
  let hardTurn = 0;
  const pattern = r.week.dayPatterns[input.days]!;
  const weeks: EventWeek[] = mondays.map((monday, i) => {
    const phase = phaseOf(i);
    const lighter = phase !== 'taper' && phase !== 'race' && (input.weeksDone + i + 1) % e.lighterEvery === 0;
    const weekNo = input.weeksDone + i + 1;
    const level: 1 | 2 | 3 = phase === 'base' || phase === 'taper' || phase === 'race' ? 1 : phase === 'build' ? 2 : 3;
    const minutes = minutesOf[i]!;
    const days = pattern.map((o) => monday + o).filter((d) => d >= t && d <= R && !restAround.has(d));
    const tune = tuneUps.find((x) => x.day >= monday && x.day < monday + 7);
    const sessions: EventSession[] = [];
    const weekNotes: string[] = [];
    const stage = walkRun ? Math.min(10, stageFrom + Math.floor(i * (10 - stageFrom) / Math.max(1, raceIdx))) : undefined;
    const at = { reached: reachedBy[i]!, ...(stage ? { walkRun: stage } : {}) };
    const runText = (m: number, what: string) => walkRun ? `${what}, walk-run ${m} min (${r.stages[stage!]!.label.toLowerCase()})` : `${what}, ${m} min`;

    if (phase === 'race') {
      weekNotes.push(r.wording.eventRaceWeek);
      // Up to two short easy outings, never the day before the race; then the race.
      const before = days.filter((d) => d < R - 1).slice(-Math.min(2, Math.max(1, Math.floor(minutes / e.minSessionMinutes) - 1)));
      const each = Math.max(e.minSessionMinutes, Math.round(minutes / Math.max(1, before.length + 1)));
      for (const d of before) sessions.push({ date: dateOf(d), kind: 'easy', minutes: Math.min(30, each), module: walkRun ? 'walk-run' : 'easy-run', level: 1, ...(stage ? { walkRun: stage } : {}), text: runText(Math.min(30, each), 'Easy') });
      sessions.push({ date: dateOf(R), kind: 'race', minutes: 0, module: '', level: 1, distance: input.distance, text: `Race day: ${dist.label}` });
      return { index: i + 1, from: dateOf(monday), phase, lighter: false, minutes: moving(sessions), budget: minutes, ...at, sessions, notes: weekNotes };
    }

    // Long run on the last training day of the week; with a tune-up that week, the tune-up replaces it.
    const longDay = tune ? tune.day : days.at(-1);
    const shareLong = Math.min(e.peakLong[input.distance][input.ability], Math.max(e.minSessionMinutes, Math.round(minutes * dist.longShare)));
    const busy = new Set<number>();
    if (tune) {
      sessions.push({ date: dateOf(tune.day), kind: 'tune-up', minutes: 0, module: '', level: 1, distance: tune.distance, text: `Tune-up race: ${e.distances[tune.distance].label}. Run it at a comfortably hard effort, not flat out.` });
      busy.add(tune.day - 1).add(tune.day).add(tune.day + 1);
      weekNotes.push('Tune-up week: no harder run; rest the day before and the day after the tune-up.');
    } else if (longDay !== undefined) {
      sessions.push({ date: dateOf(longDay), kind: 'long', minutes: shareLong, module: walkRun ? 'walk-run' : 'long-run', level, ...(stage ? { walkRun: stage } : {}), text: runText(shareLong, 'Long, easy') });
      busy.add(longDay);
    }
    // Harder runs: not in base, lighter or tune-up weeks; never the day before the long run or next to another hard day.
    const hardAllowed = !walkRun && !lighter && !tune && (phase === 'build' || phase === 'peak' || (phase === 'taper' && i === taperFrom && taperFrom < raceIdx));
    const hardCount = !hardAllowed ? 0 : phase === 'taper' ? 1 : strong && weekNo >= e.strongSecondFromWeek ? e.hardMaxStrong : e.hardMax;
    const hardDays: number[] = [];
    for (const d of days) {
      if (hardDays.length >= hardCount) break;
      if (busy.has(d) || (longDay !== undefined && d === longDay - 1) || hardDays.some((h) => Math.abs(h - d) <= 1)) continue;
      hardDays.push(d);
    }
    const left = () => minutes - sessions.reduce((s, x) => s + x.minutes, 0);
    const hardMinutes = Math.max(20, Math.min(60, Math.round(minutes * e.hardShare)));
    for (const d of hardDays) {
      // FA-03: a week never goes over its minutes for a harder run; the day is an easy one or rest instead.
      if (left() < (phase === 'taper' ? Math.min(30, hardMinutes) : hardMinutes)) continue;
      const racePace = goalPaceSPerKm !== undefined && (phase === 'peak' || phase === 'taper') && hardTurn % 2 === 1;
      const type = HARD_ROTATION[hardTurn % HARD_ROTATION.length]!;
      hardTurn++;
      const m = phase === 'taper' ? Math.min(30, hardMinutes) : hardMinutes;
      sessions.push(racePace
        ? { date: dateOf(d), kind: 'race-pace', minutes: m, module: strong ? 'event-rhythm' : 'tempo', level, text: `Race-pace run, ${m} min: short blocks at ${mmss(goalPaceSPerKm!)} a km with easy running between` }
        : { date: dateOf(d), kind: 'hard', minutes: m, module: HARD_MODULE[type], level, hard: type, text: `${r.programme.hardSessions[type].label}, ${m} min` });
      busy.add(d);
    }
    // Back-to-back long outings (CX-33): advanced/expert marathon, peak weeks, the day before the long run.
    const b2b = (e.backToBack.distances as readonly string[]).includes(input.distance) && (e.backToBack.abilities as readonly string[]).includes(input.ability)
      && phase === 'peak' && !lighter && !tune && longDay !== undefined && days.includes(longDay - 1) && !busy.has(longDay - 1);
    const second = Math.min(Math.round(shareLong * 0.5), left());
    if (b2b && second >= e.minSessionMinutes) {
      const m = second;
      sessions.push({ date: dateOf(longDay! - 1), kind: 'back-to-back', minutes: m, module: 'second-day', level, text: `Easy run, ${m} min (back-to-back with tomorrow's long run)` });
      busy.add(longDay! - 1);
    }
    // Easy runs share what is left of the week's minutes.
    // FA-03: only as many as those minutes allow at the shortest useful length, spread over the free days. Before, six
    // days on 75 minutes a week became 107 minutes.
    const used = minutes - left();
    const freeDays = days.filter((d) => !busy.has(d));
    const easyDays = spread(freeDays, Math.max(0, Math.floor((minutes - used) / e.minSessionMinutes)));
    if (easyDays.length < freeDays.length && !tune) weekNotes.push(r.wording.eventFewerDays);
    const each = easyDays.length ? Math.floor((minutes - used) / easyDays.length) : 0;
    for (const d of easyDays) sessions.push({ date: dateOf(d), kind: 'easy', minutes: each, module: walkRun ? 'walk-run' : 'easy-run', level, ...(stage ? { walkRun: stage } : {}), text: runText(each, 'Easy') });
    // One strength circuit a week in base and build, on a free day that is not the day before a long or hard run,
    // keeping at least one full rest day.
    if (phase === 'base' || phase === 'build') {
      const taken = new Set(sessions.map((x) => day.parse(x.date)));
      const avoid = new Set([...sessions.filter((x) => x.kind === 'long' || x.kind === 'hard' || x.kind === 'race-pace' || x.kind === 'tune-up').map((x) => day.parse(x.date) - 1)]);
      const free = Array.from({ length: 7 }, (_, k) => monday + k).filter((d) => d >= t && d < R && !taken.has(d) && !busy.has(d) && !restAround.has(d));
      const slot = free.find((d) => !avoid.has(d));
      if (slot !== undefined && free.length > r.programme.restDaysMin) {
        const c = strengthFor(weekNo, level);
        sessions.push({ date: dateOf(slot), kind: 'strength', minutes: e.strengthMinutes, module: c.module.id, level: c.level, text: `${r.wording.strengthSession}, ${e.strengthMinutes} min` });
      }
    }
    if (lighter) weekNotes.push(r.wording.lighterWeek);
    sessions.sort((a, b) => a.date.localeCompare(b.date));
    return { index: i + 1, from: dateOf(monday), phase, lighter, minutes: moving(sessions), budget: minutes, ...at, sessions, notes: weekNotes };
  });

  // Recovery: easy walks every other day from two days after the race, then "What's next?".
  const recoveryUntil = R + dist.recoveryDays;
  const walk = Math.max(e.minSessionMinutes, Math.round(peak * e.recoveryShare / 3));
  for (let d = R + 2; d <= recoveryUntil; d += 2) {
    const monday = d - weekday(d);
    let w = weeks.find((x) => x.from === dateOf(monday));
    if (!w) { w = { index: weeks.length + 1, from: dateOf(monday), phase: 'recovery', lighter: false, minutes: 0, budget: 0, reached: 0, sessions: [], notes: [r.wording.eventRecovery] }; weeks.push(w); }
    else if (!w.notes.includes(r.wording.eventRecovery)) w.notes.push(r.wording.eventRecovery);
    w.sessions.push({ date: dateOf(d), kind: 'recovery', minutes: walk, module: 'easy-walk', level: 1, text: `Easy walk, ${walk} min, as you feel` });
    w.minutes += walk;
    if (w.phase === 'recovery') w.budget += walk;
  }
  return { input, weeks, short, ...(goalPaceSPerKm ? { goalPaceSPerKm } : {}), recoveryUntil: dateOf(recoveryUntil), notes };
}

// ---------------------------------------------------------------- the training plan ends on race day (B12-2)
/** The weeks up to and including race day. The easy days after it are not part of the training plan: see `afterRace`. */
export const trainingWeeks = (plan: EventPlan, r: CoachRules = coachRules): EventWeek[] => plan.weeks.filter((w) => w.phase !== 'recovery').map((w) => {
  const sessions = w.sessions.filter((x) => x.kind !== 'recovery');
  return sessions.length === w.sessions.length ? w : { ...w, sessions, minutes: moving(sessions), notes: w.notes.filter((n) => n !== r.wording.eventRecovery) };
});
/** The easy days after race day. */
export const afterRace = (plan: EventPlan): EventSession[] => plan.weeks.flatMap((w) => w.sessions).filter((x) => x.kind === 'recovery');

// ---------------------------------------------------------------- postponement and cancellation
export type RaceStatus = 'scheduled' | 'postponed' | 'cancelled';
/**
 * What to do when the race in the calendar changes (B12-2): cancelled → the plan ends; postponed without a date → it waits;
 * a new date, also of a postponed race → re-date the plan around it; otherwise nothing.
 */
export function eventChange(planned: { raceDate: string }, live: { date: string | null; status: RaceStatus }, r: CoachRules = coachRules):
  { action: 'none' } | { action: 'redate'; raceDate: string } | { action: 'pause'; message: string } | { action: 'end' } {
  if (live.status === 'cancelled') return { action: 'end' };
  if (!live.date) return live.status === 'postponed' ? { action: 'pause', message: r.wording.eventPostponed } : { action: 'none' };
  return live.date === planned.raceDate ? { action: 'none' } : { action: 'redate', raceDate: live.date };
}
/** Re-date: a new plan from today around the new date. It goes on from the weekly minutes and the walk-run stage of the week that
 *  the person was in (owner, 26 Dec 2026), and keeps the count of the weeks already trained (for the week-9 rule).
 *  `until`: the first day that the old plan was no longer followed, when it waited for a date. */
export function redate(plan: EventPlan, raceDate: string, today: string, r: CoachRules = coachRules, until = today): EventPlan {
  const t = day.parse(today);
  const done = plan.weeks.filter((w) => w.phase !== 'recovery' && w.from < until && day.parse(w.from) < t - weekday(t)).length;
  const last = until < today ? dateOf(day.parse(until) - 1) : today;
  const was = plan.weeks.filter((w) => w.phase !== 'recovery' && w.from <= last).at(-1) ?? plan.weeks[0]!;
  return eventPlan({ ...plan.input, today, raceDate, weeksDone: plan.input.weeksDone + done, recentWeeklyMinutes: was.reached, ...(was.walkRun ? { walkRunFrom: was.walkRun } : {}) }, r);
}

// ---------------------------------------------------------------- guided workout for a session
/** The run screen's guided steps for an event session (walk 5 min, the run, walk 5 min; hard runs with the library's cues). */
export function eventWorkout(x: EventSession, r: CoachRules = coachRules): Workout {
  const total = x.minutes * 60;
  const warm = Math.min(r.week.warmUpMinutes * 60, Math.floor(total / 4));
  const style = { cues: { ...r.wording.cues }, halfway: r.guided.halfway, countdown: r.guided.countdown };
  const mid = total - 2 * warm;
  const steps: Step[] = [{ type: 'warm-up', durationS: warm }];
  if (x.walkRun) {
    const s = r.stages[x.walkRun]!;
    let used = 0;
    while (s.walk && used + s.run + s.walk <= mid) { steps.push({ type: 'run', durationS: s.run }, { type: 'walk', durationS: s.walk }); used += s.run + s.walk; }
    if (mid - used > 0) steps.push({ type: s.walk ? 'walk' : 'run', durationS: mid - used });
  } else if (x.kind === 'hard' || x.kind === 'race-pace') {
    const h = r.programme.hardSessions[x.hard ?? 'tempo'];
    const easy = Math.min(300, Math.floor(mid / 4));
    steps.push({ type: 'easy', durationS: easy });
    let used = easy;
    if (h.easy === 0) { const fast = Math.max(60, mid - 2 * easy); steps.push({ type: 'fast', durationS: fast }); used += fast; }
    else while (used + h.fast + h.easy <= mid - easy) { steps.push({ type: 'fast', durationS: h.fast }, { type: 'easy', durationS: h.easy }); used += h.fast + h.easy; }
    if (mid - used > 0) steps.push({ type: 'easy', durationS: mid - used });
    return { steps: [...hardRunCues(steps, x.hard ?? 'tempo'), { type: 'cool-down', durationS: warm }], ...style };
  } else if (mid > 0) steps.push({ type: x.kind === 'recovery' ? 'walk' : 'easy', durationS: mid }); // FA-02: a recovery walk never says run
  steps.push({ type: 'cool-down', durationS: warm });
  return { steps, ...style };
}

// ---------------------------------------------------------------- calendar races
/** The plan distance for a race distance in km (5, 10, 15, 21.1, 42.2; ±0.3 km), or undefined. */
export function eventDistanceFor(km: number, r: CoachRules = coachRules): EventDistance | undefined {
  return (Object.entries(r.event.distances) as [EventDistance, { km: number }][]).find(([, d]) => Math.abs(d.km - km) <= 0.3)?.[0];
}
/** A calendar race as eventChange expects it: a postponed race with no new date yet has no date. */
export function liveRace(race: { starts_at: string; original_starts_at?: string | null; status: string }): { date: string | null; status: RaceStatus } {
  const date = dateOf(day.parse(race.starts_at));
  if (race.status === 'cancelled') return { date, status: 'cancelled' };
  if (race.status === 'postponed') return { date: race.original_starts_at ? date : null, status: 'postponed' };
  return { date, status: 'scheduled' };
}

/**
 * A race-plan session as the indoor swap sees it (owner message 2026-12-21-18, W-2: same rules as goal-plan days), or
 * null when it does not move indoors (race day and tune-up races are the organiser's call; rest days have no session).
 */
export function eventSwapSession(x: EventSession): SwapSession | null {
  if (x.kind === 'race' || x.kind === 'tune-up' || x.minutes <= 0) return null;
  if (x.kind === 'strength') return { kind: 'strength', minutes: x.minutes };
  if (x.kind === 'recovery') return { kind: 'walk', minutes: x.minutes };
  return { kind: x.walkRun ? 'walk_run' : 'run', minutes: x.minutes, hard: x.kind === 'hard' || x.kind === 'race-pace' };
}
/** Every session of the plan that can move indoors. */
export const indoorEventSessions = (plan: EventPlan) => plan.weeks.flatMap((w) => w.sessions).filter((x) => eventSwapSession(x));
