import { z } from 'zod';
import { acsmVo2 } from '../runs';
import { coachRules, type CoachGoal, type CoachRules, type Feel } from './coachRules';
import type { CueWording, Step, Workout } from './workouts';
import { hardRunCues } from './content/sessions';

/**
 * Personal Coach v1 planner (owner message 2026-12-21-06, map C-20). Pure functions over `coach_rules`: the same code
 * drives the app and generates the trainer pack. Everything here runs on the phone; nothing is sent anywhere.
 */
export const ageBands = ['18-29', '30-39', '40-49', '50-59', '60+'] as const;
const goals = Object.keys(coachRules.goals) as [CoachGoal, ...CoachGoal[]];
const answers = Object.keys(coachRules.levelFromAnswer) as [keyof CoachRules['levelFromAnswer'], ...(keyof CoachRules['levelFromAnswer'])[]];
const minutes = coachRules.setup.sessionMinutes;
const lengths = coachRules.programme.lengthsDays;
export const coachSetup = z.strictObject({
  goal: z.enum(goals),
  /** Programme length in days (90 to 180, 21-11 §2). */
  programmeDays: z.union([z.literal(lengths[0]), z.literal(lengths[1]), z.literal(lengths[2]), z.literal(lengths[3])]).default(coachRules.programme.defaultDays),
  days: z.int().min(coachRules.setup.daysMin).max(coachRules.setup.daysMax),
  sessionMinutes: z.union([z.literal(minutes[0]), z.literal(minutes[1]), z.literal(minutes[2]), z.literal(minutes[3])]),
  level: z.enum(answers),
  ageBand: z.enum(ageBands).optional(),
  weightKg: z.number().min(coachRules.setup.weightKg.min).max(coachRules.setup.weightKg.max).optional(),
  heightCm: z.number().min(coachRules.setup.heightCm.min).max(coachRules.setup.heightCm.max).optional(),
  goalWeightKg: z.number().min(coachRules.setup.weightKg.min).max(coachRules.setup.weightKg.max).optional(),
  /** Lose weight (21-11 §4): the chosen pace, kg a week; never above 1. */
  paceKg: z.union([z.literal(0.25), z.literal(0.5), z.literal(0.75)]).optional(),
  readiness: z.record(z.string(), z.boolean()),
  acceptedRisk: z.boolean().default(false),
});
export type CoachSetup = z.input<typeof coachSetup>;
/** Saved set-ups from Coach v1: "first_5k" is now "train_for_event" (message 2026-12-21-11 §1). Use before parsing. */
export function upgradeSetup(raw: unknown): unknown {
  return raw && typeof raw === 'object' && (raw as { goal?: unknown }).goal === 'first_5k' ? { ...raw, goal: 'train_for_event' } : raw;
}
type Setup = z.output<typeof coachSetup>;
export type HardType = CoachRules['programme']['hardTypes'][number];
export type Note = Exclude<keyof CoachRules['wording'], 'feelOptions' | 'cues' | 'paceOptions'>;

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
  lastChange: 'minutes' | 'stage' | 'strength' | 'hard' | 'mix' | null;
  status: 'active' | 'paused' | 'restart' | 'linked' | 'complete';
  /** Strength sessions a week (21-11 §2), hard runs a week, the session mix after a weight plateau and the week it changed. */
  strength?: number;
  hard?: number;
  mix?: number;
  plateauWeek?: number;
  /** Lose weight, walkers: the answer to "Ready to add some easy running?" and the plan week it was given. */
  runChoice?: 'yes' | 'no';
  askedWeek?: number;
  previous?: Omit<CoachState, 'previous'>;
}
export interface Session {
  day: number;
  minutes: number;
  kind: 'walk' | 'walk_run' | 'run' | 'strength';
  /** A hard run (intervals, tempo, hills, fartlek) or power-walk intervals: the guided steps are built in. */
  hard?: HardType;
  variant?: 'power-intervals';
  steps?: Step[];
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
  /** 30-day block (1-based) and how many the programme has; total weeks; a lighter week. */
  block: number;
  blocks: number;
  weeks: number;
  lighter: boolean;
  strengthMinutes: number;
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
  /** Sessions done as "Walk instead today" (easier swap): the week counts as done but never as qualifying. */
  easierSwaps?: number;
}

const rank: Record<Feel, number> = { easy: 0, manageable: 1, hard: 2, pain: 3 };
const bodyMassIndex = (s: Pick<Setup, 'weightKg' | 'heightCm'>, kg = s.weightKg) =>
  kg && s.heightCm ? kg / (s.heightCm / 100) ** 2 : undefined;

/** Programme calendar (21-11 §2): week 1 starts on day 1; a block is 30 days. */
export function programmeWeeks(days: number) { return Math.ceil(days / 7); }
export function blockOf(week: number, r: CoachRules = coachRules) { return Math.floor(((week - 1) * 7) / r.programme.blockDays) + 1; }
export function blocksIn(days: number, r: CoachRules = coachRules) { return Math.ceil(days / r.programme.blockDays); }
/** The first week of a new block (from block 2): the block review is shown. */
export function blockStarts(week: number, r: CoachRules = coachRules) { return week > 1 && blockOf(week, r) !== blockOf(week - 1, r); }
export function isLighterWeek(week: number, r: CoachRules = coachRules) { return r.programme.lighterEvery > 0 && week % r.programme.lighterEvery === 0; }
function strengthTarget(s: Setup, week: number, r: CoachRules) {
  const per = r.goals[s.goal].strength as readonly number[];
  return per[Math.min(blockOf(week, r), per.length) - 1] ?? 0;
}
function hardMax(s: Setup, week: number, r: CoachRules) {
  if (!r.goals[s.goal].hardRuns) return 0;
  return s.goal === 'run_further' && week >= r.programme.runFurtherSecondFromWeek ? r.programme.runFurtherHardMax : r.programme.hardMaxPerWeek;
}

/** Any yes on the readiness check needs the "checked or accept the risk" tick before a plan is shown. */
export function needsDoctorTick(s: CoachSetup) {
  return Object.values(s.readiness).some(Boolean) && !s.acceptedRisk;
}
export function setupNotes(s: CoachSetup, r: CoachRules = coachRules): Note[] {
  const low = bodyMassIndex(s, s.goalWeightKg);
  return low !== undefined && low < r.loseWeight.lowBodyMassIndex ? ['lowGoal'] : [];
}

function finalStage(s: Setup, st: Pick<CoachState, 'level' | 'runChoice'>, r: CoachRules) {
  if (s.goal === 'walk_more') return 0;
  // Get stronger and Maintenance keep the start stage (no new running intervals).
  if (!r.goals[s.goal].stages) return r.levels[st.level - 1]!.stage;
  // Weight loss: walkers keep walking unless they said yes to the running offer.
  if (s.goal === 'lose_weight' && r.levels[st.level - 1]!.kind === 'walk' && st.runChoice !== 'yes') return 0;
  return r.goals[s.goal].finalStage;
}

/** Lose weight, walkers: is "Ready to add some easy running?" due this week? (offered, never forced) */
export function runOfferDue(input: CoachSetup, st: CoachState, r: CoachRules = coachRules) {
  const s = coachSetup.parse(input);
  const o = r.loseWeight;
  if (!o.walkersOfferWalkRun || s.goal !== 'lose_weight' || st.status !== 'active' || st.stage !== 0) return false;
  if (r.levels[st.level - 1]!.kind !== 'walk' || st.runChoice === 'yes') return false;
  if (st.qualifying < o.offerAfterWeeks || st.length < o.offerSessionMinutes) return false;
  return st.runChoice !== 'no' || st.week - (st.askedWeek ?? 0) >= o.askAgainWeeks;
}
/** The answer: yes → walk-run stage 1 from this week (one change: minutes stay); no → keep walking, ask again later. */
export function answerRunOffer(st: CoachState, yes: boolean): CoachState {
  return yes
    ? { ...st, runChoice: 'yes', askedWeek: st.week, stage: 1, qualifying: 0, lastChange: 'stage' }
    : { ...st, runChoice: 'no', askedWeek: st.week };
}
function ceiling(s: Setup, st: Pick<CoachState, 'atTarget'>, r: CoachRules) {
  const goal = s.goal === 'lose_weight'
    ? st.atTarget >= r.loseWeight.holdWeeks ? r.loseWeight.secondTarget : r.loseWeight.firstTarget
    : r.goals[s.goal].weeklyCeiling;
  return Math.min(goal, s.days * s.sessionMinutes);
}

const sessionsPerWeek = (s: Setup, r: CoachRules) => r.week.dayPatterns[s.days]!.length;
const hasLong = (s: Setup, r: CoachRules) => r.goals[s.goal].longSession && sessionsPerWeek(s, r) > 1;
/** Planned minutes a week for a session length. */
export function weeklyMinutes(input: CoachSetup, st: Pick<CoachState, 'length' | 'long'>, r: CoachRules = coachRules) {
  const s = coachSetup.parse(input);
  const n = sessionsPerWeek(s, r);
  return hasLong(s, r) ? (n - 1) * st.length + st.long : n * st.length;
}
function longFor(s: Setup, length: number, r: CoachRules) {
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
    status: s.goal === 'train_for_event' ? 'linked' : 'active',
    strength: 0, hard: 0, mix: 0,
  };
  base.strength = strengthTarget(s, 1, r);
  base.stage = Math.min(r.levels[level - 1]!.stage, finalStage(s, base, r));
  base.length = Math.min(s.sessionMinutes, r.levels[level - 1]!.startSessionMinutes);
  base.long = longFor(s, base.length, r);
  while (base.length > 1 && weeklyMinutes(s, base, r) > ceiling(s, base, r)) { base.length--; base.long = longFor(s, base.length, r); }
  return base;
}

/** Which set-up answer today's level stands for ("Level up", "Repeat with a twist"; 21-11 §7). */
export function levelToday(st: Pick<CoachState, 'stage' | 'length'>, r: CoachRules = coachRules): Setup['level'] {
  const last = r.stages.length - 1;
  if (st.stage >= last) return 'run_30';
  if (st.stage >= r.stages.findIndex((x) => x.run >= 600)) return 'run_10';
  if (st.stage > 0) return 'run_1';
  return st.length >= 30 ? 'walk_30' : 'cant_walk_30';
}
/**
 * A new programme that carries on from the last one (21-11 §7): the stage and session length the person has reached,
 * inside the new goal's own limits, and never more than `journey.carryIncrease` above the last weekly minutes. Strength
 * and hard runs still build up one change at a time from the start.
 */
export function carryState(input: CoachSetup, prev: { setup: CoachSetup; state: Pick<CoachState, 'stage' | 'length' | 'long'> }, r: CoachRules = coachRules): CoachState {
  const s = coachSetup.parse(input);
  const base = startState(s, r);
  if (base.status !== 'active') return base;
  const top = r.goals[s.goal].stages ? finalStage(s, base, r) : r.stages.length - 1;
  const stage = Math.min(top, Math.max(base.stage, prev.state.stage));
  const cap = Math.min(ceiling(s, base, r), Math.max(weeklyMinutes(s, base, r), Math.floor(weeklyMinutes(prev.setup, prev.state, r) * (1 + r.journey.carryIncrease))));
  let length = Math.min(s.sessionMinutes, Math.max(base.length, prev.state.length));
  while (length > base.length && weeklyMinutes(s, { length, long: longFor(s, length, r) }, r) > cap) length--;
  return { ...base, stage, length, long: longFor(s, length, r) };
}

/** MET of walking or running at a speed (the tracker's ACSM equations, 1 MET = 3.5 ml/kg/min). */
export function metAt(kmh: number, activity: 'run' | 'walk') {
  return acsmVo2(kmh / 0.06, 0, activity) / 3.5;
}
/** kcal = MET × kg × hours (message 2026-12-21-11 §4), per minute. */
export function kcalPerMinute(kmh: number, activity: 'run' | 'walk', kg: number) {
  return metAt(kmh, activity) * kg / 60;
}
function describe(kind: Session['kind'], total: number, run: number, walk: number, repeats: number, extra: number, warm: number) {
  const m = (sec: number) => sec % 60 ? `${Math.floor(sec / 60)}½ min` : `${sec / 60} min`;
  if (kind === 'walk') return `Brisk walk, ${total} min`;
  if (kind === 'run') return `Walk ${warm} min, run easily for ${total - 2 * warm} min, walk ${warm} min (${total} min)`;
  if (!walk) return `Walk ${warm} min, run ${m(run)} without stopping, walk the rest (${total} min)`;
  return `Walk ${warm} min, then ${repeats} × (run ${m(run)}, walk ${m(walk)})${extra ? `, then run ${m(extra)}` : ''}, walk the rest (${total} min)`;
}

/** One session of `total` minutes at a walk-run stage (also used by the swaps). */
function buildSession(day: number, total: number, kind: Session['kind'], stageIndex: number, kg: number, r: CoachRules,
  flags: { long: boolean; easyDay: boolean }): Session {
  const stage = r.stages[stageIndex]!;
  const warm = r.week.warmUpMinutes;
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
  const kcal = Math.round(runMinutes * kcalPerMinute(r.calories.runKmh, 'run', kg) + (total - runMinutes) * kcalPerMinute(r.calories.walkKmh, 'walk', kg));
  return {
    day, minutes: total, kind, long: flags.long, easyDay: flags.easyDay,
    runSeconds: run, walkSeconds: walk, repeats, extraRunSeconds: extra, kcal, text: describe(kind, total, run, walk, repeats, extra, warm),
  };
}

/**
 * A session as a guided workout for the tracker (message 2026-12-21-09 §1): warm-up walk, the run and walk intervals,
 * then a cool-down walk for the rest of the time; a brisk walk is one walking step. Spoken cues come from
 * `coach_rules` ("Run now", "Walk now", "Halfway", "Cool-down"). The steps always add up to the session's minutes.
 */
export function sessionWorkout(x: Session, r: CoachRules = coachRules): Workout {
  const total = x.minutes * 60;
  const style: { cues: CueWording; halfway: 'step' | 'session'; countdown: boolean } = { cues: { ...r.wording.cues, walk: x.kind === 'walk' ? r.wording.brisk : r.wording.cues.walk }, halfway: r.guided.halfway, countdown: r.guided.countdown };
  if (x.variant === 'power-intervals') style.cues = { ...style.cues, fast: r.wording.powerCue, walk: r.wording.cues.walk };
  if (x.steps) return { steps: x.hard ? hardRunCues(x.steps, x.hard) : x.steps, ...style };
  if (x.kind === 'walk') return { steps: [{ type: 'walk', durationS: total }], ...style };
  const warm = Math.min(r.week.warmUpMinutes * 60, Math.floor(total / 3));
  const steps: Step[] = [{ type: 'warm-up', durationS: warm }];
  let used = warm;
  for (let i = 0; i < x.repeats; i++) {
    const run = Math.min(x.runSeconds, total - used);
    if (run > 0) { steps.push({ type: 'run', durationS: run }); used += run; }
    const walk = Math.min(x.walkSeconds, total - used);
    if (walk > 0) { steps.push({ type: 'walk', durationS: walk }); used += walk; }
  }
  const extra = Math.min(x.extraRunSeconds, total - used);
  if (extra > 0) { steps.push({ type: 'run', durationS: extra }); used += extra; }
  if (total - used > 0) steps.push({ type: 'cool-down', durationS: total - used });
  return { steps, ...style };
}

/**
 * Swaps for today (message 2026-12-21-09 §2). "Walk instead today" on any running session; "Run/walk instead today"
 * only on a walking session when the person's stage already has running and yesterday was not a running outing.
 */
export function swapOptions(x: Session, st: Pick<CoachState, 'stage' | 'status'>, ranYesterday: boolean, r: CoachRules = coachRules): ('walk' | 'walk_run')[] {
  if (st.status !== 'active' || x.kind === 'strength') return [];
  if (x.variant) return ['walk'];
  if (x.kind !== 'walk') return ['walk'];
  return st.stage > 0 && !ranYesterday && r.swaps.harderOnlyAtCurrentStage ? ['walk_run'] : [];
}
export function swapSession(input: CoachSetup, x: Session, st: Pick<CoachState, 'stage'>, to: 'walk' | 'walk_run', r: CoachRules = coachRules): Session {
  const s = coachSetup.parse(input);
  const kind: Session['kind'] = to === 'walk' ? 'walk' : st.stage === r.stages.length - 1 ? 'run' : 'walk_run';
  return buildSession(x.day, x.minutes, kind, to === 'walk' ? 0 : st.stage, s.weightKg ?? r.calories.defaultKg, r, { long: x.long, easyDay: false });
}

const kcalMet = (met: number, kg: number, minutes: number) => Math.round(met * kg * minutes / 60);
const mmss = (sec: number) => sec % 60 ? `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} min` : `${sec / 60} min`;
/** A hard run of the same length: walk warm-up, easy running, the hard part, easy running, walk cool-down. */
function hardSession(x: Session, type: HardType, kg: number, r: CoachRules): Session {
  const h = r.programme.hardSessions[type];
  const warm = Math.min(r.week.warmUpMinutes * 60, Math.floor(x.minutes * 60 / 4));
  const middle = x.minutes * 60 - 2 * warm;
  const easy = Math.min(300, Math.floor(middle / 4));
  const steps: Step[] = [{ type: 'warm-up', durationS: warm }, { type: 'easy', durationS: easy }];
  let used = easy;
  let repeats = 0;
  if (h.easy === 0) {
    const fast = Math.max(60, Math.min(2 * h.fast, middle - 2 * easy));
    steps.push({ type: 'fast', durationS: fast }); used += fast; repeats = 1;
  } else {
    while (used + h.fast + h.easy <= middle - easy && repeats < 12) {
      steps.push({ type: 'fast', durationS: h.fast }, { type: 'easy', durationS: h.easy });
      used += h.fast + h.easy; repeats++;
    }
  }
  if (middle - used > 0) steps.push({ type: 'easy', durationS: middle - used });
  steps.push({ type: 'cool-down', durationS: warm });
  const text = h.easy === 0
    ? `${h.label}: walk ${warm / 60} min, easy run ${mmss(easy)}, ${mmss((steps[2] as { durationS: number }).durationS)} at a steady hard pace, easy run, walk ${warm / 60} min (${x.minutes} min)`
    : `${h.label}: walk ${warm / 60} min, easy run ${mmss(easy)}, ${repeats} × (hard ${mmss(h.fast)}, easy ${mmss(h.easy)}), easy run, walk ${warm / 60} min (${x.minutes} min)`;
  return { ...x, hard: type, steps, text, kcal: Math.round(x.kcal * 1.1) };
}
/** Power-walk intervals of the same length (plateau mix). */
function powerWalk(x: Session, kg: number, r: CoachRules): Session {
  const pw = r.programme.powerWalk;
  const warm = Math.min(r.week.warmUpMinutes * 60, Math.floor(x.minutes * 60 / 4));
  const middle = x.minutes * 60 - 2 * warm;
  const repeats = Math.max(1, Math.floor(middle / (pw.fast + pw.easy)));
  const steps: Step[] = [{ type: 'warm-up', durationS: warm }];
  for (let i = 0; i < repeats; i++) steps.push({ type: 'fast', durationS: pw.fast }, { type: 'walk', durationS: pw.easy });
  const left = middle - repeats * (pw.fast + pw.easy);
  steps.push({ type: 'cool-down', durationS: warm + Math.max(0, left) });
  return { ...x, variant: 'power-intervals', steps, kcal: Math.round(x.kcal * 1.1),
    text: `Power-walk intervals: walk ${warm / 60} min, ${repeats} × (fast walk ${mmss(pw.fast)}, easy walk ${mmss(pw.easy)}), walk the rest (${x.minutes} min)` };
}
function strengthSession(day: number, minutes: number, kg: number, r: CoachRules): Session {
  return { day, minutes, kind: 'strength', long: false, easyDay: false, runSeconds: 0, walkSeconds: 0, repeats: 0, extraRunSeconds: 0,
    kcal: kcalMet(r.programme.strengthMet, kg, minutes), text: `${r.wording.strengthSession}, ${minutes} min` };
}

export function planWeek(input: CoachSetup, st: CoachState, r: CoachRules = coachRules): CoachWeek {
  const s = coachSetup.parse(input);
  const kg = s.weightKg ?? r.calories.defaultKg;
  const stage = r.stages[st.stage]!;
  const lighter = isLighterWeek(st.week, r);
  const out: CoachWeek = {
    week: st.week, status: st.status, weeklyMinutes: 0, stage: st.stage, stageLabel: stage.label, sessions: [], kcal: 0,
    kcalBasis: s.weightKg ? 'weight' : 'general', notes: [],
    block: blockOf(st.week, r), blocks: blocksIn(s.programmeDays, r), weeks: programmeWeeks(s.programmeDays), lighter, strengthMinutes: 0,
  };
  if (st.status !== 'active') {
    out.notes.push(({ linked: 'linked', paused: 'paused', restart: 'restart', complete: 'programmeEnd' } as const)[st.status]);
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
  const p = r.programme;
  // Maintenance: variety, a different mix each week in turn (21-11 §7); lighter weeks stay plain.
  const turn = r.journey.maintenanceMixes;
  const mix = s.goal === 'maintenance' ? (lighter ? 'standard' : turn[(st.week - 1) % p.lighterEvery % turn.length]!) : p.mixes[st.mix ?? 0] ?? 'standard';
  const shorter = (m: number) => lighter ? Math.max(Math.min(m, p.minSessionMinutes), Math.round(m * p.lighterShare)) : m;
  const build = (i: number, len: number) => buildSession(days[i]!, shorter(len), running[i] ? baseKind : 'walk', st.stage, kg, r, { long: i === longIndex, easyDay: baseKind !== 'walk' && !running[i] });
  out.sessions = days.map((_, i) => build(i, lengths[i]!));
  // Hard runs (21-11 §2): on running days that are not the long run and not the day before it; never in a lighter week.
  const longDay = longIndex >= 0 ? days[longIndex]! : -9;
  let hard = lighter ? 0 : Math.min(st.hard ?? 0, hardMax(s, st.week, r));
  for (let i = 0; i < n && hard > 0; i++) {
    const x = out.sessions[i]!;
    if (x.kind !== 'run' || x.long || x.day === longDay - 1) continue;
    const type = p.hardTypes[(st.week + (st.hard! - hard)) % p.hardTypes.length]!;
    out.sessions[i] = hardSession(x, type, kg, r);
    hard--;
  }
  // Plateau mix "power-intervals": the first walking session becomes power-walk intervals.
  if (mix === 'power-intervals') {
    const i = out.sessions.findIndex((x) => x.kind === 'walk' && !x.easyDay);
    const j = i >= 0 ? i : out.sessions.findIndex((x) => x.kind === 'walk');
    if (j >= 0) out.sessions[j] = powerWalk(out.sessions[j]!, kg, r);
  }
  // Strength (21-11 §2): on free days, keeping at least one full rest day and never the day before a hard run or the
  // long run; if there is no such day, it replaces an easy walk (or the last ordinary session).
  const want = Math.min(p.strengthMaxPerWeek, (st.strength ?? 0) + (mix === 'extra-strength' ? 1 : 0));
  const busy = new Set(out.sessions.map((x) => x.day));
  const avoid = new Set(out.sessions.filter((x) => x.hard || x.long).map((x) => x.day - 1));
  const strengthMinutes = shorter(p.strengthMinutes);
  for (let k = 0; k < want; k++) {
    const free = [6, 5, 4, 3, 2, 1, 0].filter((d) => !busy.has(d));
    const pick = free.length > p.restDaysMin ? (free.find((d) => !avoid.has(d) && !busy.has(d - 1) && !busy.has(d + 1)) ?? free.find((d) => !avoid.has(d))) : undefined;
    if (pick !== undefined && free.length - 1 >= p.restDaysMin) {
      busy.add(pick);
      out.sessions.push(strengthSession(pick, strengthMinutes, kg, r));
      continue;
    }
    const i = out.sessions.findIndex((x) => x.easyDay && x.kind === 'walk');
    const j = i >= 0 ? i : out.sessions.map((x, idx) => (!x.long && !x.hard && x.kind !== 'strength' ? idx : -1)).filter((v) => v >= 0).at(-1);
    if (j === undefined || j < 0) break;
    out.sessions[j] = strengthSession(out.sessions[j]!.day, strengthMinutes, kg, r);
  }
  out.sessions.sort((a, b) => a.day - b.day);
  // Mix "longer": one session 10 % longer (never past the person's chosen length). After the strength sessions are
  // placed, because on a full week they take the place of a walk.
  if (mix === 'longer') {
    const plain = out.sessions.filter((x) => x.kind !== 'strength' && !x.hard);
    const x = plain.find((v) => v.long) ?? plain.at(-1);
    if (x) {
      const i = days.indexOf(x.day);
      out.sessions[out.sessions.indexOf(x)] = build(i, Math.min(s.sessionMinutes, Math.max(lengths[i]! + 1, Math.round(lengths[i]! * 1.1))));
    }
  }
  out.weeklyMinutes = out.sessions.filter((x) => x.kind !== 'strength').reduce((t, x) => t + x.minutes, 0);
  out.strengthMinutes = out.sessions.filter((x) => x.kind === 'strength').reduce((t, x) => t + x.minutes, 0);
  out.kcal = out.sessions.reduce((t, x) => t + x.kcal, 0);
  if (blockStarts(st.week, r)) out.notes.push('blockReview');
  if (lighter) out.notes.push('lighterWeek');
  if (st.lastChange === 'strength') out.notes.push('strengthAdded');
  if (st.lastChange === 'hard' && !lighter) out.notes.push('hardAdded');
  if (st.plateauWeek === st.week) out.notes.push('plateau');
  if (out.sessions.some((x) => x.hard)) out.notes.push('hardRest');
  if (runOfferDue(s, st, r)) out.notes.push('runOffer');
  if (s.goal === 'lose_weight') {
    out.notes.push('paceGuide');
    if (ceiling(s, st, r) < r.loseWeight.firstTarget && st.length >= s.sessionMinutes) out.notes.push('needMoreTime');
  }
  return out;
}

function weightFlag(s: Setup, weights: (number | undefined)[], r: CoachRules): Note | undefined {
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
  // End of the programme (21-11 §2, §7): the review and "What's next?" follow.
  if (st.week >= programmeWeeks(s.programmeDays)) return { state: { ...next, status: 'complete' }, notes: ['programmeEnd'] };
  const planned = r.week.dayPatterns[s.days]!.length;
  const flag = s.weightKg || weights.some(w => w !== undefined) ? weightFlag(s, weights, r) : undefined;
  if (flag) return { state: next, notes: [flag] };
  // A lighter week changes nothing and does not count towards a stage (21-11 §2).
  if (isLighterWeek(st.week, r)) return { state: next, notes: ['lighterDone'] };
  if (log.done < planned || worst === 'hard') return { state: next, notes: ['repeat'] };
  if (log.easierSwaps && !r.swaps.easierCountsAsQualifying) return { state: next, notes: ['swapHold'] };
  // Weight loss plateau: weight flat for `plateauWeeks` weeks → change the session mix (that week's one change).
  const p = r.programme;
  const recent = weights.slice(-(p.plateauWeeks + 1));
  if (s.goal === 'lose_weight' && recent.length === p.plateauWeeks + 1 && recent.every((w) => w !== undefined) &&
      Math.max(...(recent as number[])) - Math.min(...(recent as number[])) <= p.flatKg &&
      (st.plateauWeek === undefined || next.week - st.plateauWeek > p.plateauWeeks)) {
    // The next mix that really changes this person's week: no third strength session, no longer walk when every session
    // is already as long as they chose. When only the current one is left, go back to the standard week.
    const from = st.mix ?? 0;
    const works = (i: number) => i !== from && (p.mixes[i] === 'extra-strength' ? (st.strength ?? 0) < p.strengthMaxPerWeek : p.mixes[i] === 'longer' ? st.length < s.sessionMinutes : true);
    const order = p.mixes.map((_, i) => i).slice(1);
    const mix = [...order.filter((i) => i > from), ...order.filter((i) => i < from)].find(works) ?? 0;
    return { state: { ...next, mix, plateauWeek: next.week, lastChange: 'mix' }, notes: ['plateau'] };
  }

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
  const canMinutes = r.goals[s.goal].grows && after > before && after <= cap && after <= limit;
  // Layering, one change at a time (21-11 §2): a new block's strength session first, then a hard run for continuous
  // runners, then the walk-run stage or the minutes.
  if (strengthTarget(s, next.week, r) > (st.strength ?? 0) && p.mixes[st.mix ?? 0] === 'extra-strength') {
    // The plateau mix already added it: it becomes the regular one, and the week's one change can be something else.
    next.strength = (st.strength ?? 0) + 1;
    next.mix = 0;
  } else if (strengthTarget(s, next.week, r) > (st.strength ?? 0)) {
    return { state: { ...next, strength: (st.strength ?? 0) + 1, lastChange: 'strength' }, notes: ['strengthAdded'] };
  }
  const runner = st.stage === r.stages.length - 1;
  if (runner && (st.hard ?? 0) < hardMax(s, next.week, r) && next.qualifying >= p.hardFromQualifyingWeeks && st.lastChange !== 'hard') {
    return { state: { ...next, hard: (st.hard ?? 0) + 1, lastChange: 'hard' }, notes: ['hardAdded'] };
  }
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
export function simulate(input: CoachSetup, weeks: number, logs: Record<number, Partial<WeekLog>> = {}, r: CoachRules = coachRules,
  choices: { runOffer?: boolean } = {}) {
  let state = startState(input, r);
  const weights: (number | undefined)[] = [];
  const out: { plan: CoachWeek; log: WeekLog; notes: Note[] }[] = [];
  for (let w = 1; w <= weeks; w++) {
    if (choices.runOffer !== undefined && runOfferDue(input, state, r)) state = answerRunOffer(state, choices.runOffer);
    const plan = planWeek(input, state, r);
    const log: WeekLog = { done: plan.sessions.length, feels: ['manageable'], daysOff: 0, ...logs[w] };
    weights.push(log.weightKg);
    const step = nextState(input, state, log, weights, r);
    out.push({ plan, log, notes: step.notes });
    state = step.state;
  }
  return out;
}
