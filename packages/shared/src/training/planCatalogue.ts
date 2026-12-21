/**
 * Plan catalogue (message 2026-12-21-11 §6): 90–120 ready-made plans. Each is a starting point for the engines, not a
 * fixed schedule: event plans run through eventPlan (race date = today + build weeks, on a Sunday), goal programmes
 * through the Coach programme (coachPlan) with the chosen length. Descriptions come from the content library
 * (Codex, catalogue.json); titles, lengths and days from coach_rules.catalogue. RunLime's own plans.
 */
import { dateOf, day } from './calendar';
import { coachRules, type CoachRules } from './coachRules';
import { coachLibrary } from './content/library';
import type { EventAbility, EventDistance, EventInput } from './eventPlan';

export type CatalogueGoal = 'walk_more' | 'start_running' | 'run_further' | 'lose_weight' | 'get_stronger' | 'maintenance';
export type CataloguePlan =
  | { id: string; kind: 'event'; title: string; description: string; distance: EventDistance; ability: EventAbility; weeks: number; days: number }
  | { id: string; kind: 'goal'; title: string; description: string; goal: CatalogueGoal; programmeDays: 90 | 120 | 150 | 180; days: number };

export function planCatalogue(r: CoachRules = coachRules): CataloguePlan[] {
  const out: CataloguePlan[] = [];
  for (const c of coachLibrary().catalogue) {
    if (c.kind === 'event') {
      const distance = c.distance as EventDistance;
      const ability = c.ability as EventAbility;
      for (const weeks of r.catalogue.buildWeeks[distance]) {
        out.push({ id: `${c.id}-${weeks}w`, kind: 'event', title: `${c.title} · ${weeks} weeks`, description: c.description, distance, ability, weeks, days: r.catalogue.defaultDays[ability] });
      }
    } else {
      for (const programmeDays of r.programme.lengthsDays) {
        out.push({ id: `${c.id}-${programmeDays}d`, kind: 'goal', title: `${c.title} · ${programmeDays} days`, description: c.description, goal: c.goal as CatalogueGoal, programmeDays, days: r.catalogue.goalDays });
      }
    }
  }
  return out;
}

/** The event-plan input for a catalogue plan starting today: the race on the Sunday `weeks` weeks ahead. */
export function catalogueEventInput(p: Extract<CataloguePlan, { kind: 'event' }>, today: string): EventInput {
  const t = day.parse(today);
  const monday = t - (((t + 3) % 7) + 7) % 7;
  return { today, raceDate: dateOf(monday + p.weeks * 7 - 1), distance: p.distance, ability: p.ability, days: p.days };
}
