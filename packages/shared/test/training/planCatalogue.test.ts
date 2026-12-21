import { describe, expect, it } from 'vitest';
import { coachLibrary, offerable } from '../../src/training/content/library';
import { coachSetup, planWeek, startState } from '../../src/training/coachPlan';
import { eventPlan } from '../../src/training/eventPlan';
import { catalogueEventInput, planCatalogue } from '../../src/training/planCatalogue';

describe('plan catalogue (message 2026-12-21-11 §6)', () => {
  const all = planCatalogue();
  it('has 90 to 120 plans with unique ids, every event distance × ability and every goal × length', () => {
    expect(all.length).toBeGreaterThanOrEqual(90);
    expect(all.length).toBeLessThanOrEqual(120);
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    const ev = all.filter((p) => p.kind === 'event');
    expect(new Set(ev.map((p) => `${p.distance}-${p.ability}`)).size).toBe(25);
    const goals = all.filter((p) => p.kind === 'goal');
    expect(new Set(goals.map((p) => `${p.goal}-${p.programmeDays}`)).size).toBe(goals.length);
    expect(new Set(goals.map((p) => p.programmeDays))).toEqual(new Set([90, 120, 150, 180]));
    for (const p of all) expect(p.description.length).toBeGreaterThan(20);
  });
  it('every event plan builds through the engine, races on a Sunday, and uses only library modules allowed there', () => {
    const lib = coachLibrary();
    for (const p of all) {
      if (p.kind !== 'event') continue;
      const plan = eventPlan(catalogueEventInput(p, '2027-01-06'));
      expect(new Date(plan.input.raceDate + 'T12:00:00Z').getUTCDay()).toBe(0);
      expect(plan.short).toBe(false);
      for (const s of plan.weeks.flatMap((w) => w.sessions)) {
        if (!s.module) continue;
        const m = lib.moduleById.get(s.module);
        expect(m, `${p.id}: ${s.module}`).toBeDefined();
        expect(offerable(m!, { path: 'event-plan', coachDays: 0, ability: p.ability, event: { distance: p.distance, ability: p.ability } }), `${p.id}: ${s.module}`).toBe(true);
      }
    }
  });
  it('every goal plan starts a valid Coach programme of the chosen length', () => {
    for (const p of all) {
      if (p.kind !== 'goal') continue;
      const setup = coachSetup.parse({ goal: p.goal, programmeDays: p.programmeDays, days: p.days, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false, ...(p.goal === 'lose_weight' ? { weightKg: 80 } : {}) });
      const week = planWeek(setup, startState(setup));
      expect(week.weeks).toBe(Math.ceil(p.programmeDays / 7));
    }
  });
});
