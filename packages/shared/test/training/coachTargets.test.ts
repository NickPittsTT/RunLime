import { describe, expect, it } from 'vitest';
import { dateOf, day } from '../../src/training/calendar';
import { coachSetup, kcalPerMinute } from '../../src/training/coachPlan';
import { coachRules } from '../../src/training/coachRules';
import { thirtyDays, weightTarget } from '../../src/training/coachTargets';

const base = { goal: 'lose_weight' as const, days: 4, sessionMinutes: 45 as const, level: 'walk_30' as const, readiness: {} };

describe('weight-based targets (message 2026-12-21-11 §4)', () => {
  it('kcal = MET × kg × hours at a brisk walk (the tracker\'s ACSM equation)', () => {
    const met = (0.1 * (5 / 0.06) + 3.5) / 3.5;
    expect(kcalPerMinute(5, 'walk', 90) * 60).toBeCloseTo(met * 90 * 1, 9);
  });
  it('the person chooses 0.25, 0.5 or 0.75 kg a week; never above 1; 0.5 when not chosen', () => {
    for (const paceKg of [0.25, 0.5, 0.75]) expect(coachSetup.safeParse({ ...base, paceKg }).success).toBe(true);
    for (const paceKg of [1, 1.5, 0.1]) expect(coachSetup.safeParse({ ...base, paceKg }).success).toBe(false);
    expect(weightTarget(base, 90).paceKg).toBe(0.5);
    expect(coachRules.loseWeight.paces.every((p) => p <= coachRules.loseWeight.maxPaceKg)).toBe(true);
  });
  it('worked example, 90 kg at 0.5 kg a week, 4 × 45 min: activity alone cannot reach it safely, and Coach says so', () => {
    const t = weightTarget({ ...base, paceKg: 0.5 }, 90);
    expect(t.kcalForPace).toBe(3850);
    expect(t.minutesNeeded).toBe(Math.ceil(3850 / kcalPerMinute(5, 'walk', 90)));
    expect(t.minutesNeeded).toBeGreaterThan(300);
    expect(t.reachable).toBe(false);
    expect(t.minutesTarget).toBe(180); // own days × minutes, below the 300-minute ceiling
    expect(t.text).toContain('can’t safely reach 0.5 kg a week');
    expect(t.text).toMatch(/does not give diet advice/);
    expect(t.activityKgPerWeek[0]).toBeLessThan(t.activityKgPerWeek[1]);
  });
  it('worked example, 120 kg at 0.25 kg a week, 6 × 60 min: reachable within 300 minutes', () => {
    const t = weightTarget({ ...base, days: 6, sessionMinutes: 60, paceKg: 0.25 }, 120);
    expect(t.reachable).toBe(true);
    expect(t.minutesTarget).toBe(t.minutesNeeded);
    expect(t.minutesTarget).toBeLessThanOrEqual(300);
    expect(t.text).toContain(coachRules.wording.targetReached);
  });
  it('never plans more than 300 minutes a week, whatever the pace and days', () => {
    for (const kg of [50, 90, 150, 250]) for (const paceKg of [0.25, 0.5, 0.75] as const) {
      expect(weightTarget({ ...base, days: 7, sessionMinutes: 60, paceKg }, kg).minutesTarget).toBeLessThanOrEqual(300);
    }
  });
  it('re-plans weekly from the latest weight: lighter → each minute burns less, so more minutes are needed', () => {
    const before = weightTarget({ ...base, days: 7, sessionMinutes: 60, paceKg: 0.25 }, 120);
    const after = weightTarget({ ...base, days: 7, sessionMinutes: 60, paceKg: 0.25 }, 112);
    expect(after.minutesNeeded).toBeGreaterThan(before.minutesNeeded);
  });
  it('no diet wording: never tells anyone to eat less, skip meals or count calories in', () => {
    const all = JSON.stringify(coachRules.wording);
    expect(all).not.toMatch(/eat less|skip meals|calorie deficit|cut (carbs|calories)|fasting|detox/i);
  });
});

describe('30-day view: planned against actual, activity-only range', () => {
  const today = day.parse('2027-03-31');
  const iso = (n: number) => dateOf(today - n);
  const planned = Array.from({ length: 40 }, (_, i) => ({ date: iso(i), minutes: 30, kcal: 150 }));
  const actual = [
    { date: iso(0), minutes: 40, kcal: 200 },
    { date: iso(29), minutes: 30, kcal: 160 }, // first day of the 30
    { date: iso(30), minutes: 60, kcal: 999 }, // 31 days ago: outside
  ];
  const v = thirtyDays(today, planned, actual, 90, dateOf, (d) => day.parse(d));
  it('covers exactly 30 days ending today', () => {
    expect(v.from).toBe(iso(29));
    expect(v.to).toBe(iso(0));
    expect(v.planned).toEqual({ minutes: 900, kcal: 4500 });
    expect(v.actual).toEqual({ minutes: 70, kcal: 360 });
  });
  it('splits into 7-day blocks ending today (oldest first), adding up to the totals', () => {
    expect(v.weeks).toHaveLength(5);
    expect(v.weeks.reduce((t, w) => t + w.plannedKcal, 0)).toBe(4500);
    expect(v.weeks.reduce((t, w) => t + w.actualKcal, 0)).toBe(360);
    expect(v.weeks.at(-1)!.actualKcal).toBe(200);
    expect(v.weeks[0]!.actualKcal).toBe(160);
  });
  it('the range comes from activity alone, low end without resting energy, with the disclaimer', () => {
    expect(v.rangeKg[1]).toBeCloseTo(360 / 7700, 2);
    expect(v.rangeKg[0]).toBeLessThan(v.rangeKg[1]);
    expect(v.rangeKg[0]).toBeGreaterThanOrEqual(0);
    expect(v.disclaimer).toMatch(/not a prediction or a promise/);
  });
  it('works across the 2028 leap day', () => {
    const t = day.parse('2028-03-01');
    const x = thirtyDays(t, [], [{ date: '2028-02-29', minutes: 30, kcal: 100 }, { date: '2028-01-31', minutes: 30, kcal: 100 }], 70, dateOf, (d) => day.parse(d));
    expect(x.from).toBe('2028-02-01');
    expect(x.actual.kcal).toBe(100);
  });
});
