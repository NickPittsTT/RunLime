import { describe, expect, it } from 'vitest';
import { dateOf, day } from '../../src/training/calendar';
import { coachRules } from '../../src/training/coachRules';
import { eventChange, eventPlan, eventWorkout, redate, type EventAbility, type EventDistance, type EventPlan } from '../../src/training/eventPlan';
import { nextCue } from '../../src/training/workouts';

const e = coachRules.event;
const DISTANCES = Object.keys(e.distances) as EventDistance[];
const ABILITIES = [...e.abilities] as EventAbility[];
const TODAY = '2027-01-06'; // a Wednesday
const plus = (iso: string, n: number) => dateOf(day.parse(iso) + n);
const HARD = new Set(['hard', 'race-pace', 'tune-up', 'race']);

function check(p: EventPlan) {
  const all = p.weeks.flatMap((w) => w.sessions.map((s) => ({ ...s, week: w })));
  const byDay = new Map<number, typeof all>();
  for (const s of all) byDay.set(day.parse(s.date), [...(byDay.get(day.parse(s.date)) ?? []), s]);
  // One session a day at most (strength never on a running day).
  for (const [d, xs] of byDay) expect(xs.length, `${dateOf(d)} ${xs.map((x) => x.kind)}`).toBe(1);
  // The race is on the race date; nothing but recovery walks after it.
  expect(all.filter((s) => s.kind === 'race').map((s) => s.date)).toEqual([p.input.raceDate]);
  for (const s of all) if (s.date > p.input.raceDate) expect(s.kind).toBe('recovery');
  for (const s of all) expect(s.date >= p.input.today).toBe(true);
  // Never two hard days in a row; never a hard day before the long run; nothing the day before the race.
  for (const s of all) {
    const next = byDay.get(day.parse(s.date) + 1)?.[0];
    if (HARD.has(s.kind) && next) expect(HARD.has(next.kind), `${s.date} ${s.kind} → ${next.kind}`).toBe(false);
    if ((s.kind === 'hard' || s.kind === 'race-pace') && next) expect(next.kind).not.toBe('long');
  }
  expect(byDay.get(day.parse(p.input.raceDate) - 1)).toBeUndefined();
  const walkRun = (e.walkRun[p.input.ability as keyof typeof e.walkRun] as readonly string[] | undefined)?.includes(p.input.distance) ?? false;
  const strong = (e.strongAbilities as readonly string[]).includes(p.input.ability);
  let last: { minutes: number; index: number } | undefined;
  for (const w of p.weeks) {
    // FA-03: the minutes shown are what the sessions add up to, and never more than the rules allow this week.
    const outings = w.sessions.filter((s) => s.kind !== 'strength');
    expect(w.minutes).toBe(outings.reduce((t, s) => t + s.minutes, 0));
    if (w.phase !== 'recovery' && !outings.some((s) => s.kind === 'recovery')) expect(w.minutes, `${JSON.stringify(p.input)} week ${w.index} ${w.phase}`).toBeLessThanOrEqual(w.budget);
    // Running days never exceed the choice; strength is at most one more date.
    if (w.phase !== 'recovery' && w.phase !== 'race' && !p.input.tuneUps?.length) expect(outings.length).toBeLessThanOrEqual(p.input.days);
    expect(w.sessions.length - outings.length).toBeLessThanOrEqual(1);
    const hard = w.sessions.filter((s) => s.kind === 'hard' || s.kind === 'race-pace');
    const weekNo = p.input.weeksDone + w.index;
    expect(hard.length).toBeLessThanOrEqual(strong && weekNo >= e.strongSecondFromWeek ? 2 : 1);
    if (w.phase === 'base' || w.lighter || walkRun || w.phase === 'race' || w.phase === 'recovery') expect(hard).toHaveLength(0);
    // At least one full rest day in every complete week.
    if (w.from >= p.input.today && w.phase !== 'race') expect(new Set(w.sessions.map((s) => s.date)).size).toBeLessThanOrEqual(6);
    for (const s of w.sessions) if (s.kind === 'easy' || s.kind === 'long') expect(s.walkRun !== undefined).toBe(walkRun);
    if (!['base', 'build', 'peak'].includes(w.phase) || w.lighter) continue;
    if (last !== undefined) expect(w.budget).toBeLessThanOrEqual(Math.round(last.minutes * (1 + e.growth) ** (w.index - last.index)) + 2);
    last = { minutes: w.budget, index: w.index };
  }
  // Back-to-back only in advanced/expert marathon plans (CX-33).
  const b2b = all.some((s) => s.kind === 'back-to-back');
  if (b2b) expect([p.input.distance, strong]).toEqual(['marathon', true]);
}

describe('train for an event (message 2026-12-21-11 §5)', () => {
  it('every distance, ability, 3–6 days and lead time from 1 day to 30 weeks gets a plan that keeps every rule (never refuses)', () => {
    let plans = 0;
    for (const distance of DISTANCES) for (const ability of ABILITIES) for (const days of [3, 4, 5, 6]) for (const lead of [1, 9, 20, 45, 90, 140, 210]) {
      check(eventPlan({ today: TODAY, raceDate: plus(TODAY, lead), distance, ability, days }));
      plans++;
    }
    expect(plans).toBe(5 * 5 * 4 * 7);
  }, 60_000); // 700 generated plans (about 1.6 s here; CI runners are about 5 times slower)

  it('phases run Base → Build → Peak → Taper → Race week → recovery, in that order', () => {
    const order = ['base', 'build', 'peak', 'taper', 'race', 'recovery'];
    for (const distance of DISTANCES) {
      const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance, ability: 'intermediate', days: 4 });
      const phases = p.weeks.map((w) => w.phase);
      expect(phases.map((x) => order.indexOf(x))).toEqual([...phases.map((x) => order.indexOf(x))].sort((a, b) => a - b));
      for (const ph of ['base', 'build', 'peak', 'race']) expect(phases, `${distance} ${ph}`).toContain(ph);
      if (distance !== '5k') expect(phases).toContain('taper');
      expect(p.weeks.flatMap((w) => w.sessions).some((s) => s.kind === 'recovery')).toBe(true);
    }
  });

  it('tapers last 7, 10, 10, 14 and 21 days: 1, 2, 2, 2 and 3 weeks including race week, each lighter than the peak', () => {
    const want: Record<EventDistance, number> = { '5k': 1, '10k': 2, '15k': 2, half: 2, marathon: 3 };
    for (const distance of DISTANCES) {
      expect(e.distances[distance].taperDays).toBe({ '5k': 7, '10k': 10, '15k': 10, half: 14, marathon: 21 }[distance]);
      const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 150), distance, ability: 'advanced', days: 5 });
      const taper = p.weeks.filter((w) => w.phase === 'taper' || w.phase === 'race');
      expect(taper).toHaveLength(want[distance]);
      const peak = Math.max(...p.weeks.filter((w) => w.phase === 'peak').map((w) => w.minutes));
      for (const w of taper) expect(w.minutes).toBeLessThan(peak);
    }
  });

  it('every 4th week is about 20 % lighter, with no harder run', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 180), distance: 'half', ability: 'intermediate', days: 5 });
    const lighter = p.weeks.filter((w) => w.lighter);
    expect(lighter.map((w) => w.index)).toEqual(p.weeks.filter((w) => w.index % 4 === 0 && ['base', 'build', 'peak'].includes(w.phase)).map((w) => w.index));
    for (const w of lighter) {
      const before = p.weeks[w.index - 2]!;
      expect(w.minutes).toBeLessThanOrEqual(w.budget);
      expect(w.budget).toBeLessThanOrEqual(Math.round(before.budget * 1.08 * 0.8) + 1);
      expect(w.notes).toContain(coachRules.wording.lighterWeek);
    }
  });

  it('beginners walk-run every distance; novices walk-run the half and the marathon; walk-run plans have no harder runs', () => {
    for (const distance of DISTANCES) {
      const b = eventPlan({ today: TODAY, raceDate: plus(TODAY, 120), distance, ability: 'beginner', days: 3 });
      expect(b.weeks.flatMap((w) => w.sessions).filter((s) => s.kind === 'easy' || s.kind === 'long').every((s) => s.walkRun! >= 1)).toBe(true);
      const n = eventPlan({ today: TODAY, raceDate: plus(TODAY, 120), distance, ability: 'novice', days: 3 });
      const walks = n.weeks.flatMap((w) => w.sessions).some((s) => s.walkRun !== undefined);
      expect(walks).toBe(distance === 'half' || distance === 'marathon');
    }
  });

  it('advanced and expert get a second harder run from week 9; others never more than one', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 180), distance: '10k', ability: 'expert', days: 6 });
    const twos = p.weeks.filter((w) => w.sessions.filter((s) => s.kind === 'hard' || s.kind === 'race-pace').length === 2);
    expect(twos.length).toBeGreaterThan(0);
    expect(twos.every((w) => w.index >= 9)).toBe(true);
    const q = eventPlan({ today: TODAY, raceDate: plus(TODAY, 180), distance: '10k', ability: 'intermediate', days: 6 });
    expect(q.weeks.every((w) => w.sessions.filter((s) => s.kind === 'hard' || s.kind === 'race-pace').length <= 1)).toBe(true);
  });

  it('a race that is very close still gets a plan, marked as a short build; a past date is refused', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 5), distance: 'half', ability: 'novice', days: 3 });
    expect(p.short).toBe(true);
    expect(p.notes).toContain(coachRules.wording.eventShortBuild);
    expect(p.weeks.find((w) => w.phase === 'race')!.sessions.some((s) => s.kind === 'race' && s.date === p.input.raceDate)).toBe(true);
    expect(() => eventPlan({ today: TODAY, raceDate: plus(TODAY, -1), distance: '5k', ability: 'novice', days: 3 })).toThrow();
  });

  it('a goal time gives race pace (time ÷ distance), used only in race-pace sessions in the peak and taper; silly goals are ignored', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '10k', ability: 'advanced', days: 5, goalTimeS: 50 * 60 });
    expect(p.goalPaceSPerKm).toBe(300);
    expect(p.notes.some((n) => n.includes('Goal time 50:00') && n.includes('5:00 a km'))).toBe(true);
    const rp = p.weeks.flatMap((w) => w.sessions.filter((s) => s.kind === 'race-pace').map(() => w.phase));
    expect(rp.length).toBeGreaterThan(0);
    expect(rp.every((ph) => ph === 'peak' || ph === 'taper')).toBe(true);
    expect(eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '10k', ability: 'advanced', days: 5, goalTimeS: 600 }).goalPaceSPerKm).toBeUndefined();
    const h = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: 'half', ability: 'intermediate', days: 4, goalTimeS: 2 * 3600 + 5 * 60 });
    expect(h.notes.some((n) => n.includes('Goal time 2:05:00'))).toBe(true);
  });

  it('tune-up races: rest the day before and after, no harder run that week; one too close to the race is left out with a note', () => {
    const race = plus(TODAY, 140);
    const tune = plus(TODAY, 60);
    const p = eventPlan({ today: TODAY, raceDate: race, distance: 'half', ability: 'intermediate', days: 5, tuneUps: [{ date: tune, distance: '10k' }, { date: plus(race, -5), distance: '5k' }] });
    const all = p.weeks.flatMap((w) => w.sessions);
    expect(all.find((s) => s.date === tune)!.kind).toBe('tune-up');
    expect(all.find((s) => s.date === plus(tune, -1))).toBeUndefined();
    expect(all.find((s) => s.date === plus(tune, 1))).toBeUndefined();
    const week = p.weeks.find((w) => w.sessions.some((s) => s.date === tune))!;
    expect(week.sessions.some((s) => s.kind === 'hard' || s.kind === 'race-pace')).toBe(false);
    expect(all.some((s) => s.date === plus(race, -5) && s.kind === 'tune-up')).toBe(false);
    expect(p.notes.some((n) => n.includes('too close'))).toBe(true);
  });

  it('after the race: a recovery week of easy walks, then the plan ends ("What\'s next?")', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 100), distance: 'marathon', ability: 'intermediate', days: 4 });
    expect(p.recoveryUntil).toBe(plus(p.input.raceDate, 14));
    const rec = p.weeks.flatMap((w) => w.sessions).filter((s) => s.date > p.input.raceDate);
    expect(rec.length).toBeGreaterThan(0);
    expect(rec.every((s) => s.kind === 'recovery' && s.module === 'easy-walk')).toBe(true);
    expect(rec.every((s) => s.date <= p.recoveryUntil && s.date >= plus(p.input.raceDate, 2))).toBe(true);
  });

  it('the 2028 leap day: a race on 29 February is planned to the day', () => {
    const p = eventPlan({ today: '2028-01-03', raceDate: '2028-02-29', distance: '10k', ability: 'novice', days: 4 });
    expect(p.weeks.flatMap((w) => w.sessions).find((s) => s.kind === 'race')!.date).toBe('2028-02-29');
    check(p);
  });
});

describe('postponed or cancelled races (21-11 §5)', () => {
  const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 120), distance: 'half', ability: 'intermediate', days: 4 });
  it('a new date re-dates the plan; postponed without a date waits; cancelled ends it', () => {
    expect(eventChange(p.input, { date: p.input.raceDate, status: 'scheduled' })).toEqual({ action: 'none' });
    const moved = eventChange(p.input, { date: plus(p.input.raceDate, 28), status: 'postponed' });
    expect(moved).toEqual({ action: 'redate', raceDate: plus(p.input.raceDate, 28) });
    expect(eventChange(p.input, { date: p.input.raceDate, status: 'postponed' })).toEqual({ action: 'none' }); // re-dated already
    expect(eventChange(p.input, { date: null, status: 'postponed' })).toEqual({ action: 'pause', message: coachRules.wording.eventPostponed });
    expect(eventChange(p.input, { date: p.input.raceDate, status: 'cancelled' })).toEqual({ action: 'end' });
  });
  it('re-dating keeps the weeks already trained (so the week-9 rule and lighter weeks carry on) and plans to the new date', () => {
    const later = redate(p, plus(p.input.raceDate, 28), plus(TODAY, 35));
    expect(later.input.weeksDone).toBe(5);
    expect(later.weeks.flatMap((w) => w.sessions).find((s) => s.kind === 'race')!.date).toBe(plus(p.input.raceDate, 28));
    expect(later.weeks[0]!.from <= plus(TODAY, 35)).toBe(true);
    check(later);
  });
});

describe('a re-dated plan goes on from where the person is (owner, 26 Dec 2026)', () => {
  const abilities = coachRules.event.abilities;
  it.each(abilities)('%s: this week keeps its minutes, the next grows by at most 8 %, and never past the peak', (ability) => {
    for (const distance of ['5k', '10k', 'half', 'marathon'] as const) for (const move of [-14, 28, 70]) {
      const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance, ability, days: 4 });
      const now = plus(TODAY, 52); // week 8
      const week = p.weeks.filter((x) => x.from <= now).at(-1)!;
      const next = redate(p, plus(p.input.raceDate, move), now);
      expect(next.weeks[0]!.from).toBe(week.from);
      expect(next.weeks[0]!.reached).toBe(week.reached);
      expect(next.weeks[0]!.reached).toBeGreaterThan(p.weeks[0]!.reached);
      expect(next.weeks[0]!.lighter || next.weeks[0]!.phase === 'taper' ? 0 : next.weeks[0]!.budget).toBe(next.weeks[0]!.lighter || next.weeks[0]!.phase === 'taper' ? 0 : week.reached);
      const training = next.weeks.filter((x) => x.phase !== 'recovery');
      training.slice(1).forEach((x, i) => {
        expect(x.reached).toBeGreaterThanOrEqual(training[i]!.reached);
        expect(x.reached).toBeLessThanOrEqual(Math.min(coachRules.event.peakMinutes[distance][ability], Math.round(training[i]!.reached * (1 + coachRules.event.growth))));
      });
      check(next);
    }
  });
  it('walk-run goes on from the stage that was reached, up to the last stage', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '10k', ability: 'beginner', days: 3 });
    const now = plus(TODAY, 70);
    const was = p.weeks.filter((x) => x.from <= now).at(-1)!.walkRun!;
    expect(was).toBeGreaterThan(3);
    const stages = redate(p, plus(p.input.raceDate, 28), now).weeks.filter((x) => x.phase !== 'recovery').map((x) => x.walkRun!);
    expect(stages[0]).toBe(was);
    expect(stages.at(-1)).toBe(10);
    stages.slice(1).forEach((x, i) => expect(x).toBeGreaterThanOrEqual(stages[i]!));
  });
  it('after waiting it goes on from the week in which it stopped, not from the weeks that passed', () => {
    const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '10k', ability: 'novice', days: 4 });
    const stop = plus(TODAY, 21);
    const week = p.weeks.filter((x) => x.from < stop).at(-1)!;
    expect(redate(p, plus(p.input.raceDate, 60), plus(TODAY, 77), coachRules, stop).weeks[0]!.reached).toBe(week.reached);
  });
});

describe('guided workout for an event session', () => {
  const p = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '10k', ability: 'intermediate', days: 4 });
  const all = p.weeks.flatMap((w) => w.sessions).filter((s) => s.minutes > 0 && s.kind !== 'strength');
  it('adds up to the session minutes, with a 5-minute walk either side', () => {
    for (const s of all) {
      const w = eventWorkout(s);
      expect(w.steps.reduce((t, x) => t + ('durationS' in x ? x.durationS : 0), 0), `${s.date} ${s.kind}`).toBe(s.minutes * 60);
      expect(w.steps[0]!.type).toBe('warm-up');
      expect(w.steps.at(-1)!.type).toBe('cool-down');
    }
  });
  it('harder runs carry the library\'s spoken cues; walk-run sessions alternate run and walk', () => {
    const hard = all.find((s) => s.kind === 'hard')!;
    expect(eventWorkout(hard).steps.some((x) => x.type === 'fast' && x.cue)).toBe(true);
    const b = eventPlan({ today: TODAY, raceDate: plus(TODAY, 140), distance: '5k', ability: 'beginner', days: 3 });
    const wr = b.weeks[1]!.sessions.find((s) => s.walkRun)!;
    const types = eventWorkout(wr).steps.map((x) => x.type);
    expect(types).toContain('run');
    expect(types).toContain('walk');
  });
});

describe('calendar races', () => {
  it('maps race distances to plan distances (±0.3 km) and reads a race\'s live state in TT time', async () => {
    const { eventDistanceFor, liveRace } = await import('../../src/training/eventPlan');
    expect([5, 10, 15, 21.1, 21.0975, 42.195, 7, 3].map((k) => eventDistanceFor(k))).toEqual(['5k', '10k', '15k', 'half', 'half', 'marathon', undefined, undefined]);
    // 11 pm in Trinidad on 12 June is already 13 June in UTC: the TT date counts.
    expect(liveRace({ starts_at: '2027-06-13T03:00:00Z', status: 'published' })).toEqual({ date: '2027-06-12', status: 'scheduled' });
    expect(liveRace({ starts_at: '2027-07-04T10:00:00Z', original_starts_at: '2027-06-13T10:00:00Z', status: 'postponed' })).toEqual({ date: '2027-07-04', status: 'postponed' });
    expect(liveRace({ starts_at: '2027-06-13T10:00:00Z', original_starts_at: null, status: 'postponed' })).toEqual({ date: null, status: 'postponed' });
    expect(liveRace({ starts_at: '2027-06-13T10:00:00Z', status: 'cancelled' }).status).toBe('cancelled');
  });
});

describe('FA-02: a recovery walk is a walk in every step', () => {
  it('no running step, cue or label in any recovery session, for every distance, ability and number of days', () => {
    let seen = 0;
    const played = new Set<string>(); // the cues depend only on the steps: play each different workout once
    for (const distance of Object.keys(coachRules.event.distances) as EventDistance[])
      for (const ability of coachRules.event.abilities)
        for (const days of [3, 4, 5, 6]) {
          const plan = eventPlan({ today: '2027-01-04', raceDate: '2027-06-20', distance, ability, days });
          for (const x of plan.weeks.flatMap((k) => k.sessions).filter((s) => s.kind === 'recovery')) {
            const workout = eventWorkout(x);
            seen++;
            expect(workout.steps.every((s) => ['warm-up', 'walk', 'cool-down'].includes(s.type))).toBe(true);
            const key = JSON.stringify(workout);
            if (played.has(key)) continue;
            played.add(key);
            let run = nextCue(workout, 0, 0);
            const said = run.cues.map((c) => c.text);
            for (let t = 10; t <= x.minutes * 60; t += 10) { run = nextCue(run.workout, t, t); said.push(...run.cues.map((c) => c.text)); }
            expect(said.join(' ')).not.toMatch(/\brun/i);
            expect(said.at(-1)).toBe(coachRules.wording.cues.complete);
          }
        }
    expect(seen).toBeGreaterThan(300);
  });
});

describe('FA-03: the minutes and days shown are what the plan asks for', () => {
  const beginner = (days: number, distance: EventDistance) => eventPlan({ today: '2027-01-04', raceDate: '2027-06-20', distance, ability: 'beginner', days } as Parameters<typeof eventPlan>[0]).weeks[0]!;
  it('a beginner marathon on 6 days: not 107 minutes under a headline of 75, but fewer outings that fit, and the reason', () => {
    const w = beginner(6, 'marathon');
    const outings = w.sessions.filter((s) => s.kind !== 'strength');
    expect(w.minutes).toBeLessThanOrEqual(75);
    expect(outings.reduce((t, s) => t + s.minutes, 0)).toBe(w.minutes);
    expect(outings.every((s) => s.minutes >= e.minSessionMinutes)).toBe(true);
    expect(w.notes).toContain(coachRules.wording.eventFewerDays);
  });
  it('a beginner 5 km on 3 days: three outings, and the one extra date is the strength circuit', () => {
    const w = beginner(3, '5k');
    expect(w.sessions.filter((s) => s.kind !== 'strength')).toHaveLength(3);
    expect(w.sessions.filter((s) => s.kind === 'strength')).toHaveLength(1);
    expect(w.notes).not.toContain(coachRules.wording.eventFewerDays);
  });
});
