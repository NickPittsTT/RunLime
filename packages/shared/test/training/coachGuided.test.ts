import { describe, expect, it } from 'vitest';
import {
  answerRunOffer, coachRules, coachSamples, nextCue, nextState, planWeek, runOfferDue, sessionWorkout, simulate, startState,
  swapOptions, swapSession, type CoachSetup, type Cue, type Workout, type WeekLog,
} from '../../src/training';

// Owner message 2026-12-21-09 (map C-33): coached sessions, swaps for today, the weight-loss running offer; D-9.
const person = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false, ...over });
const sum = (w: Workout) => w.steps.reduce((t, s) => t + ('durationS' in s ? s.durationS : 0), 0);
/** Drive a workout second by second at walking speed; collect every cue with the second it fired. */
function cuesOf(w: Workout) {
  const out: (Cue & { at: number })[] = [];
  let cur: Workout = w;
  for (let t = 0; t <= sum(w) + 2; t++) {
    const r = nextCue(cur, t, t * 1.4);
    out.push(...r.cues.map(c => ({ ...c, at: t })));
    cur = r.workout;
  }
  return out;
}

describe('a Coach session as a guided workout (21-09 §1)', () => {
  it('walk-run: warm-up, run and walk intervals, cool-down; adds up to the session minutes', () => {
    const st = startState(person());
    const x = planWeek(person(), st).sessions[0]!;
    expect(x.kind).toBe('walk_run');
    const w = sessionWorkout(x);
    expect(sum(w)).toBe(x.minutes * 60);
    expect(w.steps[0]).toEqual({ type: 'warm-up', durationS: 300 });
    expect(w.steps.at(-1)!.type).toBe('cool-down');
    expect(w.steps.filter(s => s.type === 'run')).toHaveLength(x.repeats + (x.extraRunSeconds ? 1 : 0));
    expect(w.steps.filter(s => s.type === 'run').every(s => 'durationS' in s && s.durationS <= x.runSeconds)).toBe(true);
  });
  it('cues in order: "Warm-up", then "Run now" / "Walk now" alternating, one "Halfway" for the session, "Cool-down", done', () => {
    const x = planWeek(person(), startState(person())).sessions[0]!;
    const cues = cuesOf(sessionWorkout(x));
    const texts = cues.map(c => c.text);
    const c = coachRules.wording.cues;
    expect(texts[0]).toBe(c['warm-up']);
    expect(texts.filter(t => t === c.halfway)).toHaveLength(1);
    expect(cues.find(q => q.text === c.halfway)!.at).toBe(x.minutes * 30);
    expect(texts.at(-1)).toBe(c.complete);
    expect(texts.at(-2)).toBe(c['cool-down']);
    const intervals = texts.filter(t => t === c.run || t === c.walk);
    intervals.forEach((t, i) => expect(t).toBe(i % 2 ? c.walk : c.run));
    // No per-step halfway and no "30 seconds" countdown in Coach sessions.
    expect(texts.some(t => /Thirty seconds|through this step/.test(t))).toBe(false);
    // The first run starts after the 5-minute warm-up.
    expect(cues.find(q => q.text === c.run)!.at).toBe(300);
  });
  it('a brisk walk is one walking step with the brisk-walk cue; a continuous run has warm-up and cool-down', () => {
    const walker = person({ goal: 'walk_more', level: 'walk_30' });
    const x = planWeek(walker, startState(walker)).sessions[0]!;
    const w = sessionWorkout(x);
    expect(w.steps).toEqual([{ type: 'walk', durationS: x.minutes * 60 }]);
    expect(cuesOf(w)[0]!.text).toBe(coachRules.wording.brisk);
    const runner = person({ goal: 'run_further', level: 'run_30', sessionMinutes: 60 });
    const r = planWeek(runner, startState(runner)).sessions[0]!;
    expect(r.kind).toBe('run');
    expect(sessionWorkout(r).steps.map(s => s.type)).toEqual(['warm-up', 'run', 'cool-down']);
  });
  it('older plans keep their own cues (no Coach wording leaks into First 5K)', async () => {
    const { first5K } = await import('../../src/training');
    const texts = cuesOf(first5K[0]![0]!).map(c => c.text);
    expect(texts).toContain('Settle into your run.');
    expect(texts).toContain('Halfway through this step.');
  });

  it('"Halfway" on the same second as a step change is said with it, never dropped', () => {
    const w: Workout = { steps: [{ type: 'warm-up', durationS: 60 }, { type: 'run', durationS: 60 }], cues: coachRules.wording.cues, halfway: 'session', countdown: false };
    const texts = cuesOf(w).map(c => c.text);
    expect(texts).toContain('Run now. Halfway.');
  });
});

describe('swaps for today (21-09 §2)', () => {
  const runner = person();
  const st = startState(runner);
  const week = planWeek(runner, st);
  it('"Walk instead today" on a running session: brisk walk, same length', () => {
    const x = week.sessions[0]!;
    expect(swapOptions(x, st, false)).toEqual(['walk']);
    const w = swapSession(runner, x, st, 'walk');
    expect(w).toMatchObject({ kind: 'walk', minutes: x.minutes, runSeconds: 0 });
  });
  it('"Run/walk instead today" only on a walking session, only at the current stage, never after a running day', () => {
    const fourDays = person({ days: 4 });
    const s4 = startState(fourDays);
    const easy = planWeek(fourDays, s4).sessions.find(x => x.easyDay)!;
    expect(easy).toBeTruthy();
    expect(swapOptions(easy, s4, true)).toEqual([]);
    expect(swapOptions(easy, s4, false)).toEqual(['walk_run']);
    const harder = swapSession(fourDays, easy, s4, 'walk_run');
    expect(harder.kind).toBe('walk_run');
    expect(harder.runSeconds).toBe(coachRules.stages[s4.stage]!.run);
    // Walkers (stage 0) are never offered running.
    const walker = person({ goal: 'walk_more', level: 'walk_30' });
    const ws = startState(walker);
    expect(swapOptions(planWeek(walker, ws).sessions[0]!, ws, false)).toEqual([]);
    // Paused plans offer nothing.
    expect(swapOptions(easy, { ...s4, status: 'paused' }, false)).toEqual([]);
  });
  it('an easier swap counts as done but never as a qualifying week', () => {
    const log: WeekLog = { done: 3, feels: ['manageable'], daysOff: 0 };
    expect(nextState(runner, st, log).notes).toEqual(['stageUp']);
    const swapped = nextState(runner, st, { ...log, easierSwaps: 1 });
    expect(swapped.notes).toEqual(['swapHold']);
    expect(swapped.state).toMatchObject({ stage: st.stage, length: st.length, qualifying: st.qualifying, week: 2 });
  });
});

describe('weight loss: walkers are offered easy running (21-09 §3)', () => {
  const walker = coachSamples.find(p => p.id === 'e')!.setup;
  it('never moved by itself: without an answer the walker keeps walking for 12 weeks', () => {
    expect(simulate(walker, 12).every(w => w.plan.stage === 0)).toBe(true);
  });
  it('offered after 2 qualifying weeks at 20+ minute walks; yes → stage 1 that week', () => {
    const weeks = simulate(walker, 12);
    const first = weeks.findIndex(w => w.plan.notes.includes('runOffer'));
    expect(first).toBeGreaterThan(0);
    for (const w of weeks.slice(0, first)) expect(w.plan.notes).not.toContain('runOffer');
    const yes = simulate(walker, 12, {}, coachRules, { runOffer: true });
    expect(yes[first]!.plan.stage).toBe(1);
    expect(yes[first]!.plan.notes).not.toContain('runOffer');
    expect(yes.slice(first).every(w => w.plan.stage >= 1)).toBe(true);
  });
  it('no → keeps walking and is asked again after 4 weeks', () => {
    let st = startState(walker);
    for (let i = 0; i < 20 && !runOfferDue(walker, st); i++) st = nextState(walker, st, { done: 4, feels: ['manageable'], daysOff: 0 }).state;
    expect(runOfferDue(walker, st)).toBe(true);
    const asked = st.week;
    st = answerRunOffer(st, false);
    expect(st).toMatchObject({ runChoice: 'no', askedWeek: asked, stage: 0 });
    const due: number[] = [];
    for (let i = 0; i < 6; i++) {
      st = nextState(walker, st, { done: 4, feels: ['manageable'], daysOff: 0 }).state;
      if (runOfferDue(walker, st)) due.push(st.week);
    }
    expect(due[0]).toBe(asked + coachRules.loseWeight.askAgainWeeks);
    expect(planWeek(walker, st).stage).toBe(0);
  });
  it('the rule is in coach_rules (trainer-adjustable) and only for the weight-loss goal', () => {
    expect(coachRules.loseWeight).toMatchObject({ walkersOfferWalkRun: true, offerAfterWeeks: 2, offerSessionMinutes: 20, askAgainWeeks: 4 });
    const walkMore = person({ goal: 'walk_more', level: 'walk_30' });
    expect(simulate(walkMore, 12).some(w => w.plan.notes.includes('runOffer'))).toBe(false);
  });
});

describe('D-9 (message 2026-12-21-12)', () => {
  it('emergency numbers confirmed; the pain message says "call 811 (or 990)"', () => {
    expect(coachRules.emergency).toEqual({ ambulance: '811', police: '999', fire: '990', confirmed: true });
    expect(coachRules.wording.pain).toContain('call 811 (or 990)');
  });
});
