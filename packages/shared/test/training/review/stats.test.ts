import { expect, it } from 'vitest';
import { personalStats } from '../../../src/training/review/stats';
import type { Effort } from '../../../src/training/review/estimates';

const today = '2024-01-01';
const race = { date: today, type: 'run', movingS: 1800, elapsedS: 1800, trackedRace: true,
  distanceM: 5000, speedStatus: 'approved' } as const;

it('CX-06 requires comparable evidence in both directions and finds the best eligible race', () => {
  const short = { ...race, distanceM: 3000, elapsedS: 900, movingS: 900 };
  const result = personalStats([short, race], today);
  expect(result.predictions[1]?.estimate?.seconds).toBeCloseTo(1800 * 2 ** 1.06);
  expect(result.predictions[2]?.estimate).toBeNull();
  expect(personalStats([{ ...race, distanceM: 21100, elapsedS: 7500, movingS: 7500 }], today)
    .predictions[0]?.estimate).toBeNull();
  expect(personalStats([race], today, undefined, 1.5).predictions[1]?.estimate).toBeNull();
});
it('CX-06 gives no estimate for missing, paused, easy training, stale or uncleared evidence', () => {
  const changes: Partial<Effort>[] = [{ elapsedS: undefined }, { elapsedS: 1810 }, { trackedRace: false },
    { trackedRace: undefined }, { date: '2023-10-01' }, { speedStatus: 'review' }, { type: 'walk' }];
  for (const runs of [[], changes.map(change => ({ ...race, ...change }))]) {
    expect(personalStats(runs, today).predictions.every(p => !p.estimate)).toBe(true);
  }
});
it('CX-07 withholds sparse bands, excludes walks and keeps ties together', () => {
  expect(personalStats([race], today).paceBands).toEqual([]);
  expect(personalStats([race, race, { ...race, type: 'walk' }], today).paceBands).toEqual([]);
  expect(personalStats([race, race, { ...race, movingS: 2100 }], today).paceBands.map(b => b.runs)).toEqual([2, 0, 1]);
});
it('CX-08 counts through this local week, including across New Year and a missed completed week', () => {
  const last = { ...race, date: '2023-12-31' };
  expect(personalStats([last], '2024-01-01T03:59:59Z').streak.throughCurrentWeek).toBe(1);
  for (const date of ['2024-01-01', '2024-01-07']) {
    expect(personalStats([last], date).streak.throughCurrentWeek).toBe(1);
    expect(personalStats([last, { ...race, date }], date).streak.throughCurrentWeek).toBe(2);
  }
  expect(personalStats([last, { ...race, date: '2024-01-08' }], '2024-01-08').streak.throughCurrentWeek).toBe(1);
});
it('CX-08 holds through TT Sunday and breaks only at the next Monday after an empty week',()=>{
  const last={...race,date:'2023-12-31'};
  for (const now of ['2024-01-01T04:00:00Z','2024-01-07T04:00:00Z','2024-01-08T03:59:59Z']) {
    expect(personalStats([last,last],now).streak).toEqual({throughCurrentWeek:1,activeThisWeek:false,longest:1});
  }
  expect(personalStats([last],'2024-01-08T04:00:00Z').streak.throughCurrentWeek).toBe(0);
  expect(personalStats([],today).streak.throughCurrentWeek).toBe(0);
});
it('CX-08 counts a leap-day walk once and ignores rejected or future outings',()=>{
  const walk={...race,date:'2024-02-29',type:'walk' as const};
  const next={...race,date:'2024-03-04T04:00:00Z'};
  expect(personalStats([walk,walk,next],'2024-03-04T03:59:59Z').streak.throughCurrentWeek).toBe(1);
  expect(personalStats([walk,next,next],next.date).streak.throughCurrentWeek).toBe(2);
  expect(personalStats([walk,{...next,speedStatus:'rejected'}],next.date).streak.activeThisWeek).toBe(false);
});
