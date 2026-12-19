import { expect, it } from 'vitest';
import { first5K, nextCue, shorterOuting } from '../../../src/training/review/workouts';
import type { Workout } from '../../../src/training/workouts';

const mixed: Workout = { steps: [
  { type: 'run', durationS: 90 }, { type: 'walk', distanceM: 100 }, { type: 'recover', durationS: 60 },
] };
it('CX-03 drops expired starts and reminders across time and distance', () => {
  const a = nextCue(mixed, 0, 0);
  const b = nextCue(a.workout, 180, 360);
  expect(b.workout.state.start.seconds).toBeCloseTo(140);
  expect(b.cues).toMatchObject([{ event: 'start', index: 2 }]);
  expect(nextCue(b.workout, 180, 360).cues).toEqual([]);
  const c = nextCue(b.workout, 201, 401);
  expect(c.cues).toMatchObject([{ event: 'complete' }]);
  expect(nextCue(c.workout, 210, 410).cues).toEqual([]);
  expect(nextCue(mixed, 300, 600).cues).toMatchObject([{ event: 'complete' }]);
});
it('CX-03 prioritises countdown when a single tick crosses two reminders', () => {
  const a = nextCue(mixed, 0, 0);
  const b = nextCue(a.workout, 70, 140);
  expect(b.cues).toMatchObject([{ event: 'last30' }]);
  expect(nextCue(b.workout, 80, 160).cues).toEqual([]);
  expect(nextCue(b.workout, 90, 180).cues).toMatchObject([{ index: 1, event: 'start' }]);
});
it('CX-04 checks every week and bounds every outing including the last', () => {
  let previous = [0, 0];
  expect(first5K).toHaveLength(9);
  for (const week of first5K) {
    expect(week).toHaveLength(3);
    let run = 0;
    let total = 0;
    for (const workout of week) {
      let seconds = 0;
      for (const step of workout.steps) {
        if (!('durationS' in step)) throw new Error('Unbounded step');
        seconds += step.durationS;
        if (step.type === 'run') run += step.durationS;
      }
      expect(seconds).toBeLessThanOrEqual(2030);
      expect(nextCue(workout, seconds, 0).cues).toMatchObject([{ event: 'complete' }]);
      total += seconds;
    }
    if (previous[0]) {
      expect(run).toBeLessThanOrEqual(previous[0] * 1.1);
      expect(total).toBeLessThanOrEqual(previous[1]! * 1.1);
    }
    previous = [run, total];
  }
});
it('CX-04 shortens each of the 27 outings without changing repeats or the two walks at either end',()=>{
  first5K.forEach((week,w)=>week.forEach((original,i)=>{
    const short=shorterOuting(w,i)!;
    expect(short.steps).toHaveLength(original.steps.length-2);
    expect(short.steps.at(-1)).toEqual({type:'cool-down',durationS:300});
    expect(short.steps[0]).toEqual({type:'warm-up',durationS:300});
    expect(short.steps.at(-2)?.type).toBe('run');
    expect(shorterOuting(w,i)).toEqual(short);
  }));
});
