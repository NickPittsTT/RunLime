import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { backgroundNotice, coachRules, eventPlan, eventSwapSession, indoorEventSessions, morningTexts, type Hourly } from '../../src/training';

// MR7-09 (owner message 2026-12-21-19): the background step reading follows the same rain rule in Kotlin. These cases
// are generated from the TypeScript rule; scripts/check-rain-rule.sh runs the Kotlin file on the same list.
const FILE = join(__dirname, 'fixtures', 'rain-rule.txt');
const DAY = '2027-07-05';
type Case = { now: number; train: number | null; hours: (readonly [number, number | null, number | null, number | null])[] };
const toHourly = (c: Case): Hourly => ({
  time: c.hours.map(([h]) => `${DAY}T${String(h).padStart(2, '0')}:00`), precipitation_probability: c.hours.map((x) => x[1]),
  weather_code: c.hours.map((x) => x[2]), lightning_potential: c.hours.map((x) => x[3]),
});
/** A small fixed-seed generator: the same list every run. */
function cases(): Case[] {
  let seed = 20261221;
  const next = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
  const rain = [10, 59, 60, 61, 95, null]; const code = [1, 80, 2, 3, 61, 1, 2, null, 80, 3, 1, 2, 3, 80, 95, 96, 99];
  return Array.from({ length: 400 }, () => ({
    now: 5 + next(7), train: [null, 6, 12, 16, 18][next(5)]!,
    hours: Array.from({ length: 24 }, (_, h) => [h, next(4) ? 10 : rain[next(6)]!, next(6) ? 1 : code[next(17)]!, next(40) ? null : next(2)] as const),
  }));
}
const line = (c: Case) => [DAY, c.now, c.train ?? '-', backgroundNotice(toHourly(c), DAY, c.now, c.train) ?? '-', c.hours.map((x) => x.map((v) => v ?? '').join(':')).join(',')].join(' ');

describe('MR7-09: rain rule for the background reading', () => {
  it('the shared cases for the Kotlin check are up to date and cover every answer', () => {
    const text = cases().map(line).join('\n') + '\n';
    if (process.env.UPDATE_RAIN_CASES || !existsSync(FILE)) writeFileSync(FILE, text);
    expect(readFileSync(FILE, 'utf8')).toBe(text);
    const answers = cases().map((c) => line(c).split(' ')[3]);
    for (const a of ['-', 'thunder', 'afternoon', 'later']) expect(answers.filter((x) => x === a).length).toBeGreaterThan(20);
  });
  it('hours already past are ignored; noon or later says "this afternoon"', () => {
    const at = (h: number, rain: number) => toHourly({ now: 0, train: null, hours: [[h, rain, 1, null]] });
    expect(backgroundNotice(at(7, 80), DAY, 6, null)).toBe('later');
    expect(backgroundNotice(at(7, 80), DAY, 8, null)).toBeNull();
    expect(backgroundNotice(at(12, 60), DAY, 8, null)).toBe('afternoon');
  });
  it('the texts name no training details (lock screen)', () => {
    for (const t of Object.values(morningTexts())) expect(t).not.toMatch(/\d|km\b|pace|session/i);
  });
});

describe('W-2 (owner message 2026-12-21-18): race-plan days', () => {
  it('race day and tune-up races never move indoors; easy, long and hard runs, strength and recovery walks do', () => {
    const plan = eventPlan({ today: '2027-05-03', raceDate: '2027-08-15', distance: '10k', ability: 'advanced', days: 5, tuneUps: [{ date: '2027-07-04', distance: '5k' }] }, coachRules);
    const all = plan.weeks.flatMap((w) => w.sessions);
    const dates = new Set(indoorEventSessions(plan).map((x) => x.date));
    expect(all.some((x) => x.kind === 'tune-up')).toBe(true);
    for (const x of all) expect(dates.has(x.date)).toBe(x.kind !== 'race' && x.kind !== 'tune-up' && x.minutes > 0);
    const kinds = Object.fromEntries(all.map((x) => [x.kind, eventSwapSession(x)]));
    expect(kinds.hard).toMatchObject({ kind: 'run', hard: true });
    expect(kinds.easy).toMatchObject({ kind: 'run', hard: false });
    expect(kinds.recovery).toMatchObject({ kind: 'walk' });
    expect(kinds.strength).toMatchObject({ kind: 'strength' });
  });
  it('beginners’ walk-run days stay walk-run (level 1 indoor options only)', () => {
    const plan = eventPlan({ today: '2027-05-03', raceDate: '2027-08-15', distance: '5k', ability: 'beginner', days: 3 });
    expect(eventSwapSession(plan.weeks[0]!.sessions.find((x) => x.kind === 'easy')!)?.kind).toBe('walk_run');
  });
});
