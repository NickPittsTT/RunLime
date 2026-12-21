import { describe, expect, it } from 'vitest';
import { dateOf, day } from '../../src/training/calendar';
import { coachRules } from '../../src/training/coachRules';
import { carnival, easter, seasonContent, seasonOn, seasonWindows } from '../../src/training/seasons';

describe('seasons (message 2026-12-21-11 §8)', () => {
  it('uses the owner\'s table for 2027–2029, which agrees with Easter −48/−47/−46', () => {
    expect(carnival(2027)).toEqual({ carnivalMonday: '2027-02-08', carnivalTuesday: '2027-02-09', ashWednesday: '2027-02-10', easter: '2027-03-28' });
    expect(carnival(2028)).toEqual({ carnivalMonday: '2028-02-28', carnivalTuesday: '2028-02-29', ashWednesday: '2028-03-01', easter: '2028-04-16' });
    expect(carnival(2029)).toEqual({ carnivalMonday: '2029-02-12', carnivalTuesday: '2029-02-13', ashWednesday: '2029-02-14', easter: '2029-04-01' });
    for (const y of [2027, 2028, 2029]) {
      const e = day.parse(easter(y));
      expect(carnival(y)).toEqual({ carnivalMonday: dateOf(e - 48), carnivalTuesday: dateOf(e - 47), ashWednesday: dateOf(e - 46), easter: dateOf(e) });
    }
  });
  it('computes later years from Easter (known Easter dates)', () => {
    expect([2030, 2031, 2035, 2038, 2049].map(easter)).toEqual(['2030-04-21', '2031-04-13', '2035-03-25', '2038-04-25', '2049-04-18']);
    expect(carnival(2030)).toEqual({ carnivalMonday: '2030-03-04', carnivalTuesday: '2030-03-05', ashWednesday: '2030-03-06', easter: '2030-04-21' });
  });
  it('2028 leap day: Carnival Tuesday is 29 February, Carnival Ready ends that day and Lent Reset starts on 1 March', () => {
    expect(seasonOn('2028-02-29')).toMatchObject({ id: 'carnival-ready', to: '2028-02-29', daysLeft: 0 });
    expect(seasonOn('2028-03-01')).toMatchObject({ id: 'lent-reset', from: '2028-03-01' });
    expect(seasonOn('2028-02-28')!.daysLeft).toBe(1);
  });
  it('every day from 2027 to 2060 is in exactly one season, in order, with the fixed dates', () => {
    for (let d = day.parse('2027-01-01'); d <= day.parse('2060-12-31'); d++) {
      const iso = dateOf(d);
      const y = Number(iso.slice(0, 4));
      const hits = [...seasonWindows(y - 1), ...seasonWindows(y)].filter((w) => w.from <= iso && iso <= w.to);
      expect(hits.length, iso).toBe(1);
    }
    expect(seasonOn('2027-01-01')!.id).toBe('holiday-maintenance');
    expect(seasonOn('2027-01-02')!.id).toBe('carnival-ready');
    expect(seasonOn('2027-03-28')!.id).toBe('lent-reset');
    expect(seasonOn('2027-03-29')!.id).toBe('vacation-season');
    expect(seasonOn('2027-08-31')!.id).toBe('vacation-season');
    expect(seasonOn('2027-09-01')!.id).toBe('back-to-routine');
    expect(seasonOn('2027-10-31')!.id).toBe('back-to-routine');
    expect(seasonOn('2027-11-01')!.id).toBe('christmas-countdown');
    expect(seasonOn('2027-12-25')!.id).toBe('christmas-countdown');
    expect(seasonOn('2027-12-26')).toMatchObject({ id: 'holiday-maintenance', year: 2027, to: '2028-01-01' });
  });
  it('an admin override moves one season for one year only', () => {
    const o = [{ season: 'carnival-ready' as const, year: 2027, starts_on: '2027-01-10', ends_on: '2027-02-09' }];
    expect(seasonOn('2027-01-05', o)).toBeUndefined();
    expect(seasonOn('2027-01-10', o)).toMatchObject({ id: 'carnival-ready', overridden: true });
    expect(seasonOn('2028-01-05', o)).toMatchObject({ id: 'carnival-ready', overridden: false });
    expect(seasonOn('2027-01-05', [{ ...o[0]!, ends_on: '2027-01-01' }])!.overridden).toBe(false); // a backwards range is ignored
  });
  it('every season has content; the hot seasons have the hydration line (MR7-07); wording is positive', () => {
    for (const id of coachRules.seasons.order) {
      const c = seasonContent(id);
      expect(c.name.length).toBeGreaterThan(3);
      expect(c.exampleWeeks).toHaveLength(2);
      for (const text of [c.intro, c.focus]) expect(text).not.toMatch(/\b(burn|guilt|punish|bikini|beach body|fat)\b/i);
    }
    for (const id of ['carnival-ready', 'vacation-season'] as const) expect(seasonContent(id).hydration).toMatch(/water/i);
  });
});

describe('season overrides from settings', () => {
  it('keeps valid entries and drops the rest (as the database check does)', async () => {
    const { parseSeasonOverrides } = await import('../../src/training/seasons');
    const ok = { season: 'lent-reset', year: 2027, starts_on: '2027-02-10', ends_on: '2027-03-28' };
    expect(parseSeasonOverrides([ok, { ...ok, season: 'nope' }, { ...ok, ends_on: '2027-02-01' }, { ...ok, starts_on: '2027-02-30' }, { ...ok, year: 2028 }, null, 'x'])).toEqual([ok]);
    expect(parseSeasonOverrides('[]')).toEqual([]);
    expect(parseSeasonOverrides(undefined)).toEqual([]);
  });
});
