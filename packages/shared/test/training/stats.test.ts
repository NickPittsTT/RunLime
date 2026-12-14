import { expect, it } from 'vitest';
import { personalStats } from '../../src/training/stats';

const today = '2024-03-01';
const run = { type: 'run', distanceM: 5000, movingS: 1500, date: today, speedStatus: 'counted' } as const;
it('gives zero totals and no invented predictions with no activity', () => {
  const stats = personalStats([], today);
  expect(stats.weekly[0]).toMatchObject({ runs: 0, change: null });
  expect(stats.zones).toEqual([]);
  expect(stats.predictions.every(p => !p.estimate)).toBe(true);
  expect(stats.streak.current).toBe(0);
});
it('uses local leap day, a Monday boundary, empty periods and absolute changes', () => {
  const stats = personalStats([
    { ...run, date: '2024-03-01T03:59:59Z' }, { ...run, date: '2023-12-31' },
    { ...run, date: '2024-03-04T04:00:00Z', type: 'walk', movingS: 9000 },
  ], '2024-03-05');
  expect(stats.monthly[1]).toMatchObject({ start: '2024-01-01', distanceM: 0, change: { distanceM: -5000 } });
  expect(stats.monthly[2]).toMatchObject({ start: '2024-02-01', runs: 1 });
  expect(stats.weekly.at(-1)).toMatchObject({ start: '2024-03-04', walks: 1, change: { movingS: 7500 } });
  expect(stats.streak).toEqual({ current: 2, longest: 2 });
  expect(stats.years['2024']).toEqual({ runs: 1, walks: 1, distanceM: 10000, movingS: 10500, longestM: 5000 });
  expect(stats.zones[0]?.runs).toBe(2);
});
it('resets the streak in a blank week and groups tied paces together', () => {
  const stats = personalStats([run, run, { ...run, movingS: 2000 }], '2024-03-11');
  expect(stats.streak).toEqual({ current: 0, longest: 1 });
  expect(stats.zones.map(z => z.runs)).toEqual([2, 0, 1]);
});
it('uses Riegel at the inclusive age limit and excludes short, stale or uncleared efforts', () => {
  expect(personalStats([run], '2024-05-30').predictions[1]?.estimate?.seconds).toBeCloseTo(1500 * 2 ** 1.06);
  const stats = personalStats([run, { ...run, date: '2024-05-31', distanceM: 2999 },
    { ...run, date: '2024-05-31', speedStatus: 'review' }, { ...run, date: '2024-05-31', type: 'walk' },
    { ...run, date: '2024-05-31', distanceM: 42200, movingS: 18000 }], '2024-05-31');
  expect(stats.predictions.every(p => !p.estimate)).toBe(true);
});
it('excludes future and impossible runs, retaining slow runs and the speed boundary', () => {
  const stats = personalStats([774, 775, 10000].map(movingS => ({ ...run, movingS })), today);
  expect(stats.weekly[0]?.runs).toBe(2);
  expect(personalStats([run], '2024-02-29').zones).toEqual([]);
  expect(() => personalStats([{ ...run, distanceM: 0 }], today)).toThrow();
});
