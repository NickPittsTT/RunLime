/**
 * Seasons (message 2026-12-21-11 §8): Carnival Ready (2 Jan → Carnival Tuesday), Lent Reset (Ash Wednesday → Easter
 * Sunday), Vacation Season (Easter Monday → 31 Aug), Back to Routine (1 Sep–31 Oct), Christmas Countdown
 * (1 Nov–25 Dec) and the holiday maintenance week (26 Dec–1 Jan). Dates from coach_rules.seasons: the owner's table for
 * 2027–2029, Easter −48/−47/−46 from 2030. An admin override (coach_season_overrides) replaces one season's dates for
 * one year. Personal and opt-in; nothing here is ever on a board. Pure TypeScript (Android, iOS and web alike).
 */
import { dateOf, day } from './calendar';
import { coachRules, type CoachRules } from './coachRules';
import { coachLibrary } from './content/library';

export type SeasonId = CoachRules['seasons']['order'][number];
export interface SeasonOverride { season: SeasonId; year: number; starts_on: string; ends_on: string }
export interface SeasonWindow { id: SeasonId; year: number; from: string; to: string; overridden: boolean }

/** Easter Sunday (Gregorian, anonymous algorithm) as an ISO date. */
export function easter(year: number): string {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), dayOf = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, '0')}-${String(dayOf).padStart(2, '0')}`;
}

/** Carnival Monday and Tuesday, Ash Wednesday and Easter for a year: the owner's table where it has the year. */
export function carnival(year: number, r: CoachRules = coachRules) {
  const t = (r.seasons.table as Record<number, { carnivalMonday: string; carnivalTuesday: string; ashWednesday: string; easter: string }>)[year];
  if (t) return t;
  const e = day.parse(easter(year));
  const o = r.seasons.easterOffsets;
  return { carnivalMonday: dateOf(e + o.carnivalMonday), carnivalTuesday: dateOf(e + o.carnivalTuesday), ashWednesday: dateOf(e + o.ashWednesday), easter: dateOf(e) };
}

/** The six seasons that start in `year` (the holiday week starts on 26 December and runs into the next year). */
export function seasonWindows(year: number, overrides: SeasonOverride[] = [], r: CoachRules = coachRules): SeasonWindow[] {
  const c = carnival(year, r);
  const f = r.seasons.fixed;
  const on = (md: string, y = year) => `${y}-${md}`;
  const base: Omit<SeasonWindow, 'overridden'>[] = [
    { id: 'carnival-ready', year, from: on(f.carnivalReadyFrom), to: c.carnivalTuesday },
    { id: 'lent-reset', year, from: c.ashWednesday, to: c.easter },
    { id: 'vacation-season', year, from: dateOf(day.parse(c.easter) + 1), to: on(f.vacationTo) },
    { id: 'back-to-routine', year, from: on(f.routineFrom), to: on(f.routineTo) },
    { id: 'christmas-countdown', year, from: on(f.christmasFrom), to: on(f.christmasTo) },
    { id: 'holiday-maintenance', year, from: on(f.holidayFrom), to: on(f.holidayTo, year + 1) },
  ];
  return base.map((w) => {
    const o = overrides.find((x) => x.season === w.id && x.year === year && x.ends_on >= x.starts_on);
    return o ? { ...w, from: o.starts_on, to: o.ends_on, overridden: true } : { ...w, overridden: false };
  });
}

/** The season on a date (or undefined between seasons, e.g. the gap after Carnival when an override moves a date). */
export function seasonOn(iso: string, overrides: SeasonOverride[] = [], r: CoachRules = coachRules): (SeasonWindow & { daysLeft: number }) | undefined {
  const year = Number(iso.slice(0, 4));
  const w = [...seasonWindows(year - 1, overrides, r), ...seasonWindows(year, overrides, r)].find((x) => x.from <= iso && iso <= x.to);
  return w && { ...w, daysLeft: day.parse(w.to) - day.parse(iso) };
}

/** The season's content (name, intro, focus, hydration for the hot seasons, two example weeks) from the library. */
export function seasonContent(id: SeasonId) {
  return coachLibrary().seasons.find((s) => s.id === id)!;
}

/** The admin overrides from the public setting `coach.season_overrides`; entries that are not valid are ignored. */
export function parseSeasonOverrides(value: unknown, r: CoachRules = coachRules): SeasonOverride[] {
  if (!Array.isArray(value)) return [];
  const ids = r.seasons.order as readonly string[];
  const iso = (s: unknown): s is string => { const d = day.safeParse(s); return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && d.success && dateOf(d.data) === s; };
  return value.filter((x): x is SeasonOverride => !!x && typeof x === 'object'
    && ids.includes((x as SeasonOverride).season) && Number.isInteger((x as SeasonOverride).year)
    && iso((x as SeasonOverride).starts_on) && iso((x as SeasonOverride).ends_on)
    && (x as SeasonOverride).ends_on >= (x as SeasonOverride).starts_on && (x as SeasonOverride).starts_on.startsWith(String((x as SeasonOverride).year)));
}
