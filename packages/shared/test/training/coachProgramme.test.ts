// Coach programmes (owner message 2026-12-21-11 §1 and §2) on the real coach_rules.
import { describe, expect, it } from 'vitest';
import {
  blockOf, coachRules, coachSetup, upgradeSetup, nextState, planWeek, programmeWeeks, sessionWorkout, simulate, startState, type CoachSetup, type WeekLog,
} from '../../src/training';
import { nextCue } from '../../src/training/review/workouts';
import type { Workout } from '../../src/training/workouts';
import { coachLibrary } from '../../src/training/content/library';
import { HARD_SCRIPTS } from '../../src/training/content/sessions';

const person = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false, ...over });
const goals = Object.keys(coachRules.goals) as (keyof typeof coachRules.goals)[];
const levels = Object.keys(coachRules.levelFromAnswer) as CoachSetup['level'][];
const everyone: CoachSetup[] = [];
for (const goal of goals) for (const level of levels) for (let days = 2; days <= 6; days++)
  for (const sessionMinutes of coachRules.setup.sessionMinutes) everyone.push(person({ goal, level, days, sessionMinutes, programmeDays: 180 }));
const active = everyone.filter((s) => s.goal !== 'train_for_event');

describe('§1 seven goals', () => {
  it('has the seven goals in the owner\'s order', () => {
    expect(goals).toEqual(['walk_more', 'start_running', 'run_further', 'lose_weight', 'get_stronger', 'train_for_event', 'maintenance']);
    expect(goals.map((g) => coachRules.goals[g].name)).toEqual([
      'Walk more', 'Start running', 'Run further', 'Lose weight through activity', 'Get stronger and fitter', 'Train for an event', 'Maintenance',
    ]);
  });
  it('a Coach v1 "first_5k" set-up is read as "Train for an event" and stays linked to the race plan', () => {
    const old = coachSetup.parse(upgradeSetup({ ...person(), goal: 'first_5k' }));
    expect(old.goal).toBe('train_for_event');
    expect(startState(old).status).toBe('linked');
    expect(planWeek(old, startState(old)).notes).toEqual(['linked']);
  });
  it('get stronger keeps the start stage; maintenance never adds minutes', () => {
    for (const s of active.filter((x) => x.goal === 'get_stronger')) {
      const start = startState(s).stage;
      expect(simulate(s, 26).every((w) => w.plan.stage === start || w.plan.status !== 'active')).toBe(true);
    }
    for (const s of active.filter((x) => x.goal === 'maintenance')) {
      expect(simulate(s, 26).some((w) => w.notes.includes('increase'))).toBe(false);
    }
  });
});

describe('§2 programme calendar', () => {
  it('90 to 180 days: 13 to 26 weeks in 30-day blocks', () => {
    expect([90, 120, 150, 180].map(programmeWeeks)).toEqual([13, 18, 22, 26]);
    expect([1, 4, 5, 6, 9, 10, 26].map((w) => blockOf(w))).toEqual([1, 1, 1, 2, 2, 3, 6]);
    expect(planWeek(person({ programmeDays: 120 }), startState(person({ programmeDays: 120 })))).toMatchObject({ block: 1, blocks: 4, weeks: 18 });
  });
  it('the block review shows on the first week of each new block', () => {
    const weeks = simulate(person({ programmeDays: 90 }), 13);
    expect(weeks.filter((w) => w.plan.notes.includes('blockReview')).map((w) => w.plan.week)).toEqual([6, 10]);
  });
  it('after the last week the programme is complete and Coach shows "What\'s next?"', () => {
    const weeks = simulate(person({ programmeDays: 90 }), 14);
    expect(weeks[12]!.notes).toEqual(['programmeEnd']);
    expect(weeks[13]!.plan.status).toBe('complete');
    expect(weeks[13]!.plan.notes).toEqual(['programmeEnd']);
    expect(weeks[13]!.plan.sessions).toEqual([]);
  });
});

describe('§2 rules for every goal, level, number of days and session length (26 weeks)', () => {
  const runs = active.map((s) => ({ s, weeks: simulate(s, 26) }));
  it('every 4th week is about 20 % lighter, with no hard run, and changes nothing', () => {
    for (const { s, weeks } of runs) for (const w of weeks) {
      if (w.plan.status !== 'active' || w.plan.week % 4) continue;
      const before = weeks[w.plan.week - 2]!;
      expect(w.plan.lighter).toBe(true);
      expect(w.plan.notes).toContain('lighterWeek');
      expect(w.plan.sessions.some((x) => x.hard)).toBe(false);
      if (before.plan.status === 'active' && before.notes.every((n) => n !== 'strengthAdded' && n !== 'plateau')) {
        expect(w.plan.weeklyMinutes, `${JSON.stringify(s)} week ${w.plan.week}`).toBeLessThanOrEqual(Math.ceil(before.plan.weeklyMinutes * 1.1 * 0.8) + w.plan.sessions.length);
      }
      expect(w.notes).toEqual(['lighterDone']);
    }
  });
  it('one change at a time: never two of stage, minutes, strength, hard runs and mix in one week', () => {
    const changes = ['stageUp', 'increase', 'strengthAdded', 'hardAdded', 'plateau'];
    for (const { weeks } of runs) for (const w of weeks) expect(w.notes.filter((n) => changes.includes(n)).length).toBeLessThanOrEqual(1);
  });
  it('at least one full rest day every week; never more running days than chosen days', () => {
    for (const { s, weeks } of runs) for (const w of weeks) {
      const days = new Set(w.plan.sessions.map((x) => x.day));
      expect(7 - days.size).toBeGreaterThanOrEqual(coachRules.programme.restDaysMin);
      expect(w.plan.sessions.filter((x) => x.kind !== 'strength').length).toBeLessThanOrEqual(s.days);
    }
  });
  it('hard runs: only for continuous runners, at most one a week (two for Run further from week 9), never two hard days in a row', () => {
    for (const { s, weeks } of runs) for (const w of weeks) {
      const hard = w.plan.sessions.filter((x) => x.hard);
      if (!hard.length) continue;
      expect(coachRules.goals[s.goal].hardRuns).toBe(true);
      expect(w.plan.stage).toBe(coachRules.stages.length - 1);
      expect(hard.length).toBeLessThanOrEqual(s.goal === 'run_further' && w.plan.week >= 9 ? 2 : 1);
      const tough = new Set(w.plan.sessions.filter((x) => x.hard || x.long).map((x) => x.day));
      for (const d of tough) expect(tough.has(d + 1)).toBe(false);
      for (const x of hard) expect(w.plan.sessions.some((y) => y.day === x.day - 1 && (y.kind === 'run' || y.kind === 'walk_run'))).toBe(false);
    }
    expect(runs.some(({ weeks }) => weeks.some((w) => w.plan.sessions.some((x) => x.hard)))).toBe(true);
    expect(runs.some(({ s, weeks }) => s.goal === 'run_further' && weeks.some((w) => w.plan.sessions.filter((x) => x.hard).length === 2))).toBe(true);
  });
  it('strength 1 to 2 times a week, following each goal\'s block plan, added as its own change', () => {
    for (const { s, weeks } of runs) for (const w of weeks) {
      if (w.plan.status !== 'active') continue;
      const n = w.plan.sessions.filter((x) => x.kind === 'strength').length;
      expect(n).toBeLessThanOrEqual(2);
      const per = coachRules.goals[s.goal].strength as readonly number[];
      expect(n).toBeLessThanOrEqual(per[Math.min(w.plan.block, per.length) - 1]! + (w.plan.notes.includes('plateau') || weeks.slice(0, w.plan.week).some((x) => x.notes.includes('plateau')) ? 1 : 0));
    }
    const gs = simulate(person({ goal: 'get_stronger', programmeDays: 90 }), 13);
    expect(gs[0]!.plan.sessions.filter((x) => x.kind === 'strength')).toHaveLength(1);
    expect(gs.some((w) => w.plan.sessions.filter((x) => x.kind === 'strength').length === 2)).toBe(true);
  });
  it('a hard run is a guided session whose steps add up to its minutes, with the library\'s own "pick up" / "ease off" cues (§3)', () => {
    const s = person({ goal: 'run_further', level: 'run_30', days: 4, sessionMinutes: 45 });
    const x = simulate(s, 26).flatMap((w) => w.plan.sessions).find((y) => y.hard)!;
    const wo = sessionWorkout(x);
    expect(wo.steps.reduce((t, st) => t + ('durationS' in st ? st.durationS : 0), 0)).toBe(x.minutes * 60);
    const said: string[] = [];
    let state: Workout = wo;
    for (let t = 0; t <= x.minutes * 60; t += 5) {
      const r = nextCue(state, t, t * 2.5);
      state = r.workout;
      said.push(...r.cues.map((c) => c.text));
    }
    const script = coachLibrary().cueScripts.find((c) => c.id === HARD_SCRIPTS[x.hard!])!.cues;
    const up = x.hard === 'hills' ? script['hill-up']! : script['pick-up']!;
    const down = x.hard === 'hills' ? script['hill-down']! : script['ease-off']!;
    expect(said.some((c) => up.some((l) => c.startsWith(l)) || script['last-interval']!.some((l) => c.startsWith(l)))).toBe(true);
    if (x.hard !== 'tempo') expect(said.some((c) => down.some((l) => c.startsWith(l)))).toBe(true);
    expect(said.at(-1)).toBe('Session done. Well done.');
  });
});

describe('§2 weight-loss plateau', () => {
  const s = person({ goal: 'lose_weight', level: 'walk_30', weightKg: 90, heightCm: 170, programmeDays: 180 });
  const flat: Record<number, Partial<WeekLog>> = { 1: { weightKg: 90 }, 2: { weightKg: 90.1 }, 3: { weightKg: 90 }, 4: { weightKg: 89.9 }, 5: { weightKg: 90 } };
  it('weight flat for 3 weeks → the session mix changes, with a note, and not again for 3 weeks', () => {
    const weeks = simulate(s, 9, { ...flat, 6: { weightKg: 90 }, 7: { weightKg: 90 }, 8: { weightKg: 90 }, 9: { weightKg: 90 } });
    const at = weeks.findIndex((w) => w.notes.includes('plateau'));
    expect(at).toBe(4); // closing week 5: four readings within 0.3 kg (week 4 was a lighter week, so no change then)
    const next = weeks[at + 1]!.plan;
    expect(next.notes).toContain('plateau');
    expect(next.sessions.some((x) => x.variant === 'power-intervals')).toBe(true);
    expect(weeks.slice(at + 1, at + 4).some((w) => w.notes.includes('plateau'))).toBe(false);
  });
  it('weight flat for a whole programme: the mix keeps changing, never above 2 strength sessions a week', () => {
    for (const days of [3, 4, 5, 6]) {
      const all = Object.fromEntries(Array.from({ length: 26 }, (_, i) => [i + 1, { weightKg: 90 }]));
      const weeks = simulate({ ...s, days }, 26, all);
      const plateaus = weeks.filter((w) => w.plan.notes.includes('plateau'));
      expect(plateaus.length).toBeGreaterThanOrEqual(4);
      for (const w of weeks) {
        expect(w.plan.sessions.filter((x) => x.kind === 'strength').length, `${days} days, week ${w.plan.week}`).toBeLessThanOrEqual(2);
      }
      for (const w of plateaus) {
        const before = weeks[w.plan.week - 2]!.plan;
        const kinds = (x: typeof before) => JSON.stringify(x.sessions.map((y) => [y.kind, y.variant ?? '', y.long ?? false, y.minutes]));
        expect(kinds(w.plan)).not.toBe(kinds(before));
      }
    }
  });
  it('a falling weight is not a plateau; other goals never get the plateau change', () => {
    expect(simulate(s, 6, { 1: { weightKg: 90 }, 2: { weightKg: 89.5 }, 3: { weightKg: 89 }, 4: { weightKg: 88.6 } }).some((w) => w.notes.includes('plateau'))).toBe(false);
    expect(simulate({ ...s, goal: 'walk_more' }, 6, flat).some((w) => w.notes.includes('plateau'))).toBe(false);
  });
  it('power-walk intervals say "Fast walk now" and add up to the session minutes', () => {
    const st = { ...startState(s), mix: 1, length: 30 };
    const x = planWeek(s, st).sessions.find((y) => y.variant)!;
    const wo = sessionWorkout(x);
    expect(wo.steps.reduce((t, y) => t + ('durationS' in y ? y.durationS : 0), 0)).toBe(x.minutes * 60);
    expect(wo.cues?.fast).toBe(coachRules.wording.powerCue);
  });
  it('a pain answer still pauses Coach in any week, lighter weeks included', () => {
    const st = { ...startState(s), week: 4 };
    expect(nextState(s, st, { done: 3, feels: ['pain'], daysOff: 0 }).state.status).toBe('paused');
  });
});
