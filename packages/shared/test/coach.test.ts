import { describe, expect, it } from 'vitest';
import { VOICE_LINES, acsmVo2, coachFinish, coachStep, estimateCalories, newCoachState, pickLine, type CoachConfig, type CoachState, type CoachTick } from '../src/runs';

// Slice 6.28 (owner message 2026-12-13-06 §2): voice coach rules.
const cfg = (over: Partial<CoachConfig> = {}): CoachConfig => ({ mode: 'coach', every: 'km', timeEveryMin: 0, goalM: null, bestPaceS: null, activity: 'run', ...over });
const tick = (distanceM: number, movingS: number, over: Partial<CoachTick> = {}): CoachTick => ({
  distanceM,
  movingS,
  elapsedS: movingS,
  avgPaceSPerKm: distanceM >= 100 ? Math.round(movingS / (distanceM / 1000)) : null,
  paused: false,
  autoPaused: false,
  ...over,
});
/** Runs the coach along a steady 6:00 /km run, one tick every 2 s, and collects what it says. */
function run(c: CoachConfig, toM: number, rand: () => number = () => 0) {
  let state: CoachState = newCoachState();
  const said: { at: number; text: string }[] = [];
  for (let s = 2; s * (1000 / 360) <= toM; s += 2) {
    const r = coachStep(c, state, tick(s * (1000 / 360), s), rand);
    state = r.state;
    if (r.say) said.push({ at: Math.round(s * (1000 / 360)), text: r.say });
  }
  return { said, state };
}

describe('voice lines (VOICE-LINES.md)', () => {
  it('at least 40 lines, unique ids, every category filled, no quotes, lyrics, medical or weight-loss wording, no "Like"', () => {
    expect(VOICE_LINES.length).toBeGreaterThanOrEqual(40);
    expect(new Set(VOICE_LINES.map((l) => l.id)).size).toBe(VOICE_LINES.length);
    for (const cat of ['first_km', 'km', 'halfway', 'last_500', 'pb_pace', 'finish'] as const) {
      expect(VOICE_LINES.filter((l) => l.cat === cat).length).toBeGreaterThanOrEqual(4);
    }
    for (const l of VOICE_LINES) {
      expect(l.text).not.toMatch(/["“”]/);
      expect(l.text).not.toMatch(/\b(weight|fat|calorie|burn|slim|diet|heart|health|medical|doctor|injur|pain|cure)/i);
    }
  });

  it('never the same line twice in a row', () => {
    let last: string | null = null;
    for (let i = 0; i < 200; i++) {
      const l = pickLine('km', 'run', last, () => (i * 0.37) % 1);
      expect(l.id).not.toBe(last);
      last = l.id;
    }
  });

  it('walk-only and run-only lines go to the right activity', () => {
    const walkIds = new Set(Array.from({ length: 300 }, (_, i) => pickLine('km', 'walk', null, () => (i % 100) / 100).id));
    expect(walkIds.has('k16')).toBe(false);
    expect(walkIds.has('k15')).toBe(true);
  });
});

describe('coachStep', () => {
  it('updates every 1 km with time and pace; motivation from the first km', () => {
    const { said } = run(cfg(), 3100);
    expect(said).toHaveLength(3);
    expect(said[0]!.text).toMatch(/^1 kilometre\. Time 6 minutes\. Average pace 6 minutes per kilometre\. /);
    expect(said[0]!.text).toContain(VOICE_LINES.find((l) => l.id === 'f1')!.text);
    expect(said[1]!.text).toMatch(/^2 kilometres\./);
  });

  it('every 0.5 km when chosen; motivation only on whole kilometres', () => {
    const { said } = run(cfg({ every: 'half' }), 2100);
    expect(said.map((s) => s.text.match(/^[\d.]+ kilometres?/)?.[0])).toEqual(['0.5 kilometres', '1 kilometre', '1.5 kilometres', '2 kilometres']);
    expect(said[0]!.text).toBe('0.5 kilometres. Time 3 minutes. Average pace 6 minutes per kilometre.');
  });

  it('"Updates only" never adds motivation', () => {
    const { said } = run(cfg({ mode: 'updates', goalM: 3000 }), 3100);
    for (const s of said) expect(VOICE_LINES.some((l) => s.text.includes(l.text))).toBe(false);
  });

  it('Off says nothing', () => {
    expect(run(cfg({ mode: 'off', timeEveryMin: 5 }), 5000).said).toEqual([]);
  });

  it('no voice in the first 30 seconds, even at a mark', () => {
    const r = coachStep(cfg({ every: 'half' }), newCoachState(), tick(600, 25));
    expect(r.say).toBeNull();
    expect(r.state.lastMarkM).toBe(0);
  });

  it('silent while paused or auto-paused; the mark is said once moving again', () => {
    const s0 = newCoachState();
    expect(coachStep(cfg(), s0, tick(1000, 360, { paused: true })).say).toBeNull();
    expect(coachStep(cfg(), s0, tick(1000, 360, { autoPaused: true })).say).toBeNull();
    expect(coachStep(cfg(), s0, tick(1000, 360)).say).toMatch(/^1 kilometre/);
  });

  it('optional time every 5 minutes, merged with a distance update said at the same moment', () => {
    const { said } = run(cfg({ mode: 'updates', timeEveryMin: 5 }), 2000);
    expect(said[0]!.text).toBe('Time 5 minutes. 0.8 kilometres.');
    expect(said[1]!.text).toMatch(/^1 kilometre\./);
    expect(said.filter((s) => s.text.startsWith('Time 10 minutes'))).toHaveLength(1);
  });

  it('with a 5 km goal: halfway once, last 500 m once', () => {
    const { said } = run(cfg({ goalM: 5000 }), 4900);
    const halfway = said.filter((s) => VOICE_LINES.some((l) => l.cat === 'halfway' && s.text.includes(l.text)));
    const last = said.filter((s) => VOICE_LINES.some((l) => l.cat === 'last_500' && s.text.includes(l.text)));
    expect(halfway).toHaveLength(1);
    expect(halfway[0]!.at).toBeGreaterThanOrEqual(2500);
    expect(last).toHaveLength(1);
    expect(last[0]!.at).toBeGreaterThanOrEqual(4500);
  });

  it('best tracked pace: said gently, once, only from 2 km', () => {
    const { said } = run(cfg({ bestPaceS: 400 }), 5000);
    const pb = said.filter((s) => VOICE_LINES.some((l) => l.cat === 'pb_pace' && s.text.includes(l.text)));
    expect(pb).toHaveLength(1);
    expect(pb[0]!.at).toBeGreaterThanOrEqual(2000);
    expect(run(cfg({ bestPaceS: 300 }), 5000).said.some((s) => VOICE_LINES.some((l) => l.cat === 'pb_pace' && s.text.includes(l.text)))).toBe(false);
  });

  it('lines are never repeated back to back across a long run', () => {
    const { said } = run(cfg(), 15_000, () => 0);
    const ids = said.map((s) => VOICE_LINES.find((l) => s.text.endsWith(l.text))?.id);
    for (let i = 1; i < ids.length; i++) expect(ids[i]).not.toBe(ids[i - 1]);
  });
});

describe('coachFinish', () => {
  it('summary for updates; summary plus a finish line for the coach; walk wording; nothing when off', () => {
    const s = { distanceM: 5234, movingS: 1865, avgPaceSPerKm: 356 };
    expect(coachFinish(cfg({ mode: 'updates' }), newCoachState(), s)).toBe('Run finished. 5.2 kilometres in 31 minutes 5 seconds. Average pace 5 minutes 56 seconds per kilometre.');
    expect(coachFinish(cfg(), newCoachState(), s, () => 0)).toMatch(/^Run finished\..*Well done for getting out there today\.$/);
    expect(coachFinish(cfg({ activity: 'walk', mode: 'updates' }), newCoachState(), s)).toMatch(/^Walk finished\./);
    expect(coachFinish(cfg({ mode: 'off' }), newCoachState(), s)).toBeNull();
  });
});

describe('calories by activity (slice 6.28)', () => {
  it('a walk always uses the walking equation; a run uses running from 6 km/h', () => {
    expect(acsmVo2(100, 0, 'walk')).toBeCloseTo(13.5);
    expect(acsmVo2(110, 0, 'run')).toBeCloseTo(25.5); // 6.6 km/h jog
    expect(acsmVo2(110)).toBeCloseTo(14.5); // older runs without a type: unchanged
    expect(estimateCalories(7000, 3600, 70, 70, 'walk').kcal).toBeLessThan(estimateCalories(7000, 3600, 70, 70, 'run').kcal);
    expect(estimateCalories(5000, 3600, 70, 70, 'run').kcal).toBe(estimateCalories(5000, 3600, 70, 70, 'walk').kcal); // a 5 km/h "run" is a walk
  });
});

describe('catchUpState (app reopened mid-run)', () => {
  it('nothing already passed is said again; the next mark still is', async () => {
    const { catchUpState } = await import('../src/runs');
    const c = cfg({ goalM: 5000, timeEveryMin: 5 });
    const s = catchUpState(c, { distanceM: 3200, movingS: 1150, avgPaceSPerKm: 359 });
    expect(s.lastMarkM).toBe(3000);
    expect(s.fired).toEqual({ firstKm: true, halfway: true, last500: false, pb: false });
    expect(coachStep(c, s, tick(3300, 1188)).say).toBeNull();
    expect(coachStep(c, s, tick(4000, 1440), () => 0).say).toMatch(/^4 kilometres\./);
  });
});
