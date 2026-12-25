/**
 * Workout library engine (message 2026-12-21-11 §3): turns a Coach library module into something the phone can run.
 *  - route sessions (walks and runs outdoors): guided steps for the run screen's cue engine, with the module's own
 *    spoken cues (intervals, fartlek, hills, strides, tempo…), rotated so the same words do not repeat;
 *  - timer sessions (strength circuits, mobility, indoor rain-day sessions, cross-training): a timer plan with spoken
 *    cues for each exercise, rest, "ten seconds", "next up", the last round, halfway and the finish;
 *  - pool sessions: no guided audio at all (CX-33); the person records time and feel afterwards.
 * Rain-day swaps (June to December, Trinidad and Tobago's wet season) come from the modules' own `replaces` lists.
 * Pure TypeScript: the same code runs on Android, iOS and the web.
 */
import { day } from '../calendar';
import type { Step, Workout } from '../workouts';
import { coachLibrary, guidedAudio, offerable, type Ability, type CoachModule } from './library';
import { RUN_KINDS, WALK_KINDS, type ModuleStep } from './schema';

type Level = 1 | 2 | 3;
type CueEvent = 'start' | 'run' | 'walk' | 'ease-off' | 'pick-up' | 'hill-up' | 'hill-down' | 'stride' | 'halfway'
  | 'last-interval' | 'cool-down' | 'finish' | 'exercise' | 'ten-seconds' | 'rest' | 'next-up' | 'last-round';

/** Built-in wording when a script has no line for an event (never empty, at most 8 words). */
const FALLBACK: Record<CueEvent, string> = {
  start: 'Start gently.', run: 'Run now.', walk: 'Walk now.', 'ease-off': 'Ease off now.', 'pick-up': 'Pick it up now.',
  'hill-up': 'Uphill now. Short steps.', 'hill-down': 'Walk down gently.', stride: 'Smooth stride now.', halfway: 'Halfway.',
  'last-interval': 'Last one. Stay controlled.', 'cool-down': 'Cool down now.', finish: 'Session done. Well done.',
  exercise: 'Begin {exercise}.', 'ten-seconds': 'Ten seconds left.', rest: 'Rest now.', 'next-up': 'Next is {exercise}.',
  'last-round': 'Last round.',
};

/** One step of a level with its blocks unrolled. */
export interface FlatStep extends Omit<ModuleStep, 'reps'> { round?: number; rounds?: number; exerciseName?: string }

export function moduleById(id: string): CoachModule | undefined {
  return coachLibrary().moduleById.get(id);
}

/** A level's steps with repeated blocks unrolled (round n of N kept), exercise names filled in. */
export function flatten(m: CoachModule, level: Level): FlatStep[] {
  const names = new Map(coachLibrary().exercises.map((e) => [e.id, e.name]));
  const out: FlatStep[] = [];
  const add = (s: ModuleStep, round?: number, rounds?: number) => {
    const { reps: _reps, ...rest } = s;
    out.push({ ...rest, ...(round ? { round, rounds } : {}), ...(s.exercise ? { exerciseName: names.get(s.exercise) ?? s.exercise } : {}) });
  };
  for (const x of m.levels[level - 1]!.steps) {
    if ('repeat' in x) for (let r = 1; r <= x.repeat; r++) for (const s of x.steps) add(s, r, x.repeat);
    else add(x);
  }
  return out;
}

export type SessionMode = 'route' | 'timer' | 'log';
/** Pool: no guided audio (log afterwards). Walks and runs outdoors: the run screen. Everything else: the timer screen. */
export function sessionMode(m: CoachModule): SessionMode {
  if (!guidedAudio(m)) return 'log';
  if (m.type === 'walk' || m.type === 'run') return 'route';
  const outdoor = m.levels.every((l) => flatten(m, l.level).every((s) => (WALK_KINDS as readonly string[]).includes(s.kind) && s.kind !== 'stairs'));
  return m.type === 'recovery' && outdoor ? 'route' : 'timer';
}

/** Q18: a run whose main part goes on in one piece at every level, with no timed walk breaks (so not "Walk and short jog" or intervals). */
export function continuousRun(m: CoachModule): boolean {
  const main = (level: Level) => flatten(m, level).filter((s) => s.part === 'main');
  return m.type === 'run' && m.levels.some((l) => main(l.level).every((s) => (RUN_KINDS as readonly string[]).includes(s.kind) && s.kind !== 'recover'));
}

/** Total planned minutes of a level (distance steps are not counted; the run screen times them). */
export function moduleMinutes(m: CoachModule, level: Level) {
  return Math.round(flatten(m, level).reduce((t, s) => t + (s.durationS ?? 0), 0) / 60);
}

/** Picks the n-th line of an event, so a session never repeats the same words twice in a row. */
function scriptLines(id: string | undefined, seed: number) {
  const lib = coachLibrary();
  const script = lib.cueScripts.find((c) => c.id === id) ?? lib.cueScripts.find((c) => c.id === 'general-cues');
  const used = new Map<CueEvent, number>();
  return (event: CueEvent, fill: { exercise?: string; n?: number } = {}) => {
    const list = (script?.cues as Partial<Record<CueEvent, string[]>> | undefined)?.[event];
    const n = used.get(event) ?? 0;
    used.set(event, n + 1);
    const raw = list?.length ? list[(seed + n) % list.length]! : FALLBACK[event];
    return raw.replace('{exercise}', fill.exercise ?? 'the next move').replace('{n}', String(fill.n ?? ''));
  };
}
const lines = (m: CoachModule, level: Level, seed: number) => scriptLines(m.levels[level - 1]!.cueScript ?? m.cueScript, seed);

/** The library's cue script for each kind of Coach harder run (21-11 §2 and §3). */
export const HARD_SCRIPTS = { intervals: 'intervals-cues', tempo: 'tempo-cues', hills: 'hills-cues', fartlek: 'fartlek-cues' } as const;
/** A Coach harder run's steps with the library's spoken cues: "pick up" (or "uphill") on each hard part, "ease off"
 *  (or "walk down") after it, "last interval" on the final one. Other steps keep Coach's own wording. */
export function hardRunCues(steps: Step[], type: keyof typeof HARD_SCRIPTS, seed = 0): Step[] {
  const say = scriptLines(HARD_SCRIPTS[type], seed);
  const fast = steps.map((s, i) => (s.type === 'fast' ? i : -1)).filter((i) => i >= 0);
  return steps.map((s, i) => {
    if (s.type === 'fast') {
      const cue = i === fast.at(-1) && fast.length > 1 ? say('last-interval') : say(type === 'hills' ? 'hill-up' : 'pick-up');
      return { ...s, cue };
    }
    if (s.type === 'easy' && steps[i - 1]?.type === 'fast') return { ...s, cue: say(type === 'hills' ? 'hill-down' : 'ease-off') };
    return s;
  });
}

const isRun = (k: string) => (RUN_KINDS as readonly string[]).includes(k);
const HARD = new Set(['run', 'tempo', 'fast', 'stride', 'hill-run', 'race-pace']);

/**
 * Guided steps for the run screen (route sessions). Step types for the cue engine: warm-up walking "warm-up", warm-up
 * jogging "easy", cool-down "cool-down", main walking "walk", recoveries "recover", easy running "easy", and the
 * faster work "fast" (or "run" for a plain steady run). Each step carries the module's own spoken cue and its
 * on-screen instruction.
 */
export function moduleWorkout(m: CoachModule, level: Level, seed = 0): Workout {
  const say = lines(m, level, seed);
  const flat = flatten(m, level);
  const mainHard = flat.map((s, i) => (s.part === 'main' && HARD.has(s.kind) && (s.effort ?? m.levels[level - 1]!.effort) !== 'full-sentences' ? i : -1)).filter((i) => i >= 0);
  const lastHard = mainHard.at(-1);
  const steps: Step[] = flat.map((s, i) => {
    const hard = mainHard.includes(i);
    const type: Step['type'] = s.part === 'warm-up' ? (isRun(s.kind) ? 'easy' : 'warm-up')
      : s.part === 'cool-down' ? 'cool-down'
      : s.kind === 'recover' || s.kind === 'rest' ? 'recover'
      : !isRun(s.kind) ? 'walk'
      : hard ? 'fast' : s.kind === 'easy-run' ? 'easy' : 'run';
    const prev = flat[i - 1];
    const cue = i === 0 ? say('start')
      : s.part === 'cool-down' ? say('cool-down')
      : hard && i === lastHard && mainHard.length > 1 ? say('last-interval')
      : hard ? say(s.kind === 'stride' ? 'stride' : s.kind === 'hill-run' ? 'hill-up' : 'pick-up')
      : type === 'recover' ? say(prev?.kind === 'hill-run' ? 'hill-down' : 'ease-off')
      : isRun(s.kind) ? say('run') : say('walk');
    const base = { type, cue, label: s.text };
    return s.durationS !== undefined ? { ...base, durationS: s.durationS } : { ...base, distanceM: s.distanceM! };
  });
  return { steps, halfway: 'session', cues: { halfway: say('halfway'), complete: say('finish') } };
}

// ---------------------------------------------------------------- timer sessions (circuits, mobility, indoor)
export interface TimerItem {
  /** 'work': an exercise or a movement; 'rest'; 'warm-up' and 'cool-down' parts. */
  kind: 'warm-up' | 'work' | 'rest' | 'cool-down';
  seconds: number;
  title: string;
  text: string;
  round?: number;
  rounds?: number;
}
export interface TimerPlan { module: string; level: Level; items: TimerItem[]; totalS: number; hydration?: string }
export interface TimerCue { at: number; text: string; item: number }

const TITLE: Partial<Record<FlatStep['kind'], string>> = {
  walk: 'Walk', 'brisk-walk': 'Brisk walk', 'power-walk': 'Power walk', 'hill-walk': 'Hill walk', stairs: 'Stairs',
  recover: 'Recover', rest: 'Rest', mobility: 'Mobility', stretch: 'Stretch', 'cross-training': 'Keep moving',
};

/** The timer screen's plan and every cue it will speak, at the second it is due. Distance steps never occur here. */
export function timerPlan(m: CoachModule, level: Level, seed = 0): TimerPlan & { cues: TimerCue[] } {
  const say = lines(m, level, seed);
  const flat = flatten(m, level).filter((s) => s.durationS !== undefined);
  const items: TimerItem[] = flat.map((s) => ({
    kind: s.part !== 'main' ? s.part : s.kind === 'rest' || s.kind === 'recover' ? 'rest' : 'work',
    seconds: s.durationS!,
    title: s.exerciseName ?? TITLE[s.kind] ?? 'Move',
    text: s.text,
    ...(s.round ? { round: s.round, rounds: s.rounds } : {}),
  }));
  const totalS = items.reduce((t, x) => t + x.seconds, 0);
  const cues: TimerCue[] = [];
  let at = 0;
  let lastRoundSaid = false;
  items.forEach((x, i) => {
    const nextWork = items.slice(i + 1).find((y) => y.kind === 'work');
    if (i === 0) cues.push({ at, item: i, text: say('start') });
    else if (x.kind === 'cool-down' && items[i - 1]?.kind !== 'cool-down') cues.push({ at, item: i, text: say('cool-down') });
    else if (x.kind === 'work') {
      const lastRound = !!x.rounds && x.rounds > 1 && x.round === x.rounds && !lastRoundSaid;
      if (lastRound) lastRoundSaid = true;
      cues.push({ at, item: i, text: (lastRound ? say('last-round', { n: 1 }) + ' ' : '') + say('exercise', { exercise: x.title }) });
    } else if (x.kind === 'rest') cues.push({ at, item: i, text: say('rest') });
    // "Next is …" 10 seconds before a rest ends; "Ten seconds left" on work of 20 seconds or more.
    if (x.kind === 'rest' && nextWork && x.seconds >= 20) cues.push({ at: at + x.seconds - 10, item: i, text: say('next-up', { exercise: nextWork.title }) });
    if (x.kind === 'work' && x.seconds >= 20) cues.push({ at: at + x.seconds - 10, item: i, text: say('ten-seconds') });
    at += x.seconds;
  });
  // One "Halfway" for the whole session, said with the first item that starts at or after the halfway point.
  const half = totalS / 2;
  if (half > 60) {
    cues.sort((a, b) => a.at - b.at);
    const starts = new Set(items.map((_, i) => items.slice(0, i).reduce((t, y) => t + y.seconds, 0)));
    const host = cues.find((c) => c.at >= half && starts.has(c.at));
    if (host) host.text = `${host.text} ${say('halfway')}`;
    else cues.push({ at: Math.floor(half), item: timerAt({ module: m.id, level, items, totalS }, half).index, text: say('halfway') });
  }
  cues.push({ at: totalS, item: items.length - 1, text: say('finish') });
  cues.sort((a, b) => a.at - b.at);
  return { module: m.id, level, items, totalS, cues, ...(m.hydration ? { hydration: m.hydration } : {}) };
}

/** Where the timer is after `elapsed` seconds (paused time not counted): item, seconds left in it, finished. */
export function timerAt(plan: TimerPlan, elapsed: number) {
  let t = 0;
  for (let i = 0; i < plan.items.length; i++) {
    const end = t + plan.items[i]!.seconds;
    if (elapsed < end) return { index: i, left: end - elapsed, finished: false };
    t = end;
  }
  return { index: plan.items.length - 1, left: 0, finished: true };
}
/** Cues due between two ticks (from < at ≤ to); the first tick (from < 0) includes the start cue. */
export function timerCuesBetween(plan: { cues: TimerCue[] }, from: number, to: number) {
  return plan.cues.filter((c) => (c.at > from && c.at <= to) || (from < 0 && c.at === 0));
}
/** "Skip": the elapsed time at which the next item starts (cues inside the skipped part are not spoken). */
export function skipTo(plan: TimerPlan, elapsed: number) {
  const { index, finished } = timerAt(plan, elapsed);
  if (finished) return plan.totalS;
  return plan.items.slice(0, index + 1).reduce((t, x) => t + x.seconds, 0);
}

// ---------------------------------------------------------------- rain-day swaps (June to December)
/** Trinidad and Tobago's wet season: rain-day swaps are offered from June to December (21-11 §3). */
export const RAIN_MONTHS = [6, 7, 8, 9, 10, 11, 12] as const;
export function rainSeason(isoDate: string) {
  const month = Number(isoDate.slice(5, 7));
  return (RAIN_MONTHS as readonly number[]).includes(month);
}
/** Coach plan sessions are not module-based: the module each kind of session stands for when it rains. */
const SESSION_MODULE: Record<'walk' | 'walk_run' | 'run' | 'strength', string[]> = {
  walk: ['brisk-walk', 'flat-loop', 'alternating-walk'], walk_run: ['brisk-walk'], run: ['brisk-walk'], strength: ['walk-strength'],
};
/**
 * Indoor options for a module (or a Coach session kind) on a date: only June–December, only rain-day modules whose
 * `replaces` list names it, and only ones this person may start (long-term and event-only rules, CX-33).
 */
export function rainSwaps(target: { module: string } | { session: keyof typeof SESSION_MODULE }, isoDate: string,
  ctx: { coachDays: number; ability?: Ability }): CoachModule[] {
  if (!rainSeason(isoDate)) return [];
  const ids = 'module' in target ? [target.module] : SESSION_MODULE[target.session];
  return coachLibrary().modules.filter((m) => m.type === 'rain-day' && (m.replaces ?? []).some((r) => ids.includes(r))
    && offerable(m, { path: 'start', ...ctx }));
}

/** A Coach session as the indoor swap sees it: its kind, planned minutes and whether it is a harder run. */
export type SwapSession = { kind: keyof typeof SESSION_MODULE; minutes: number; hard?: boolean };
export type IndoorOption = { module: CoachModule; level: Level; minutes: number };
const EFFORT_RANK = { 'full-sentences': 0, 'a-few-words': 1, 'hard-to-talk': 2 } as const;

/**
 * Indoor options for a Coach session (owner messages 2026-12-21-16 §2 and 21-17 disposition 3), any month (the weather
 * check decides when to offer them; the manual "Raining?" button keeps using rainSwaps' June–December rule).
 * - Run days (walk-run and run): Codex's indoor run modules (brief 2). Matched by planned duration (never longer than
 *   planned) and effort (never harder: easy days only "full sentences" levels; a harder run may also take "a few words"),
 *   never by distance or calories. Walk-run days: level 1 only. Closest duration first; within it, the level nearest to
 *   `ctx.level` (default 1) without going above it.
 * - Treadmill modules only with `ctx.treadmill` (the Coach question), and never with `ctx.thunder` (lightning alert).
 * - The indoor walk is always offered last on run days (shorter, low-impact choice); walk and strength days get their
 *   usual indoor modules. The person always chooses; nothing is swapped automatically.
 */
export function indoorSwaps(session: SwapSession,
  ctx: { coachDays: number; ability?: Ability; treadmill?: boolean; thunder?: boolean; level?: Level }): IndoorOption[] {
  const ok = (m: CoachModule) => m.type === 'rain-day' && offerable(m, { path: 'start', coachDays: ctx.coachDays, ability: ctx.ability })
    && (!(m.equipment ?? []).includes('treadmill') || (!!ctx.treadmill && !ctx.thunder));
  const lib = coachLibrary().modules.filter(ok);
  const usual = (ids: string[]): IndoorOption[] => lib.filter((m) => !m.id.startsWith('indoor-run-') && (m.replaces ?? []).some((r) => ids.includes(r)))
    .map((m) => ({ module: m, level: 1 as Level, minutes: moduleMinutes(m, 1) }));
  if (session.kind === 'walk' || session.kind === 'strength') return usual(SESSION_MODULE[session.kind]);
  const want = ctx.level ?? 1;
  const maxEffort = session.hard ? 1 : 0;
  const options: IndoorOption[] = [];
  for (const m of lib.filter((x) => x.id.startsWith('indoor-run-'))) {
    const levels = m.levels
      .map((l) => ({ level: l.level as Level, minutes: moduleMinutes(m, l.level as Level), effort: EFFORT_RANK[l.effort] }))
      .filter((l) => l.minutes <= session.minutes && l.effort <= maxEffort && (session.kind !== 'walk_run' || l.level === 1));
    if (!levels.length) continue;
    const best = Math.max(...levels.map((l) => l.minutes));
    const atBest = levels.filter((l) => l.minutes === best);
    const pick = atBest.filter((l) => l.level <= want).sort((x, y) => y.level - x.level)[0] ?? atBest.sort((x, y) => x.level - y.level)[0]!;
    if (pick.level > want && session.kind === 'walk_run') continue;
    options.push({ module: m, level: pick.level, minutes: pick.minutes });
  }
  options.sort((x, y) => y.minutes - x.minutes || x.module.id.localeCompare(y.module.id));
  return [...options, ...usual(SESSION_MODULE.walk)];
}

/** Days since a date (TT), for the long-term unlock. */
export const daysSince = (isoDate: string, today: string) => day.parse(today) - day.parse(isoDate);

// ---------------------------------------------------------------- Coach strength days (21-11 §2 + §3)
/** Circuits Coach rotates through on strength days; people who cannot yet walk 30 minutes start with the chair circuit. */
export const STRENGTH_ROTATION = ['whole-body', 'lower-body', 'upper-core', 'core'] as const;
/** The library circuit for a Coach strength day: one module a week in rotation, level 1 in block 1, then 2, then 3. */
export function strengthFor(week: number, block: number, gentle = false): { module: CoachModule; level: Level } {
  const id = gentle ? 'chair-circuit' : STRENGTH_ROTATION[(week - 1) % STRENGTH_ROTATION.length]!;
  return { module: moduleById(id)!, level: Math.min(3, Math.max(1, block)) as Level };
}
