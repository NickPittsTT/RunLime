import { z } from 'zod';
import { FILTER } from '../runs';

const kind = z.enum(['warm-up', 'run', 'walk', 'recover', 'cool-down', 'fast', 'easy']);
/** Optional per-step wording (Coach library modules, 21-11 §3): `cue` is spoken when the step starts, `label` is the
 *  plain-English instruction shown on the run screen. Older plans leave both out. */
const extra = { cue: z.string().max(80).optional(), label: z.string().max(160).optional() };
const step = z.union([
  z.strictObject({ type: kind, durationS: z.number().positive(), ...extra }),
  z.strictObject({ type: kind, distanceM: z.number().positive(), ...extra }),
]);
export type Step = z.infer<typeof step>;
const sample = z.object({ seconds: z.number().nonnegative(), metres: z.number().nonnegative() });
const stateSchema = z.object({
  index: z.int().nonnegative(), start: sample, last: sample,
  halfway: z.boolean(), countdown: z.boolean(),
  /** Session-wide halfway cue already given (Coach sessions, `halfway: 'session'`). */
  sessionHalf: z.boolean().default(false),
});
/** Optional cue wording and style (Personal Coach sessions, message 2026-12-21-09). Defaults keep the older plans. */
export type CueWording = Partial<Record<Step['type'] | 'halfway' | 'complete', string>>;
export type Workout = {
  steps: Step[];
  state?: z.input<typeof stateSchema>;
  cues?: CueWording;
  /** 'step' (default): halfway through each step; 'session': once, halfway through the whole timed session. */
  halfway?: 'step' | 'session';
  /** "Thirty seconds or less to go" near the end of timed steps (default on). */
  countdown?: boolean;
};
export type Cue = { index: number; event: 'start' | 'halfway' | 'last30' | 'complete'; text: string };

const starts = {
  'warm-up': 'Start with a gentle walk.',
  run: 'Settle into your run.',
  walk: 'Switch to a walk.',
  recover: 'Ease back for a breather.',
  'cool-down': 'Walk gently to finish.',
  fast: 'Pick up the pace.',
  easy: 'Ease into an easy run.',
};

/** Use cumulative active time and distance. Pass the returned workout into the next tick. */
export function nextCue(workout: Workout, elapsedSeconds: number, distanceM: number, maxSpeedMps: number = FILTER.maxSpeedMps) {
  const steps = z.array(step).min(1).parse(workout.steps);
  const now = sample.parse({ seconds: elapsedSeconds, metres: distanceM });
  const origin = { seconds: 0, metres: 0 };
  const state = stateSchema.parse(workout.state ?? { index: 0, start: origin, last: origin, halfway: false, countdown: false });
  const dt = now.seconds - state.last.seconds;
  const dm = now.metres - state.last.metres;
  if (dt < 0 || dm < 0 || dm > dt * z.number().positive().parse(maxSpeedMps)) throw new RangeError('Check workout progress');
  const cues: Cue[] = [];
  let entering = !workout.state;
  const words = workout.cues ?? {};
  const perSession = workout.halfway === 'session';
  const total = steps.every(x => 'durationS' in x) ? steps.reduce((t, x) => t + ('durationS' in x ? x.durationS : 0), 0) : 0;
  while (state.index < steps.length) {
    const index = state.index;
    const current = steps[index]!;
    if (entering) cues.push({ index, event: 'start', text: current.cue ?? words[current.type] ?? starts[current.type] });
    const timed = 'durationS' in current;
    const axis = timed ? 'seconds' : 'metres';
    const goal = timed ? current.durationS : current.distanceM;
    const progress = now[axis] - state.start[axis];
    if (progress < goal) {
      if (!perSession && !state.halfway && progress >= goal / 2) {
        state.halfway = true;
        cues.push({ index, event: 'halfway', text: 'Halfway through this step.' });
      }
      // A distance step has no known end time. Avoid a countdown at the start of short steps.
      if (workout.countdown !== false && timed && goal > 30 && !state.countdown && goal - progress <= 30) {
        state.countdown = true;
        cues.push({ index, event: 'last30', text: 'Thirty seconds or less to go.' });
      }
      break;
    }
    // Interpolate the other counter at the crossing, carrying surplus into the next step.
    const fraction = (progress - goal) / (now[axis] - state.last[axis]);
    state.start = { seconds: now.seconds - fraction * dt, metres: now.metres - fraction * dm };
    state.start[axis] = now[axis] - (progress - goal);
    state.index++;
    state.halfway = state.countdown = false;
    entering = true;
    if (state.index === steps.length) cues.push({ index, event: 'complete', text: words.complete ?? 'That’s the workout finished.' });
  }
  // One halfway cue for the whole session, after any step change at the same moment.
  if (perSession && total && !state.sessionHalf && state.index < steps.length && now.seconds >= total / 2) {
    state.sessionHalf = true;
    cues.push({ index: state.index, event: 'halfway', text: words.halfway ?? 'Halfway.' });
  }
  state.last = now;
  return { cues, workout: { ...workout, steps, state } };
}

const timedStep = (type: Step['type'], durationS: number): Step => ({ type, durationS });
function session(body: Step[]): Workout {
  return { steps: [timedStep('warm-up', 300), ...body, timedStep('cool-down', 300)] };
}
export const intervals = session(Array.from({ length: 4 }, (): Step[] =>
  [{ type: 'run', distanceM: 400 }, timedStep('recover', 90)]).flat());
export const tempo = session([timedStep('run', 900)]);

// First 5K. Each tuple gives repetitions, run seconds and walk seconds between runs.
type Block = [number, number, number];
const weeks: [Block, Block, Block][] = [
  [[8, 45, 90], [7, 60, 90], [8, 60, 75]],
  [[7, 75, 90], [6, 90, 90], [7, 90, 75]],
  [[6, 110, 90], [5, 135, 100], [6, 125, 80]],
  [[5, 160, 100], [4, 210, 120], [5, 180, 90]],
  [[4, 240, 105], [3, 330, 135], [4, 270, 90]],
  [[3, 375, 120], [3, 405, 90], [2, 630, 150]],
  [[3, 450, 90], [2, 720, 120], [2, 765, 90]],
  [[2, 810, 90], [1, 1500, 0], [1, 1740, 0]],
];
export const first5K: Workout[][] = weeks.map(week => week.map(([reps, run, walk]) => {
  const body: Step[] = [];
  for (let i = 0; i < reps; i++) {
    if (i) body.push(timedStep('walk', walk));
    body.push(timedStep('run', run));
  }
  return session(body);
}));
first5K.push([session([timedStep('run', 1800)]), session([timedStep('run', 1200)]),
  session([{ type: 'run', distanceM: 5000 }])]);
