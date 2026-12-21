import { describe, expect, it } from 'vitest';
import {
  activityDropped, carryState, challengeFor, challengeProgress, challengeText, coachLibrary, coachRules, dateOf, day, eventDistanceFor, levelToday, levelUpGoal, lookBack,
  milestonesCrossed, pastWeeks, planWeek, progress, racesNear, readyDistance, reviewPrompts, reviewYear, sessionKcal, startState, themedAfter, weeklyMinutes, weightTrend, yearReview,
  type CoachSetup, type Outing,
} from '../../src/training';

// Message 2026-12-21-11 §7 (after 6 months) and §9 (long-term extras).
let n = 0;
const out = (date: string, kind: Outing['kind'], minutes: number, km = 0): Outing => ({ id: `o${n++}`, startedAt: `${date}T12:00:00Z`, kind, minutes, km });
const plus = (iso: string, d: number) => dateOf(day.parse(iso) + d);
const setup = (over: Partial<CoachSetup> = {}): CoachSetup => ({ goal: 'walk_more', days: 3, sessionMinutes: 45, level: 'walk_30', readiness: {}, acceptedRisk: false, ...over });

describe('"Your 6 months"', () => {
  it('compares the first and the last 4 weeks, and gives longest walk and run, km and sessions', () => {
    const from = '2027-01-04';
    const list = [
      ...Array.from({ length: 4 }, (_, i) => out(plus(from, i * 7), 'walk', 40, 3)),
      ...Array.from({ length: 4 }, (_, i) => out(plus('2027-07-04', -i * 7), 'run', 60, 8.04)),
      out('2027-03-01', 'strength', 20),
      out('2027-08-01', 'run', 300, 40), // after the period
    ];
    const r = lookBack([...list, list[0]!], from, '2027-07-04');
    expect(r).toMatchObject({ minutesBefore: 40, minutesNow: 60, sessions: 9, activeDays: 9, km: 44.2, longestWalk: { minutes: 40, km: 3 }, longestRun: { minutes: 60, km: 8 } });
  });
  it('an empty period gives zeros and no longest outing; a short period does not overlap itself', () => {
    expect(lookBack([], '2027-01-04', '2027-07-04')).toMatchObject({ minutesBefore: 0, minutesNow: 0, sessions: 0, km: 0 });
    expect(lookBack([out('2027-01-04', 'walk', 30)], '2027-01-04', '2027-01-17')).toMatchObject({ minutesBefore: 30, minutesNow: 0 });
  });
  it('weight trend only with two entries or more, in date order', () => {
    expect(weightTrend({ '2027-01-04': 90 })).toBeUndefined();
    expect(weightTrend({ '2027-06-01': 86, '2027-01-04': 90, '2027-03-01': 88 })).toEqual({ first: { date: '2027-01-04', kg: 90 }, last: { date: '2027-06-01', kg: 86 } });
  });
});

describe('"What\'s next?"', () => {
  it('ready distance comes from recent measured runs only: not walks, not old runs, never the marathon (CX-34)', () => {
    const t = '2027-07-05';
    expect(readyDistance([out('2027-07-01', 'walk', 60, 9)], t)).toBeUndefined();
    expect(readyDistance([out('2027-01-01', 'run', 60, 9)], t)).toBeUndefined();
    expect(readyDistance([out('2027-07-01', 'run', 30, 3.4)], t)).toBeUndefined();
    expect(readyDistance([out('2027-07-01', 'run', 30, 3.5)], t)).toBe('5k');
    expect(readyDistance([out('2027-07-01', 'run', 60, 9)], t)).toBe('10k');
    expect(readyDistance([out('2027-07-01', 'run', 240, 40)], t)).toBe('half');
    expect(Object.keys(coachRules.journey.readyKm)).not.toContain('marathon');
  });
  it('next 3 races near you: right distance, published, future; the closest of the soonest, by date', () => {
    const race = (id: string, date: string, km: number, lat: number, status = 'published') => ({ id, name: id, starts_at: `${date}T10:00:00Z`, status, start_lat: lat, start_lng: -61.4, distances: [{ distance_km: km }] });
    const near = racesNear([
      race('past', '2027-07-01', 5, 10.6), race('ten', '2027-07-20', 10, 10.6), race('off', '2027-07-20', 5, 10.6, 'cancelled'),
      race('far', '2027-07-11', 5, 11.2), race('b', '2027-08-01', 5, 10.6), race('a', '2027-07-18', 5, 10.7), race('c', '2027-08-08', 5, 10.65),
    ], '5k', eventDistanceFor, { lat: 10.6, lng: -61.4 }, '2027-07-05');
    expect(near.map((x) => x.id)).toEqual(['a', 'b', 'c']);
    expect(near[1]!.km).toBe(0);
  });
  it('level up follows the ladder; someone still walking meets easy running first', () => {
    expect(levelUpGoal('walk_more', 0)).toBe('start_running');
    expect(levelUpGoal('start_running', 10)).toBe('run_further');
    expect(levelUpGoal('lose_weight', 0)).toBe('start_running');
    expect(levelUpGoal('lose_weight', 5)).toBe('run_further');
    expect(levelUpGoal('run_further', 10)).toBe('train_for_event');
  });
  it('every focus programme is reachable from a goal, and each goal has only its own', () => {
    const all = new Set((Object.keys(coachRules.goals) as (keyof typeof coachRules.goals)[]).flatMap((g) => themedAfter(g).map((p) => p.id)));
    expect(all.size).toBe(coachLibrary().programmes.length);
    expect(themedAfter('start_running').map((p) => p.id)).toEqual(['back-after-break']);
  });
  it('today\'s level: walking, walk-run stages, continuous running', () => {
    expect(levelToday({ stage: 0, length: 20 })).toBe('cant_walk_30');
    expect(levelToday({ stage: 0, length: 40 })).toBe('walk_30');
    expect(levelToday({ stage: 4, length: 30 })).toBe('run_1');
    expect(levelToday({ stage: 7, length: 30 })).toBe('run_10');
    expect(levelToday({ stage: 10, length: 30 })).toBe('run_30');
  });
  it('carries stage and minutes on, at most 10 % above the last week, even with more days', () => {
    const prev = { setup: setup({ goal: 'start_running', level: 'run_1' }), state: { ...startState(setup({ goal: 'start_running', level: 'run_1' })), stage: 6, length: 40, long: 40 } };
    const twist = carryState(setup({ goal: 'start_running', level: levelToday(prev.state) }), prev);
    expect(twist).toMatchObject({ week: 1, stage: 6, length: 40, status: 'active' });
    const more = setup({ goal: 'run_further', days: 6, level: 'run_1' });
    const next = carryState(more, prev);
    expect(weeklyMinutes(more, next)).toBeLessThanOrEqual(Math.max(weeklyMinutes(more, startState(more)), 120 * 1.1));
    expect(carryState(setup({ goal: 'walk_more' }), prev).stage).toBe(0); // the new goal's own limit
    expect(carryState(setup({ goal: 'maintenance' }), prev)).toMatchObject({ stage: 6, length: 40 });
    expect(carryState(setup({ goal: 'train_for_event' }), prev).status).toBe('linked');
  });
});

describe('Keep it going (maintenance)', () => {
  it('varies the mix week by week and keeps lighter weeks plain', () => {
    const s = setup({ goal: 'maintenance', level: 'walk_30', days: 4, sessionMinutes: 60 });
    const st = { ...startState(s), length: 40, long: 40 };
    const week = (w: number) => planWeek(s, { ...st, week: w }).sessions;
    const power = (w: number) => week(w).some((x) => x.variant === 'power-intervals');
    const longestOf = (w: number) => Math.max(...week(w).map((x) => x.minutes));
    expect([1, 2, 3, 4, 5, 6].map(power)).toEqual([false, true, false, false, false, true]);
    expect([1, 3, 4].map(longestOf)).toEqual([40, 44, 32]);
  });
  it('nudges after 3 weeks well below usual, or 3 falls in a row; not for one quiet week or a small base', () => {
    expect(activityDropped([100, 100, 100, 100, 60, 0, 0])).toBe(true);
    expect(activityDropped([100, 100, 100, 100, 95, 90, 85])).toBe(true);
    expect(activityDropped([100, 100, 100, 100, 100, 0, 100])).toBe(false);
    expect(activityDropped([100, 100, 100, 100, 90, 95, 85])).toBe(false);
    expect(activityDropped([10, 10, 10, 10, 0, 0, 0])).toBe(false);
    expect(activityDropped([0, 0, 0])).toBe(false);
  });
  it('whole TT weeks only: this week is left out, weeks before Coach too', () => {
    const list = [out('2027-01-04', 'walk', 30), out('2027-01-11', 'walk', 40), out('2027-01-18', 'walk', 999)];
    expect(pastWeeks(list, '2027-01-04', '2027-01-20')).toEqual([30, 40]);
    expect(pastWeeks(list, '2027-01-18', '2027-01-20')).toEqual([]);
  });
});

describe('Your year with RunLime', () => {
  it('shows from 1 December to 15 January only', () => {
    expect(['2027-11-30', '2027-12-01', '2027-12-31', '2028-01-15', '2028-01-16'].map((d) => reviewYear(d))).toEqual([undefined, 2027, 2027, 2027, undefined]);
  });
  it('uses Trinidad and Tobago dates at the year end, and holds no weight, calorie, pace or place field', () => {
    const late = { ...out('2027-12-31', 'run', 30, 4), startedAt: '2028-01-01T03:30:00Z' }; // 23:30 TT on 31 December
    const early = { ...out('2028-01-01', 'run', 50, 6), startedAt: '2028-01-01T04:30:00Z' };
    const y = yearReview([late, early, out('2027-05-02', 'strength', 20)], 2027);
    expect(y).toEqual({ year: 2027, outings: 2, activeDays: 2, minutes: 50, km: 4, longestMinutes: 30, longestKm: 4, busiestMonth: 'December', walks: 0, runs: 1, strength: 1 });
    expect(JSON.stringify(y)).not.toMatch(/kg|kcal|weight|pace|lat/i);
    expect(yearReview([], 2027).busiestMonth).toBeUndefined();
  });
});

describe('monthly challenges', () => {
  it('every month of the two-year cycle has one, it repeats, and none needs step counts', () => {
    const ids = Array.from({ length: 24 }, (_, i) => challengeFor(`${2027 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`).id);
    expect(new Set(ids).size).toBe(24);
    expect(challengeFor('2029-01').id).toBe(ids[0]);
    expect(challengeFor('2026-12')).toMatchObject({ year: 2, month: 12 });
    expect(coachLibrary().challenges.some((c) => c.target.measure === 'steps-days')).toBe(false);
  });
  it('counts only this month\'s own outings, once each, by TT date', () => {
    const c = { target: { measure: 'walks' as const, amount: 2 } };
    const w = out('2027-01-05', 'walk', 20);
    const nextMonth = { ...out('2027-02-01', 'walk', 20), startedAt: '2027-02-01T03:00:00Z' }; // 23:00 TT on 31 January
    expect(challengeProgress(c, [w, w, out('2026-12-30', 'walk', 20), out('2027-01-06', 'run', 20)], '2027-01')).toEqual({ value: 1, amount: 2, done: false });
    expect(challengeProgress(c, [w, nextMonth], '2027-01').done).toBe(true);
    expect(challengeText(c, 5)).toBe('2 of 2 walks');
  });
});

describe('milestones from stored totals (CX-32)', () => {
  it('offers one, handles all crossed together, and gives nothing twice or while off', () => {
    const before = progress({ outings: [] });
    const after = progress({ outings: [out('2027-01-04', 'run', 35, 5)] });
    const x = milestonesCrossed(before, after, new Set(), true);
    expect(x.offer).toBeDefined();
    expect(x.passed.length).toBeGreaterThan(1);
    expect(milestonesCrossed(before, after, new Set(x.passed), true)).toEqual({ offer: undefined, passed: [] });
    expect(milestonesCrossed(before, after, new Set(), false)).toEqual({ offer: undefined, passed: x.passed });
  });
});

it('review headings and calorie estimates come from the library and coach_rules', () => {
  expect(reviewPrompts('six-month').headings).toHaveLength(4);
  expect(sessionKcal('other', 'pool-lengths', 30, 70)).toBe(203);
  expect(sessionKcal('strength', undefined, 20, 60)).toBe(70);
  for (const m of coachLibrary().modules.filter((x) => x.type === 'cross-training')) expect(coachRules.journey.crossTrainingMet[m.id]).toBeGreaterThan(0);
});
