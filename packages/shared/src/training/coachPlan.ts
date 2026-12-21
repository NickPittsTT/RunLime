import { z } from 'zod';
import { acsmVo2 } from '../runs';
import { coachRules, type CoachGoal, type CoachRules, type Feel } from './coachRules';

/**
 * Personal Coach v1 planner (owner message 2026-12-21-06, map C-20). Pure functions over `coach_rules`: the same code
 * drives the app and generates the trainer pack. Everything here runs on the phone; nothing is sent anywhere.
 */
export const ageBands = ['18-29', '30-39', '40-49', '50-59', '60+'] as const;
const goals = Object.keys(coachRules.goals) as [CoachGoal, ...CoachGoal[]];
const answers = Object.keys(coachRules.levelFromAnswer) as [keyof CoachRules['levelFromAnswer'], ...(keyof CoachRules['levelFromAnswer'])[]];
const minutes = coachRules.setup.sessionMinutes;
export const coachSetup = z.strictObject({
  goal: z.enum(goals),
  days: z.int().min(coachRules.setup.daysMin).max(coachRules.setup.daysMax),
  sessionMinutes: z.union([z.literal(minutes[0]), z.literal(minutes[1]), z.literal(minutes[2]), z.literal(minutes[3])]),
  level: z.enum(answers),
  ageBand: z.enum(ageBands).optional(),
  weightKg: z.number().min(coachRules.setup.weightKg.min).max(coachRules.setup.weightKg.max).optional(),
  heightCm: z.number().min(coachRules.setup.heightCm.min).max(coachRules.setup.heightCm.max).optional(),
  goalWeightKg: z.number().min(coachRules.setup.weightKg.min).max(coachRules.setup.weightKg.max).optional(),
  readiness: z.record(z.string(), z.boolean()),
  acceptedRisk: z.boolean().default(false),
});
export type CoachSetup = z.infer<typeof coachSetup>;
export type Note = Exclude<keyof CoachRules['wording'], 'feelOptions'>;

export interface CoachState {
  week: number;
  level: number;
  adjusted: boolean;
  /** Length of each session (minutes); `long` is the one longer session (run further), else equal to `length`. */
  length: number;
  long: number;
  stage: number;
  /** Qualifying weeks since the last stage change. */
  qualifying: number;
  /** Lose weight: qualifying weeks held at the first target. */
  atTarget: number;
  lastChange: 'minutes' | 'stage' | null;
  status: 'active' | 'paused' | 'restart' | 'linked';
  previous?: Omit<CoachState, 'previous'>;
}
export interface Session {
  day: number;
  minutes: number;
  kind: 'walk' | 'walk_run' | 'run';
  long: boolean;
  /** The day after a running session on a running goal (easy brisk walk). */
  easyDay: boolean;
  runSeconds: number;
  walkSeconds: number;
  repeats: number;
  /** A final shorter run that uses the time left after the repeats (never longer than one interval). */
  extraRunSeconds: number;
  kcal: number;
  text: string;
}
export interface CoachWeek {
  week: number;
  status: CoachState['status'];
  weeklyMinutes: number;
  stage: number;
  stageLabel: string;
  sessions: Session[];
  kcal: number;
  kcalBasis: 'weight' | 'general';
  notes: Note[];
}
export interface WeekLog {
  /** Sessions done this week (never above the plan's count). */
  done: number;
  /** Answers to "How did that feel?" this week, plus the optional weekly answer. */
  feels: Feel[];
  /** Days since the last outing when the next week starts. */
  daysOff: number;
  /** Optional weekly weight (kg), phone only. */
  weightKg?: number;
}

const rank: Record<Feel, number> = { easy: 0, manageable: 1, hard: 2, pain: 3 };
const bodyMassIndex = (s: CoachSetup, kg = s.weightKg) =>
  kg && s.heightCm ? kg / (s.heightCm / 100) ** 2 : undefined;

/** Any yes on the readiness check needs the "checked or accept the risk" tick before a plan is shown. */
export function needsDoctorTick(s: CoachSetup) {
  return Object.values(s.readiness).some(Boolean) && !s.acceptedRisk;
}
export function setupNotes(s: CoachSetup, r: CoachRules = coachRules): Note[] {
  const low = bodyMassIndex(s, s.goalWeightKg);
  return low !== undefined && low < r.loseWeight.lowBodyMassIndex ? ['lowGoal'] : [];
}

function finalStage(s: CoachSetup, st: Pick<CoachState, 'level'>, r: CoachRules) {
  if (s.goal === 'walk_more') return 0;
  if (s.goal === 'lose_weight' && r.levels[st.level - 1]!.kind === 'walk' && !r.loseWeight.walkersMoveToWalkRun) return 0;
  return r.goals[s.goal].finalStage;
}
function ceiling(s: CoachSetup, st: Pick<CoachState, 'atTarget'>, r: CoachRules) {
  const goal = s.goal === 'lose_weight'
    ? st.atTarget >= r.loseWeight.holdWeeks ? r.loseWeight.secondTarget : r.loseWeight.firstTarget
    : r.goals[s.goal].weeklyCeiling;
  return Math.min(goal, s.days * s.sessionMinutes);
}

const sessionsPerWeek = (s: CoachSetup, r: CoachRules) => r.week.dayPatterns[s.days]!.length;
const hasLong = (s: CoachSetup, r: CoachRules) => r.goals[s.goal].longSession && sessionsPerWeek(s, r) > 1;
/** Planned minutes a week for a session length. */
export function weeklyMinutes(input: CoachSetup, st: Pick<CoachState, 'length' | 'long'>, r: CoachRules = coachRules) {
  const s = coachSetup.parse(input);
  const n = sessionsPerWeek(s, r);
  return hasLong(s, r) ? (n - 1) * st.length + st.long : n * st.length;
}
function longFor(s: CoachSetup, length: number, r: CoachRules) {
  return hasLong(s, r) ? Math.min(s.sessionMinutes, Math.floor(length * (1 + r.longSessionExtra))) : length;
}

export function startState(input: CoachSetup, r: CoachRules = coachRules): CoachState {
  const s = coachSetup.parse(input);
  const bmi = bodyMassIndex(s);
  const adjusted = (bmi !== undefined && bmi >= r.adjustment.bodyMassIndexFrom) ||
    (s.ageBand !== undefined && (r.adjustment.ageBands as readonly string[]).includes(s.ageBand));
  const level = Math.max(1, r.levelFromAnswer[s.level] - (adjusted ? r.adjustment.levelsLower : 0));
  const base: CoachState = {
    week: 1, level, adjusted, length: 0, long: 0, stage: 0, qualifying: 0, atTarget: 0, lastChange: null,
    status: s.goal === 'first_5k' ? 'linked' : 'active',
  };
  base.stage = Math.min(r.levels[level - 1]!.stage, finalStage(s, base, r));
  base.length = Math.min(s.sessionMinutes, r.levels[level - 1]!.startSessionMinutes);
  base.long = longFor(s, base.length, r);
  while (base.length > 1 && weeklyMinutes(s, base, r) > ceiling(s, base, r)) { base.length--; base.long = longFor(s, base.length, r); }
  return base;
}

function kcalPerMinute(kmh: number, activity: 'run' | 'walk', kg: number) {
  return acsmVo2(kmh / 0.06, 0, activity) * kg / 1000 * 5;
}
function describe(kind: Session['kind'], total: number, run: number, walk: number, repeats: number, extra: number, warm: number) {
  const m = (sec: number) => sec % 60 ? `${Math.floor(sec / 60)}½ min` : `${sec / 60} min`;
  if (kind === 'walk') return `Brisk walk, ${total} min`;
  if (kind === 'run') return `Walk ${warm} min, run easily for ${total - 2 * warm} min, walk ${warm} min (${total} min)`;
  if (!walk) return `Walk ${warm} min, run ${m(run)} without stopping, walk the rest (${total} min)`;
  return `Walk ${warm} min, then ${repeats} × (run ${m(run)}, walk ${m(walk)})${extra ? `, then run ${m(extra)}` : ''}, walk the rest (${total} min)`;
}

export function planWeek(input: CoachSetup, st: CoachState, r: CoachRules = coachRules): CoachWeek {
  const s = coachSetup.parse(input);
  const kg = s.weightKg ?? r.calories.defaultKg;
  const stage = r.stages[st.stage]!;
  const out: CoachWeek = {
    week: st.week, status: st.status, weeklyMinutes: 0, stage: st.stage, stageLabel: stage.label, sessions: [], kcal: 0,
    kcalBasis: s.weightKg ? 'weight' : 'general', notes: [],
  };
  if (st.status !== 'active') {
    out.notes.push(st.status === 'linked' ? 'linked' : st.status === 'paused' ? 'paused' : 'restart');
    return out;
  }
  const days = r.week.dayPatterns[s.days]!;
  const n = days.length;
  const longIndex = hasLong(s, r) ? n - 1 : -1;
  const lengths = days.map((_, i) => i === longIndex ? st.long : st.length);
  const baseKind: Session['kind'] = st.stage === 0 ? 'walk' : st.stage === r.stages.length - 1 ? 'run' : 'walk_run';
  // From the last day backwards: a running day never follows another running day.
  const running = new Array<boolean>(n).fill(baseKind !== 'walk');
  if (baseKind !== 'walk' && r.week.noRunDaysInARow) {
    for (let i = n - 2; i >= 0; i--) running[i] = !(days[i + 1] === days[i]! + 1 && running[i + 1]);
  }
  const walkRate = kcalPerMinute(r.calories.walkKmh, 'walk', kg);
  const runRate = kcalPerMinute(r.calories.runKmh, 'run', kg);
  const warm = r.week.warmUpMinutes;
  out.sessions = days.map((day, i) => {
    const total = lengths[i]!;
    const kind = running[i] ? baseKind : 'walk';
    const middle = Math.max(0, total - 2 * warm) * 60;
    let run = 0;
    let walk = 0;
    let repeats = 0;
    let extra = 0;
    if (kind === 'walk_run') {
      run = stage.walk ? stage.run : Math.min(stage.run, middle);
      walk = stage.walk;
      repeats = walk ? Math.max(1, Math.floor(middle / (run + walk))) : 1;
      const left = walk ? middle - repeats * (run + walk) : 0;
      extra = left >= 60 ? Math.min(run, Math.floor(left / 60) * 60) : 0;
    } else if (kind === 'run') {
      run = middle;
      repeats = 1;
    }
    const runMinutes = Math.min(total, (run * repeats + extra) / 60);
    const kcal = Math.round(runMinutes * runRate + (total - runMinutes) * walkRate);
    return {
      day, minutes: total, kind, long: i === longIndex, easyDay: baseKind !== 'walk' && kind === 'walk',
      runSeconds: run, walkSeconds: walk, repeats, extraRunSeconds: extra, kcal, text: describe(kind, total, run, walk, repeats, extra, warm),
    };
  });
  out.weeklyMinutes = out.sessions.reduce((t, x) => t + x.minutes, 0);
  out.kcal = out.sessions.reduce((t, x) => t + x.kcal, 0);
  if (s.goal === 'lose_weight') {
    out.notes.push('paceGuide');
    if (ceiling(s, st, r) < r.loseWeight.firstTarget && st.length >= s.sessionMinutes) out.notes.push('needMoreTime');
  }
  return out;
}

function weightFlag(s: CoachSetup, weights: (number | undefined)[], r: CoachRules): Note | undefined {
  const latest = weights.at(-1);
  const bmi = bodyMassIndex(s, latest);
  if (bmi !== undefined && bmi < r.loseWeight.lowBodyMassIndex) return 'lowWeight';
  const last = weights.slice(-(r.loseWeight.fastLossWeeks + 1));
  if (last.length === r.loseWeight.fastLossWeeks + 1 && last.every(w => w !== undefined) &&
      last.slice(1).every((w, i) => last[i]! - w! > r.loseWeight.fastLossKgPerWeek)) return 'fastLoss';
}

/** Close a week. `weights` holds every week's optional weight so far, this week last. */
export function nextState(
  input: CoachSetup, st: CoachState, log: WeekLog, weights: (number | undefined)[] = [log.weightKg], r: CoachRules = coachRules,
): { state: CoachState; notes: Note[] } {
  const s = coachSetup.parse(input);
  const { previous: _drop, ...snapshot } = st;
  const next: CoachState = { ...snapshot, week: st.week + 1, previous: snapshot };
  if (st.status !== 'active') return { state: { ...st }, notes: [] };
  const worst = log.feels.reduce<Feel>((a, b) => rank[b] > rank[a] ? b : a, 'easy');
  if (worst === 'pain') return { state: { ...st, status: 'paused' }, notes: ['pain'] };
  if (log.daysOff >= r.breaks.restartAfterDays) return { state: { ...next, status: 'restart' }, notes: ['restart'] };
  if (log.daysOff >= r.breaks.stepBackAfterDays) {
    const back = st.previous ?? snapshot;
    return { state: { ...back, week: st.week + 1, previous: back }, notes: ['stepBack'] };
  }
  const planned = r.week.dayPatterns[s.days]!.length;
  const flag = s.weightKg || weights.some(w => w !== undefined) ? weightFlag(s, weights, r) : undefined;
  if (flag) return { state: next, notes: [flag] };
  if (log.done < planned || worst === 'hard') return { state: next, notes: ['repeat'] };

  // A qualifying week: one change at a time, alternating stage and minutes where both are possible.
  next.qualifying++;
  const before = weeklyMinutes(s, st, r);
  const top = finalStage(s, st, r);
  const perStage = st.adjusted ? r.adjustment.weeksPerStage : r.progression.weeksPerStage;
  const canStage = st.stage < top && (st.stage === 0
    ? next.qualifying >= r.progression.walkToRunAfterWeeks && st.length >= r.progression.walkToRunSessionMinutes
    : next.qualifying >= perStage);
  // Grow each session by whole minutes; trim the long session so the week never grows by more than the limit.
  const limit = Math.floor(before * (1 + r.progression.maxWeeklyIncrease));
  const length = Math.min(s.sessionMinutes, Math.max(st.length + 1, Math.floor(st.length * (1 + r.progression.maxWeeklyIncrease))));
  let long = longFor(s, length, r);
  while (long > length && weeklyMinutes(s, { length, long }, r) > limit) long--;
  if (s.goal === 'lose_weight' && before + sessionsPerWeek(s, r) > r.loseWeight.firstTarget) next.atTarget++;
  const cap = ceiling(s, next, r);
  const after = weeklyMinutes(s, { length, long }, r);
  const canMinutes = after > before && after <= cap && after <= limit;
  const stageUp = () => { next.stage++; next.qualifying = 0; next.lastChange = 'stage'; };
  const minutesUp = () => { next.length = length; next.long = long; next.lastChange = 'minutes'; };
  if (!r.progression.oneChangeAtATime) {
    if (canStage) stageUp();
    if (canMinutes) minutesUp();
    return { state: next, notes: canStage ? ['stageUp'] : canMinutes ? ['increase'] : ['hold'] };
  }
  if (canStage && (st.lastChange !== 'stage' || !canMinutes)) { stageUp(); return { state: next, notes: ['stageUp'] }; }
  if (canMinutes) { minutesUp(); return { state: next, notes: ['increase'] }; }
  return { state: next, notes: [s.goal === 'lose_weight' && cap < r.loseWeight.firstTarget ? 'needMoreTime' : 'hold'] };
}

/** After a pain pause: resume one week back. */
export function resume(st: CoachState): CoachState {
  const back = st.previous ?? st;
  return { ...back, week: st.week, status: 'active', previous: back };
}

/** Run a person through the plan: logs default to every session done and "manageable", no days off. */
export function simulate(input: CoachSetup, weeks: number, logs: Record<number, Partial<WeekLog>> = {}, r: CoachRules = coachRules) {
  let state = startState(input, r);
  const weights: (number | undefined)[] = [];
  const out: { plan: CoachWeek; log: WeekLog; notes: Note[] }[] = [];
  for (let w = 1; w <= weeks; w++) {
    const plan = planWeek(input, state, r);
    const log: WeekLog = { done: plan.sessions.length, feels: ['manageable'], daysOff: 0, ...logs[w] };
    weights.push(log.weightKg);
    const step = nextState(input, state, log, weights, r);
    out.push({ plan, log, notes: step.notes });
    state = step.state;
  }
  return out;
}
