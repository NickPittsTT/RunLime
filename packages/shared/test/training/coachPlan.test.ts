import { describe, expect, it, vi } from 'vitest';

// These are the Coach v1 progression tests (week-to-week mechanics). They run with the 21-11 §2 programme layer
// switched off (no lighter weeks, strength sessions or hard runs; 180-day programmes so no end date inside a test).
// The programme layer has its own tests in coachProgramme.test.ts, on the real rules.
vi.mock('../../src/training/coachRules', async (load) => {
  const real = await load<typeof import('../../src/training/coachRules')>();
  const r = real.coachRules;
  const goals = Object.fromEntries(Object.entries(r.goals).map(([k, g]) => [k, { ...g, strength: [0], hardRuns: false, grows: true, stages: k === 'walk_more' ? true : g.stages }]));
  return { ...real, coachRules: { ...r, goals, programme: { ...r.programme, lighterEvery: 0, defaultDays: 180 } } };
});
import {
  coachRules, needsDoctorTick, nextState, planWeek, resume, setupNotes, simulate, startState, weeklyMinutes,
  coachSamples, type CoachSetup, type WeekLog,
} from '../../src/training';

// Personal Coach v1 rules (owner message 2026-12-21-06 §3 and §7, map C-20).
const person = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false, ...over });
const minutes = (s: CoachSetup, weeks: number, logs = {}) => simulate(s, weeks, logs).map(w => w.plan.weeklyMinutes);
const done = (over: Partial<WeekLog> = {}): WeekLog => ({ done: 3, feels: ['manageable'], daysOff: 0, ...over });

const samplePeople = Object.fromEntries(coachSamples.map(p => [p.id, p]));

describe('six sample people (trainer pack §4)', () => {
  it('(a) inactive 45-year-old, 105 kg, weight loss, 3 days, 30 min: gentle walking, +10 % a week', () => {
    expect(minutes(samplePeople.a!.setup, 8)).toEqual([45, 48, 51, 54, 57, 60, 66, 72]);
    expect(simulate(samplePeople.a!.setup, 8).every(w => w.plan.sessions.every(x => x.kind === 'walk'))).toBe(true);
    expect(startState(samplePeople.a!.setup).level).toBe(1);
  });
  it('(b) 28-year-old who can run 10 min: alternates stage and minutes up to 30 min continuous', () => {
    const weeks = simulate(samplePeople.b!.setup, 8);
    expect(weeks.map(w => w.plan.stage)).toEqual([7, 8, 8, 9, 9, 10, 10, 10]);
    expect(weeks.map(w => w.plan.weeklyMinutes)).toEqual([75, 75, 81, 81, 87, 87, 90, 90]);
    expect(weeks.at(-1)!.notes).toEqual(['hold']);
  });
  it('(c) 62-year-old walker: one level lower (gentle walking)', () => {
    const s = startState(samplePeople.c!.setup);
    expect([s.level, s.adjusted]).toEqual([1, true]);
    expect(minutes(samplePeople.c!.setup, 8)).toEqual([60, 64, 68, 72, 76, 80, 88, 96]);
  });
  it('(d) 35-year-old who runs 30 min, 10K: one long run, stops at the 200-minute ceiling', () => {
    const weeks = simulate(samplePeople.d!.setup, 8);
    expect(weeks.map(w => w.plan.weeklyMinutes)).toEqual([135, 148, 162, 175, 186, 198, 198, 198]);
    expect(weeks[0]!.plan.sessions.filter(x => x.long)).toHaveLength(1);
  });
  it('(e) "hard" in week 3 repeats week 3', () => {
    const weeks = simulate(samplePeople.e!.setup, 8, samplePeople.e!.logs);
    expect(weeks[2]!.notes).toEqual(['repeat']);
    expect(weeks[3]!.plan.weeklyMinutes).toBe(weeks[2]!.plan.weeklyMinutes);
  });
  it('(f) 10 days off in week 4 steps back one week', () => {
    const weeks = simulate(samplePeople.f!.setup, 8, samplePeople.f!.logs);
    expect(weeks[3]!.notes).toEqual(['stepBack']);
    expect(weeks[4]!.plan.stageLabel).toBe(weeks[2]!.plan.stageLabel);
    expect(weeks[4]!.plan.weeklyMinutes).toBe(weeks[2]!.plan.weeklyMinutes);
  });
});

describe('progression limits for every combination', () => {
  const goals = ['walk_more', 'start_running', 'run_further', 'lose_weight'] as const;
  const levels = Object.keys(coachRules.levelFromAnswer) as CoachSetup['level'][];
  const all: CoachSetup[] = [];
  for (const goal of goals) for (const level of levels) for (let days = 2; days <= 6; days++)
    for (const sessionMinutes of coachRules.setup.sessionMinutes) all.push(person({ goal, level, days, sessionMinutes }));
  it('weekly minutes never grow more than 10 %, never pass the person’s days × minutes, and never shrink', () => {
    for (const s of all) {
      const m = minutes(s, 26); // a 180-day programme is 26 weeks
      for (let i = 1; i < m.length; i++) {
        expect(m[i]!).toBeLessThanOrEqual(Math.floor(m[i - 1]! * 1.1));
        expect(m[i]!).toBeGreaterThanOrEqual(m[i - 1]!);
      }
      expect(Math.max(...m)).toBeLessThanOrEqual(s.days * s.sessionMinutes);
    }
  });
  it('sessions match the days chosen, leave a rest day and never put two running days together', () => {
    for (const s of all) for (const { plan } of simulate(s, 12)) {
      expect(plan.sessions).toHaveLength(s.days);
      expect(new Set(plan.sessions.map(x => x.day)).size).toBeLessThan(7);
      plan.sessions.forEach((x, i) => {
        expect(x.minutes).toBeLessThanOrEqual(s.sessionMinutes);
        const prev = plan.sessions[i - 1];
        if (prev && prev.day === x.day - 1) expect(prev.kind !== 'walk' && x.kind !== 'walk').toBe(false);
      });
      expect(plan.weeklyMinutes).toBe(weeklyMinutes(s, { length: plan.sessions[0]!.minutes, long: plan.sessions.at(-1)!.minutes }));
    }
  });
  it('the walk-run stage and the minutes never change in the same week', () => {
    for (const s of all) {
      const w = simulate(s, 20);
      for (let i = 1; i < w.length; i++)
        expect(w[i]!.plan.stage !== w[i - 1]!.plan.stage && w[i]!.plan.weeklyMinutes !== w[i - 1]!.plan.weeklyMinutes).toBe(false);
    }
  });
  it('walk more never runs', () => {
    for (const s of all.filter(x => x.goal === 'walk_more')) for (const { plan } of simulate(s, 20))
      expect(plan.sessions.every(x => x.kind === 'walk')).toBe(true);
  });
});

describe('weekly rules', () => {
  const s = person();
  const st = startState(s);
  it('repeats after a hard week or any missed session; missed sessions are never added', () => {
    expect(nextState(s, st, done({ feels: ['hard'] })).notes).toEqual(['repeat']);
    const missed = nextState(s, st, done({ done: 2 }));
    expect(missed.notes).toEqual(['repeat']);
    expect(weeklyMinutes(s, missed.state)).toBe(weeklyMinutes(s, st));
    expect(planWeek(s, missed.state).sessions.map(x => x.minutes)).toEqual(planWeek(s, st).sessions.map(x => x.minutes));
  });
  it('7+ days off steps back one week; 14+ days asks the level again', () => {
    const w2 = nextState(s, st, done()).state;
    const w3 = nextState(s, w2, done()).state;
    const back = nextState(s, w3, done({ done: 0, daysOff: 7 }));
    expect(back.notes).toEqual(['stepBack']);
    expect([back.state.stage, back.state.length]).toEqual([w2.stage, w2.length]);
    expect(nextState(s, w3, done({ done: 0, daysOff: 6 })).notes).toEqual(['repeat']);
    const restart = nextState(s, w3, done({ done: 0, daysOff: 14 }));
    expect(restart.state.status).toBe('restart');
    expect(planWeek(s, restart.state).sessions).toEqual([]);
  });
  it('pain or unwell pauses Coach; resuming steps back one week', () => {
    const w2 = nextState(s, st, done()).state;
    const paused = nextState(s, w2, done({ feels: ['easy', 'pain'] }));
    expect([paused.state.status, paused.notes]).toEqual(['paused', ['pain']]);
    expect(planWeek(s, paused.state).sessions).toEqual([]);
    expect(nextState(s, paused.state, done()).state.status).toBe('paused');
    const back = resume(paused.state);
    expect(back.status).toBe('active');
    expect(back.stage).toBe(st.stage);
  });
  it('higher weight or age 60+ starts one level lower and moves stages every second week', () => {
    expect(startState(person({ weightKg: 95, heightCm: 175 })).level).toBe(2);
    expect(startState(person({ weightKg: 80, heightCm: 175 })).level).toBe(3);
    expect(startState(person({ ageBand: '60+' })).level).toBe(2);
    expect(startState(person({ level: 'cant_walk_30', ageBand: '60+' })).level).toBe(1);
    const changes = (x: CoachSetup) => simulate(x, 16).map(w => w.plan.stage)
      .flatMap((v, i, a) => i && v !== a[i - 1] ? [i] : []);
    const slow = changes(person({ level: 'run_10', ageBand: '60+' }));
    expect(startState(person({ level: 'run_10', ageBand: '60+' })).stage).toBe(4);
    expect(slow.slice(1).every((v, i) => v - slow[i]! >= 2)).toBe(true);
    expect(slow.length).toBeGreaterThan(2);
  });
  it('the readiness check needs the tick after any yes', () => {
    expect(needsDoctorTick(person({ readiness: { heart: false } }))).toBe(false);
    expect(needsDoctorTick(person({ readiness: { heart: false, pregnant: true } }))).toBe(true);
    expect(needsDoctorTick(person({ readiness: { pregnant: true }, acceptedRisk: true }))).toBe(false);
  });
  it('First 5K and race plans are linked, never a second plan', () => {
    const linked = planWeek(person({ goal: 'train_for_event' }), startState(person({ goal: 'train_for_event' })));
    expect([linked.status, linked.sessions, linked.notes]).toEqual(['linked', [], ['linked']]);
  });
});

describe('weight loss', () => {
  const s = person({ goal: 'lose_weight', days: 6, sessionMinutes: 60, level: 'run_30', weightKg: 80, heightCm: 175 });
  it('builds to 150 minutes, holds, then rises towards 300', () => {
    const m = minutes(s, 40);
    expect(m.some(x => x > 150)).toBe(true);
    expect(Math.max(...m)).toBeLessThanOrEqual(300);
    const first = m.findIndex(x => x + 6 > 150);
    expect(m[first + 1]).toBe(m[first]);
  });
  it('fast loss for two weeks: doctor note and no increase', () => {
    const w = simulate(s, 4, { 1: { weightKg: 84 }, 2: { weightKg: 82.5 }, 3: { weightKg: 81 } });
    expect(w[2]!.notes).toEqual(['fastLoss']);
    expect(w[3]!.plan.weeklyMinutes).toBe(w[2]!.plan.weeklyMinutes);
    expect(simulate(s, 3, { 1: { weightKg: 84 }, 2: { weightKg: 83.2 }, 3: { weightKg: 82.4 } })[2]!.notes).not.toContain('fastLoss');
  });
  it('weight below a healthy range: note and no increase; low goal weight noted at set-up', () => {
    expect(simulate(s, 1, { 1: { weightKg: 55 } })[0]!.notes).toEqual(['lowWeight']);
    expect(setupNotes({ ...s, goalWeightKg: 55 })).toEqual(['lowGoal']);
    expect(setupNotes({ ...s, goalWeightKg: 70 })).toEqual([]);
  });
  it('a short schedule says how to reach 150 minutes', () => {
    const short = person({ goal: 'lose_weight', days: 2, sessionMinutes: 30, level: 'walk_30' });
    const w = simulate(short, 12);
    expect(w.at(-1)!.plan.notes).toContain('needMoreTime');
    expect(w.at(-1)!.notes).toEqual(['needMoreTime']);
  });
  it('calories are an estimate, from the weight when given', () => {
    const general = planWeek({ ...s, weightKg: undefined }, startState({ ...s, weightKg: undefined }));
    const heavy = planWeek({ ...s, weightKg: 100 }, startState({ ...s, weightKg: 100 }));
    expect(general.kcalBasis).toBe('general');
    expect(heavy.kcalBasis).toBe('weight');
    expect(heavy.sessions[0]!.kcal).toBeGreaterThan(general.sessions[0]!.kcal);
    expect(heavy.kcal).toBe(heavy.sessions.reduce((t, x) => t + x.kcal, 0));
  });
});

describe('coach_rules', () => {
  it('is versioned, has six levels and leaves a rest day in every pattern', () => {
    expect(coachRules.version).toMatch(/^coach-rules-v\d+/);
    expect(coachRules.levels).toHaveLength(6);
    for (const [n, days] of Object.entries(coachRules.week.dayPatterns)) {
      expect(days).toHaveLength(Number(n));
      expect(days.length).toBeLessThan(7);
    }
    expect(coachRules.setup.daysMax).toBeLessThan(7);
  });
  it('the pain message gives the TT ambulance number', () => {
    expect(coachRules.wording.pain).toContain(coachRules.emergency.ambulance);
    expect(coachRules.emergency.ambulance).toBe('811');
  });
});
