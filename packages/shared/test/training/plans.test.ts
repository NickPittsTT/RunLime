import { expect, it } from 'vitest';
import { adaptPlan, generatePlan, type PlanInput, type Session } from '../../src/training/plans';

const input: PlanInput = {
  today: '2024-02-26', raceDate: '2024-03-31', runsPerWeek: 4, level: 'intermediate', distanceKm: 10,
};
const load = (week: Session[]) => week.reduce((n, s) => n + (s.type === 'race' ? 0 : s.durationS), 0);

it.each([2, 3, 4, 5])('spaces %i runs including race and tapers', runsPerWeek => {
  const plan = generatePlan({ ...input, runsPerWeek, today: '2024-02-27T03:59:59Z' });
  expect(plan.weeks[0]![3]!.date).toBe('2024-02-29');
  expect(plan.weeks.flat().at(-1)).toEqual({ date: input.raceDate, type: 'race', distanceKm: 10 });
  plan.weeks.forEach((week, i) => {
    expect(week.filter(s => s.type !== 'rest')).toHaveLength(runsPerWeek);
    if (i) expect(load(week)).toBeLessThanOrEqual(load(plan.weeks[i - 1]!) * 1.1);
  });
  expect(load(plan.weeks[4]!)).toBeLessThan(load(plan.weeks[3]!));
});
it('uses recent volume and keeps beginners off intervals', () => {
  const { weeks } = generatePlan({ ...input, level: 'beginner', recent: { weeklyMinutes: 45 } });
  expect(load(weeks[0]!)).toBe(2700);
  expect(weeks.flat().some(s => s.type === 'intervals')).toBe(false);
});
it('reduces after missed dates and a blank week without moving sessions', () => {
  const plan = generatePlan(input);
  const adapted = adaptPlan(plan, [input.today, input.today], '2024-03-11');
  expect(adapted.weeks.slice(0, 2)).toEqual(plan.weeks.slice(0, 2));
  expect(load(adapted.weeks[2]!)).toBeLessThan(load(plan.weeks[0]!) / 3);
  expect(load(adapted.weeks[3]!)).toBeLessThanOrEqual(load(adapted.weeks[2]!) * 1.1);
  expect(load(adapted.weeks[4]!)).toBeLessThan(load(adapted.weeks[3]!));
  expect(adapted.weeks.flat().map(s => s.date)).toEqual(plan.weeks.flat().map(s => s.date));
  expect(load(adaptPlan(plan, [], '2024-03-04').weeks[1]!)).toBeGreaterThan(0);
});
it('flags under three weeks, including race day alone', () => {
  expect(generatePlan({ ...input, today: '2024-03-10' }).raceReady).toBe(false);
  expect(generatePlan({ ...input, today: '2024-03-11' }).raceReady).toBe(true);
  expect(generatePlan({ ...input, today: input.raceDate }).weeks.flat()).toHaveLength(1);
});
it('rejects impossible dates and invalid training loads', () => {
  for (const today of ['', '2023-02-29', '2024-04-01']) expect(() => generatePlan({ ...input, today })).toThrow();
  expect(() => generatePlan({ ...input, recent: { weeklyMinutes: -1 } })).toThrow();
});
it('keeps a stable restart across long gaps and respects reduced completions', () => {
  const plan = generatePlan(input);
  const restart = adaptPlan(plan, [], '2024-03-11');
  const first = restart.weeks[2]!;
  const done = first.filter(s => s.type !== 'rest').map(s => s.date);
  const resumed = adaptPlan(plan, done, '2024-03-18');
  expect(load(first)).toBeCloseTo(load(plan.weeks[0]!) * 0.7, -1);
  expect(load(resumed.weeks[3]!)).toBeLessThanOrEqual(load(first) * 1.1);
});
it('leaves the original plan intact when nothing is missed', () => {
  const plan = generatePlan({ ...input, runsPerWeek: 5 });
  expect(adaptPlan(plan, [], input.today)).toEqual(plan);
});
