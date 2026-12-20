import { expect, it } from 'vitest';
import { first5K, intervals, nextCue, tempo, type Workout } from '../../src/training/workouts';

const run: Workout = { steps: [{ type: 'run', durationS: 90 }] };
it('fires thresholds once, even across uneven ticks', () => {
  let workout = run;
  const events = [0, 46, 46, 62, 90, 101].map(t => {
    const tick = nextCue(workout, t, 0);
    workout = tick.workout;
    return tick.cues.map(c => c.event);
  });
  expect(events).toEqual([['start'], ['halfway'], [], ['last30'], ['complete'], []]);
  expect(run.state).toBeUndefined();
});
it('measures only the metres after the warm-up and carries surplus into recovery', () => {
  const a = nextCue(intervals, 300, 500);
  const b = nextCue(a.workout, 400, 700);
  expect(b.cues.map(c => c.event)).toEqual(['halfway']);
  const c = nextCue(b.workout, 560, 1020);
  expect(c.workout.state.start.seconds).toBe(500);
  expect(c.cues.map(x => x.event)).toEqual(['start', 'halfway', 'last30']);
});
it('handles slow distance steps and rejects impossible samples or definitions', () => {
  const distance: Workout = { steps: [{ type: 'walk', distanceM: 100 }] };
  expect(nextCue(distance, 5000, 50).cues.at(-1)?.event).toBe('halfway');
  expect(() => nextCue(distance, 1, 100)).toThrow();
  expect(() => nextCue({ steps: [] }, 0, 0)).toThrow();
  expect(() => nextCue(nextCue(tempo, 100, 10).workout, 99, 10)).toThrow();
});
it('provides nine weeks of three sessions, each playable to completion', () => {
  expect(first5K).toHaveLength(9);
  for (const week of first5K) {
    expect(week).toHaveLength(3);
    for (const workout of week) {
      expect(workout.steps[0]?.type).toBe('warm-up');
      expect(workout.steps.at(-1)?.type).toBe('cool-down');
      expect(nextCue(workout, 10000, 10000).cues.at(-1)?.event).toBe('complete');
    }
  }
  expect(first5K.at(-1)![2]!.steps[1]).toEqual({ type: 'run', distanceM: 5000 });
});
it('advances across several step boundaries in one sample without replaying expired reminders', () => {
  const tick = nextCue(tempo, 1250, 3000);
  expect(tick.cues.map(c => c.event)).toEqual(['start', 'start', 'start']);
  expect(tick.workout.state.index).toBe(2);
  expect(nextCue(tick.workout, 1250, 3000).cues).toEqual([]);
});
