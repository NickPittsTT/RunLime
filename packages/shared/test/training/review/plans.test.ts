import { expect, it } from 'vitest';
import { adaptPlan, generatePlan } from '../../../src/training/review/plans';
import type { Session } from '../../../src/training/plans';

const input = { today: '2024-03-02', raceDate: '2024-03-31', distanceKm: 5,
  level: 'beginner', runsPerWeek: 2, recent: { weeklyMinutes: 14 } } as const;
const load = (week: Session[]) => week.reduce((n, s) => n + (s.type === 'race' ? 0 : s.durationS), 0);

it.each([2, 3, 4, 5])('CX-01 respects all seven starts at %i outings per week', runsPerWeek => {
  for (let d = 1; d <= 7; d++) {
    const today = '2024-03-0' + d;
    const plan = generatePlan({ ...input, today, runsPerWeek });
    const [first, full] = plan.weeks;
    expect(first![0]!.date).toBe(today);
    expect(load(first!)).toBeLessThanOrEqual(840 * first!.length / 7);
    if (first!.length > 1) expect(load(first!)).toBeGreaterThan(0);
    if (first!.length < 7) {
      expect(first!.at(-1)?.type).toBe('rest');
      expect(load(full!)).toBeLessThanOrEqual(840);
      const missed = adaptPlan(plan, [], full![0]!.date);
      if (first!.length > 1) expect(load(missed.weeks[1]!)).toBeLessThanOrEqual(588);
    }
    for (let i = 2; i < plan.weeks.length; i++) {
      expect(load(plan.weeks[i]!)).toBeLessThanOrEqual(1.1 * load(plan.weeks[i - 1]!));
    }
  }
});
it('CX-01 gives Saturday an easy start and reduces after some missed opening dates', () => {
  expect(generatePlan(input).weeks[0]![0]).toMatchObject({ type: 'easy', durationS: 240 });
  const plan = generatePlan({ ...input, runsPerWeek: 5, today: '2024-03-05' });
  const next = adaptPlan(plan, ['2024-03-05', '2024-03-05'], '2024-03-11');
  expect(load(next.weeks[1]!)).toBeLessThanOrEqual(840 / 5);
  expect(next.weeks[0]).toEqual(plan.weeks[0]);
});
it('CX-01 distinguishes unknown, low and zero baseline and keeps race day', () => {
  expect(generatePlan({ ...input, recent: undefined }).baselineS).toBeGreaterThan(0);
  const low = generatePlan({ ...input, recent: { weeklyMinutes: 1 } });
  expect(load(low.weeks[1]!)).toBeLessThanOrEqual(60);
  const zero = generatePlan({ ...input, recent: { weeklyMinutes: 0 } });
  expect(zero.needsBaseline).toBe(true);
  expect(load(zero.weeks.flat())).toBe(0);
  expect(zero.weeks.flat().at(-1)?.type).toBe('race');
});
it('CX-01 retains the taper after missed dates and never adds a catch-up outing', () => {
  const plan = generatePlan(input);
  const result = adaptPlan(plan, [], '2024-03-04');
  expect(load(result.weeks.at(-1)!)).toBeLessThanOrEqual(load(result.weeks.at(-2)!) / 2);
  expect(result.weeks.flat().filter(s => s.type !== 'rest').map(s => s.date))
    .toEqual(plan.weeks.flat().filter(s => s.type !== 'rest').map(s => s.date));
  const short = generatePlan({ ...input, today: '2024-03-25' });
  expect(short.raceReady).toBe(true);
  expect(load(short.weeks[0]!)).toBe(420);
});
