import { describe, expect, it } from 'vitest';
import { challengeFor, challengeProgress, lookBack, yearReview, type Outing } from '../../src/training';
import { localDateKey } from '../../src/events';

// Scenario S06 (message 2026-12-21-15): 23:59 and 00:01 Trinidad and Tobago time, on the hardest night: New Year.
const before = '2028-01-01T03:59:00Z'; // 31 Dec 2027, 23:59 TT
const after = '2028-01-01T04:01:00Z'; // 1 Jan 2028, 00:01 TT
const o = (id: string, startedAt: string, kind: Outing['kind'] = 'walk'): Outing => ({ id, startedAt, kind, minutes: 10, km: 1 });

describe('S06: midnight in Trinidad and Tobago', () => {
  it('the two sides are two local days', () => {
    expect([before, after].map((t) => localDateKey(t, 'America/Port_of_Spain'))).toEqual(['2027-12-31', '2028-01-01']);
  });
  it('monthly challenge: each outing counts in its own local month, once', () => {
    const list = [o('a', before), o('b', after), o('a', before)];
    for (const month of ['2027-12', '2028-01']) expect(challengeProgress({ target: { measure: 'outings', amount: 5 } } as ReturnType<typeof challengeFor>, list, month).value).toBe(1);
  });
  it('yearly review: the outing before midnight belongs to the old year', () => {
    const list = [o('a', before), o('b', after, 'run')];
    expect(yearReview(list, 2027)).toMatchObject({ activeDays: 1 });
    expect(yearReview(list, 2028)).toMatchObject({ activeDays: 1 });
  });
  it('several outings in one local day are one active day; run and walk stay apart', () => {
    const r = lookBack([o('a', '2027-12-31T04:01:00Z'), o('b', '2027-12-31T16:00:00Z', 'run'), o('c', before), o('d', after)], '2027-12-31', '2028-01-01');
    expect(r).toMatchObject({ sessions: 4, activeDays: 2, longestRun: { km: 1 } });
  });
});
