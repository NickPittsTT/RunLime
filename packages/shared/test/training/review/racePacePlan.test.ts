import { expect, it } from 'vitest';
import { racePacePlan } from '../../../src/training/review/racePacePlan';

const point = (m: number, elevation?: number) => ({ lat: m * 180 / (6371008.8 * Math.PI), lng: 0, elevation });
const points = [point(0, 0), point(1000, 50), point(2000, 50), point(3000, 0)];
const run = { date: '2024-02-29', type: 'run', distanceM: 3000, movingS: 900, elapsedS: 900,
  speedStatus: 'counted', trackedRace: true } as const;
const best = { run, today: '2024-03-01' };
it('CX-05 fixes target time before heat, including on net climbs and descents', () => {
  for (const end of [150, 0, -150]) {
    const course = [points[0]!, point(3000, end)];
    expect(racePacePlan({ points: course, targetS: 900 }).totalS).toBe(900);
    expect(racePacePlan({ points: course, best }).totalS).toBeCloseTo(900);
  }
  const plan = racePacePlan({ points, targetS: 900, heat: 10 });
  expect(plan.mode).toBe('fixed-before-heat');
  expect(plan.totalS).toBe(990);
  expect(plan.splits.reduce((sum, s) => sum + s.seconds, 0)).toBe(990);
  expect(plan.splits[0]!.seconds).toBeGreaterThan(plan.splits[1]!.seconds);
  expect(plan.splits[1]!.seconds).toBeGreaterThan(plan.splits[2]!.seconds);
  const even = racePacePlan({ points: [point(0), ...points.slice(1)], best });
  expect(even.evenSplits).toBe(true);
  for (const s of even.splits) expect(s.seconds).toBeCloseTo(300);
});
it('CX-06 declines distant projections, pauses and unverified race context', () => {
  expect(() => racePacePlan({ points: [point(0), point(21100)], best })).toThrow();
  for (const change of [{ elapsedS: 901 }, { trackedRace: false }]) {
    expect(() => racePacePlan({ points, best: { ...best, run: { ...run, ...change } } })).toThrow();
  }
});
it('CX-05 reconciles rounded splits with the displayed finish and retains source evidence',()=>{
  const course=[...points,point(3473,15)];
  for (const source of [{best},{targetS:1241}]) {
    const plan=racePacePlan({points:course,...source,heat:7.5});
    expect(plan.heatPct).toBe(7.5);
    expect(plan.totalS).toBeGreaterThan(plan.baseS);
    expect(plan.displaySplits.reduce((n,s)=>n+s.seconds,0)).toBe(Math.round(plan.totalS));
    expect(plan.displaySplits.at(-1)?.atS).toBe(Math.round(plan.totalS));
    expect(plan.reference?.date).toBe('best' in source ? run.date : undefined);
  }
});
