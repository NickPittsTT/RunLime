import { expect, it } from 'vitest';
import { racePacePlan } from '../../src/training/racePacePlan';

const point = (m: number, elevation?: number) => ({ lat: m * 180 / (6371008.8 * Math.PI), lng: 0, elevation });
const points = [point(0, 0), point(1000, 50), point(2500, 0)];
it('allocates a slower climb and a fractional final split, preserving total time', () => {
  const { splits, totalS } = racePacePlan({ points, targetS: 900 });
  expect(splits).toHaveLength(3);
  expect(splits[0]!.seconds).toBeGreaterThan(splits[1]!.seconds);
  expect(splits[2]!.distanceM).toBeCloseTo(500);
  expect(splits.at(-1)!.atS).toBe(totalS);
  expect(totalS).toBe(900);
});
it('uses the heat guide and falls back across the whole course for one missing elevation', () => {
  const plan = racePacePlan({ points: [point(0), ...points], targetS: 900, heat: { tempC: 28, dewPointC: 23 } });
  expect(plan.evenSplits).toBe(true);
  expect(plan.totalS).toBe(963);
  for (const s of plan.splits) expect(s.paceSPerKm).toBeCloseTo(963 / 2.5);
});
it('uses a recent tracked best across leap day in Trinidad', () => {
  const run = { type: 'run', date: '2024-02-29', movingS: 1800, distanceM: 5000, speedStatus: 'approved' } as const;
  const best = { run, today: '2024-03-01T03:00:00Z' };
  expect(racePacePlan({ points, best, limits: { maxAgeDays: 0 } }).totalS).toBeCloseTo(1800 * 0.5 ** 1.06);
  expect(() => racePacePlan({ points, best: { ...best, today: '2024-06-01' } })).toThrow();
});
it('rejects empty, stationary and impossibly fast courses but allows slow targets', () => {
  for (const course of [[], [point(0), point(0)], points]) expect(() => racePacePlan({ points: course, targetS: 10 })).toThrow();
  expect(racePacePlan({ points, targetS: 6000, heat: 5 }).totalS).toBe(6300);
});
it('does not add a rounding sliver on a whole-kilometre course', () => {
  const plan = racePacePlan({ points: [point(0), point(3000)], targetS: 465 });
  expect(plan.splits).toHaveLength(3);
  expect(plan.splits.at(-1)?.seconds).toBeCloseTo(155);
});
