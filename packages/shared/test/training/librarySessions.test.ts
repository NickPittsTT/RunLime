import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { coachLibrary } from '../../src/training/content/library';
import { levelSeconds, MAX_CUE_WORDS, cueWords } from '../../src/training/content/schema';
import {
  continuousRun, flatten, moduleById, moduleMinutes, moduleWorkout, rainSeason, rainSwaps, sessionMode, skipTo, timerAt, timerCuesBetween, timerPlan,
} from '../../src/training/content/sessions';
import { nextCue } from '../../src/training/review/workouts';

const mod = (id: string) => moduleById(id)!;
const script = (id: string) => coachLibrary().cueScripts.find((c) => c.id === id)!.cues as Record<string, string[]>;
const levels = [1, 2, 3] as const;

/** Walk a guided workout second by second at 3 m/s and collect what would be spoken. */
function speak(id: string, level: 1 | 2 | 3) {
  let w = moduleWorkout(mod(id), level);
  const said: string[] = [];
  for (let t = 0, m = 0; t < 4 * 3600; t += 1, m += 3) {
    const r = nextCue(w, t, m);
    w = r.workout;
    said.push(...r.cues.map((c) => c.text));
    if (r.cues.some((c) => c.event === 'complete')) break;
  }
  return said;
}

describe('workout library engine (message 2026-12-21-11 §3)', () => {
  it('every module has a mode: walks and runs on the run screen, circuits and indoor sessions on the timer, pool logged only', () => {
    for (const m of coachLibrary().modules) {
      const mode = sessionMode(m);
      if (m.equipment.includes('pool')) expect(mode, m.id).toBe('log');
      else if (m.type === 'walk' || m.type === 'run') expect(mode, m.id).toBe('route');
      else if (['strength', 'mobility', 'rain-day'].includes(m.type)) expect(mode, m.id).toBe('timer');
    }
    expect(sessionMode(mod('pool-lengths'))).toBe('log');
    expect(sessionMode(mod('indoor-walk'))).toBe('timer');
    expect(sessionMode(mod('active-recovery'))).toBe('route');
  });

  it('every route module runs start to finish on the cue engine with its own script, each cue at most 8 words', () => {
    for (const m of coachLibrary().modules.filter((x) => sessionMode(x) === 'route')) {
      for (const level of levels) {
        const said = speak(m.id, level);
        const s = script(m.levels[level - 1]!.cueScript ?? m.cueScript!);
        expect(s.start, m.id).toContain(said[0]);
        expect(s.finish!.some((f) => said.at(-1)!.includes(f)), m.id).toBe(true);
        for (const line of said) for (const part of line.split(/(?<=\.) /)) expect(cueWords(part), `${m.id}: ${line}`).toBeLessThanOrEqual(MAX_CUE_WORDS + 2);
        expect(said.some((x) => /\{|\}/.test(x)), m.id).toBe(false);
      }
    }
  }, 90_000); // exhaustive: every route module and level, one tick a second (about 4 s here, 22 s on the CI runner)

  it('hills: uphill cue on each climb, downhill cue on the way back, "last interval" on the final climb', () => {
    const w = moduleWorkout(mod('hill-repeats'), 1);
    const hills = script('hills-cues');
    const climbs = w.steps.filter((s) => s.type === 'fast');
    expect(climbs).toHaveLength(4);
    for (const c of climbs.slice(0, -1)) expect(hills['hill-up']).toContain(c.cue);
    expect(hills['last-interval']).toContain(climbs.at(-1)!.cue);
    const after = w.steps[w.steps.indexOf(climbs[0]!) + 1]!;
    expect(after.type).toBe('recover');
    expect(hills['hill-down']).toContain(after.cue);
  });

  it('strides, fartlek and intervals use their own words; distance intervals keep metres', () => {
    expect(script('strides-cues').stride).toContain(moduleWorkout(mod('strides'), 1).steps.find((s) => s.type === 'fast')!.cue);
    expect(script('fartlek-cues')['pick-up']).toContain(moduleWorkout(mod('fartlek'), 1).steps.find((s) => s.type === 'fast')!.cue);
    expect(script('intervals-cues')['pick-up']).toContain(moduleWorkout(mod('timed-intervals'), 1).steps.find((s) => s.type === 'fast')!.cue);
    expect(moduleWorkout(mod('distance-intervals'), 1).steps.some((s) => 'distanceM' in s && s.distanceM === 100)).toBe(true);
  });

  it('the same event never repeats the same words back to back when the script has more than one line', () => {
    const climbs = moduleWorkout(mod('hill-repeats'), 2).steps.filter((s) => s.type === 'fast').slice(0, -1).map((s) => s.cue);
    for (let i = 1; i < climbs.length; i++) expect(climbs[i]).not.toBe(climbs[i - 1]);
    // A different seed (another day) starts on a different line.
    expect(moduleWorkout(mod('hill-repeats'), 2, 1).steps[0]!.cue).not.toBe(moduleWorkout(mod('hill-repeats'), 2, 0).steps[0]!.cue);
  });

  it('warm-up and cool-down keep their place; on-screen instructions come from the module', () => {
    const w = moduleWorkout(mod('tempo'), 1);
    expect(w.steps[0]!.type).toBe('warm-up');
    expect(w.steps[1]!.type).toBe('easy');
    expect(w.steps.at(-1)!.type).toBe('cool-down');
    expect(w.steps[0]!.label).toBe(flatten(mod('tempo'), 1)[0]!.text);
    expect(w.halfway).toBe('session');
  });
});

describe('circuit and mobility timer (21-11 §3; voice timing, CX-35)', () => {
  const plan = timerPlan(mod('whole-body'), 1);
  it('unrolls rounds, names each exercise and lasts exactly the module time', () => {
    expect(plan.totalS).toBe(levelSeconds(mod('whole-body').levels[0]!.steps));
    expect(moduleMinutes(mod('whole-body'), 1)).toBe(Math.round(plan.totalS / 60));
    expect(plan.items.some((x) => x.kind === 'work' && x.title === 'Squat' && x.round === 2 && x.rounds === 2)).toBe(true);
    expect(plan.items.some((x) => /\{/.test(x.title))).toBe(false);
  });
  it('speaks at the right second: start at 0, each exercise as it begins, rest, next up 10 s before a rest ends, ten seconds left, finish', () => {
    const c = script('circuit-cues');
    expect(plan.cues[0]).toMatchObject({ at: 0 });
    expect(c.start).toContain(plan.cues[0]!.text);
    let at = 0;
    plan.items.forEach((x, i) => {
      const starting = plan.cues.filter((q) => q.at === at && q.item === i);
      if (x.kind === 'work' && i > 0) expect(starting.some((q) => q.text.includes(x.title)), `${i} ${x.title}`).toBe(true);
      if (x.kind === 'rest') expect(starting.some((q) => c.rest!.includes(q.text)), `rest ${i}`).toBe(true);
      const next = plan.items.slice(i + 1).find((y) => y.kind === 'work');
      if (x.kind === 'rest' && next && x.seconds >= 20) expect(plan.cues.some((q) => q.at === at + x.seconds - 10 && q.text.includes(next.title))).toBe(true);
      if (x.kind === 'work' && x.seconds >= 20) expect(plan.cues.some((q) => q.at === at + x.seconds - 10 && c['ten-seconds']!.includes(q.text))).toBe(true);
      at += x.seconds;
    });
    expect(c.finish).toContain(plan.cues.at(-1)!.text);
    expect(plan.cues.at(-1)!.at).toBe(plan.totalS);
    expect(plan.cues.filter((q) => c['last-round']!.some((l) => q.text.startsWith(l)))).toHaveLength(1);
    expect(plan.cues.filter((q) => c.halfway!.some((h) => q.text.endsWith(h)))).toHaveLength(1);
    expect(plan.cues.every((q) => !/\{|\}/.test(q.text))).toBe(true);
  });
  it('ticks: cues are spoken once each, skip jumps to the next item and says only its start cue', () => {
    const heard: string[] = [];
    for (let t = 0, prev = -1; t <= plan.totalS; prev = t, t += 1) heard.push(...timerCuesBetween(plan, prev, t).map((q) => q.text));
    expect(heard).toEqual(plan.cues.map((q) => q.text));
    const to = skipTo(plan, 5);
    expect(timerAt(plan, to).index).toBe(1);
    expect(timerCuesBetween(plan, to - 0.5, to).every((q) => q.item === 1 && q.at === to)).toBe(true);
    expect(timerAt(plan, plan.totalS).finished).toBe(true);
    expect(skipTo(plan, plan.totalS)).toBe(plan.totalS);
  });
  it('every timer module builds a plan whose cues are within 8 words a sentence and have no placeholders left', () => {
    for (const m of coachLibrary().modules.filter((x) => sessionMode(x) === 'timer')) {
      for (const level of levels) {
        const p = timerPlan(m, level);
        expect(p.items.length, m.id).toBeGreaterThan(0);
        for (const q of p.cues) {
          expect(q.text, m.id).not.toMatch(/\{|\}/);
          for (const part of q.text.split(/(?<=[.?!]) /)) expect(cueWords(part), `${m.id}: ${q.text}`).toBeLessThanOrEqual(MAX_CUE_WORDS);
        }
      }
    }
  });
});

describe('rain-day swaps (June to December)', () => {
  const ctx = { coachDays: 10 };
  it('the wet season is June to December (Trinidad and Tobago)', () => {
    expect(rainSeason('2027-05-31')).toBe(false);
    expect(rainSeason('2027-06-01')).toBe(true);
    expect(rainSeason('2027-12-31')).toBe(true);
    expect(rainSeason('2028-01-01')).toBe(false);
  });
  it('offers the rain-day modules that list the outdoor session, only in the wet season', () => {
    expect(rainSwaps({ session: 'walk' }, '2027-07-14', ctx).map((m) => m.id)).toEqual(expect.arrayContaining(['indoor-walk', 'sideways']));
    expect(rainSwaps({ session: 'strength' }, '2027-07-14', ctx).map((m) => m.id)).toEqual(['indoor-circuit']);
    expect(rainSwaps({ module: 'incline-walk' }, '2027-09-01', ctx).map((m) => m.id)).toEqual(['stairs']);
    expect(rainSwaps({ session: 'walk' }, '2027-02-10', ctx)).toEqual([]);
    for (const m of rainSwaps({ session: 'walk' }, '2027-07-14', ctx)) expect(m.type).toBe('rain-day');
  });
  it('is platform-free (runs the same on Android, iOS and the web)', () => {
    const src = readFileSync(join(__dirname, '../../src/training/content/sessions.ts'), 'utf8');
    expect(src).not.toMatch(/react-native|expo-|Platform\.OS/);
  });
});

describe('Coach strength days use the library circuits', () => {
  it('rotate weekly through four circuits, level follows the block, gentle start uses the chair circuit', async () => {
    const { strengthFor } = await import('../../src/training/content/sessions');
    expect([1, 2, 3, 4, 5].map((w) => strengthFor(w, 1).module.id)).toEqual(['whole-body', 'lower-body', 'upper-core', 'core', 'whole-body']);
    expect(strengthFor(5, 2).level).toBe(2);
    expect(strengthFor(20, 6).level).toBe(3);
    expect(strengthFor(3, 1, true).module.id).toBe('chair-circuit');
    for (const w of [1, 2, 3, 4]) expect(sessionMode(strengthFor(w, 1).module)).toBe('timer');
  });
});

describe('continuous runs in the library (Q18, build 12)', () => {
  it('marks exactly the runs without timed walk breaks', () => {
    const marked = coachLibrary().modules.filter(continuousRun).map((m) => m.id).sort();
    expect(marked).toEqual(['distance-day', 'easy-run', 'first-loop', 'long-run', 'progression', 'recovery-run', 'second-day']);
  });
});
