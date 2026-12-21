import { describe, expect, it } from 'vitest';
import { coachLibrary, indoorSwaps, moduleMinutes, timerPlan, sessionMode } from '../../src/training';

// Owner messages 2026-12-21-16 §2 and 21-17 disposition 3: indoor swaps for run days use Codex's indoor run content,
// matched by planned duration and effort; treadmill only with access and never in a thunderstorm.
const ctx = { coachDays: 10 };
const ids = (o: ReturnType<typeof indoorSwaps>) => o.map((x) => `${x.module.id}@${x.level}`);

describe('indoor swaps (21-16, 21-17)', () => {
  it('the indoor run modules are in the Coach library and run on the circuit timer (no distance recorded indoors)', () => {
    const indoor = coachLibrary().modules.filter((m) => m.id.startsWith('indoor-run-'));
    expect(indoor.map((m) => m.id).sort()).toEqual(['indoor-run-mixed-20', 'indoor-run-mixed-30', 'indoor-run-mixed-45', 'indoor-run-spot', 'indoor-run-stairs', 'indoor-run-treadmill']);
    for (const m of indoor) {
      expect(sessionMode(m)).toBe('timer');
      expect(timerPlan(m, 1).cues.length).toBeGreaterThan(0);
    }
  });

  it('never longer than planned: a 30-minute easy run gets 30-minute options first, never the 45-minute one', () => {
    const o = indoorSwaps({ kind: 'run', minutes: 30 }, ctx);
    expect(o.every((x) => x.minutes <= 30)).toBe(true);
    expect(o[0]!.minutes).toBe(30);
    expect(ids(o)).not.toContain('indoor-run-mixed-45@1');
    expect(indoorSwaps({ kind: 'run', minutes: 45 }, ctx)[0]!.module.id).toBe('indoor-run-mixed-45');
  });

  it('never harder: an easy day gets only "full sentences" levels; a harder run may also take the treadmill intervals', () => {
    const easy = indoorSwaps({ kind: 'run', minutes: 30 }, { ...ctx, treadmill: true, level: 3 });
    expect(ids(easy)).not.toContain('indoor-run-treadmill@2');
    const hard = indoorSwaps({ kind: 'run', minutes: 30, hard: true }, { ...ctx, treadmill: true, level: 2 });
    expect(ids(hard)).toContain('indoor-run-treadmill@2');
  });

  it('treadmill only with treadmill or gym access, and never during a thunderstorm or lightning alert', () => {
    expect(ids(indoorSwaps({ kind: 'run', minutes: 30 }, ctx)).some((x) => x.startsWith('indoor-run-treadmill'))).toBe(false);
    expect(ids(indoorSwaps({ kind: 'run', minutes: 30 }, { ...ctx, treadmill: true })).some((x) => x.startsWith('indoor-run-treadmill'))).toBe(true);
    expect(ids(indoorSwaps({ kind: 'run', minutes: 30, hard: true }, { ...ctx, treadmill: true, thunder: true })).some((x) => x.startsWith('indoor-run-treadmill'))).toBe(false);
  });

  it('walk-run days: level 1 only; a session shorter than any indoor run gets the indoor walk; the indoor walk is always last on run days', () => {
    const wr = indoorSwaps({ kind: 'walk_run', minutes: 30 }, { ...ctx, level: 3 });
    expect(wr.filter((x) => x.module.id.startsWith('indoor-run-')).every((x) => x.level === 1)).toBe(true);
    const firstWalk = wr.findIndex((x) => !x.module.id.startsWith('indoor-run-'));
    expect(firstWalk).toBeGreaterThan(0);
    expect(wr.slice(firstWalk).every((x) => !x.module.id.startsWith('indoor-run-'))).toBe(true);
    expect(ids(wr.slice(firstWalk))).toContain('indoor-walk@1');
    expect(indoorSwaps({ kind: 'run', minutes: 15 }, ctx).every((x) => !x.module.id.startsWith('indoor-run-'))).toBe(true);
  });

  it('walk and strength days keep their usual indoor modules', () => {
    expect(ids(indoorSwaps({ kind: 'walk', minutes: 30 }, ctx))).toContain('indoor-walk@1');
    expect(ids(indoorSwaps({ kind: 'strength', minutes: 20 }, ctx))).toContain('indoor-circuit@1');
  });

  it('durations come from the modules themselves', () => {
    for (const o of indoorSwaps({ kind: 'run', minutes: 60 }, { ...ctx, treadmill: true })) expect(o.minutes).toBe(moduleMinutes(o.module, o.level));
  });
});
