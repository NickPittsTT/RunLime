/**
 * After 6 months and long-term extras (message 2026-12-21-11 §7 and §9): the look-back reviews, "What's next?", the
 * maintenance nudge, the yearly review and the monthly challenges. Pure functions over a person's own outings on their
 * own phone. Rules and wording come from coach_rules; challenge texts and review headings from the content library.
 *  - The yearly review holds no weight, calories or body data, because it can be shared.
 *  - "Ready for a …" uses measured runs only, never a finished programme, and never the marathon (CX-34).
 *  - Challenges count this month's own outings; they never reach a board or a badge.
 */
import { dateOf, day } from './calendar';
import { coachRules, type CoachGoal, type CoachRules } from './coachRules';
import { activeDays, coachLibrary, type Outing } from './content/library';
import type { EventDistance } from './eventPlan';

type Challenge = ReturnType<typeof coachLibrary>['challenges'][number];
export type Programme = ReturnType<typeof coachLibrary>['programmes'][number];

const uniq = (o: Outing[]) => [...new Map(o.map((x) => [x.id, x])).values()];
const on = (o: Outing) => day.parse(o.startedAt);
const sum = (o: Outing[], f: (x: Outing) => number) => o.reduce((t, x) => t + f(x), 0);
const tenth = (n: number) => Math.round(n * 10) / 10;
const monday = (d: number) => d - (((d + 3) % 7) + 7) % 7;

/** Active minutes of `n` whole weeks, oldest first; the last one ends the day before `from` + 7 × n. */
export function weeklyActive(outings: Outing[], from: number, n: number): number[] {
  const weeks = new Array<number>(Math.max(0, n)).fill(0);
  for (const o of uniq(outings)) {
    const i = Math.floor((on(o) - from) / 7);
    if (i >= 0 && i < weeks.length) weeks[i]! += o.minutes;
  }
  return weeks.map(Math.round);
}

export interface Review {
  from: string;
  to: string;
  /** Average active minutes a week at the start and lately. */
  minutesBefore: number;
  minutesNow: number;
  sessions: number;
  activeDays: number;
  totalMinutes: number;
  km: number;
  longestWalk?: { minutes: number; km: number };
  longestRun?: { minutes: number; km: number };
}
const longest = (o: Outing[], kind: Outing['kind']) => {
  const best = o.filter((x) => x.kind === kind).sort((a, b) => b.minutes - a.minutes)[0];
  return best && { minutes: Math.round(best.minutes), km: tenth(best.km) };
};
/** Look back over [from, to] (TT dates, both included). */
export function lookBack(outings: Outing[], from: string, to: string, r: CoachRules = coachRules): Review {
  const a = day.parse(from);
  const b = day.parse(to);
  const inside = uniq(outings).filter((o) => on(o) >= a && on(o) <= b);
  const weeks = Math.max(1, Math.min(r.journey.compareWeeks, Math.floor((b - a + 1) / 14) || 1));
  const avg = (start: number) => Math.round(sum(inside.filter((o) => on(o) >= start && on(o) < start + weeks * 7), (x) => x.minutes) / weeks);
  const run = longest(inside, 'run');
  const walk = longest(inside, 'walk');
  return {
    from, to, minutesBefore: avg(a), minutesNow: avg(b - weeks * 7 + 1), sessions: inside.length, activeDays: activeDays(inside),
    totalMinutes: Math.round(sum(inside, (x) => x.minutes)), km: tenth(sum(inside, (x) => x.km)),
    ...(walk ? { longestWalk: walk } : {}), ...(run ? { longestRun: run } : {}),
  };
}
/** Weight entries as a trend: first and latest. Shown only to the person; never part of anything shared. */
export function weightTrend(entries: Record<string, number>): { first: { date: string; kg: number }; last: { date: string; kg: number } } | undefined {
  const list = Object.entries(entries).sort(([x], [y]) => (x < y ? -1 : 1)).map(([date, kg]) => ({ date, kg }));
  return list.length > 1 ? { first: list[0]!, last: list.at(-1)! } : undefined;
}

// ---------------------------------------------------------------- What's next?
/** The longest event the person's own recent runs already support (never the marathon), or undefined. */
export function readyDistance(outings: Outing[], today: string, r: CoachRules = coachRules): Exclude<EventDistance, 'marathon'> | undefined {
  const since = day.parse(today) - r.journey.readyWeeks * 7;
  const best = Math.max(0, ...uniq(outings).filter((o) => o.kind === 'run' && on(o) > since && on(o) <= day.parse(today)).map((o) => o.km));
  return (Object.entries(r.journey.readyKm) as [Exclude<EventDistance, 'marathon'>, number][]).filter(([, km]) => best >= km).at(-1)?.[0];
}
export interface NearRace { id: string; name: string; date: string; km: number }
/** The next races with that distance, nearest first among the soonest: distance in a straight line, on the phone. */
export function racesNear<T extends { id: string; name: string; starts_at: string; status: string; start_lat: number; start_lng: number; distances: { distance_km: number }[] }>(
  races: T[], distance: EventDistance, distanceFor: (km: number) => EventDistance | undefined, place: { lat: number; lng: number }, today: string, r: CoachRules = coachRules): NearRace[] {
  const rad = Math.PI / 180;
  const km = (x: T) => {
    const dx = (x.start_lng - place.lng) * rad * Math.cos(((x.start_lat + place.lat) / 2) * rad);
    const dy = (x.start_lat - place.lat) * rad;
    return Math.round(Math.sqrt(dx * dx + dy * dy) * 6371);
  };
  // "Next 3 near you": of the soonest races, the closest ones, shown by date.
  return races.filter((x) => x.status === 'published' && dateOf(day.parse(x.starts_at)) > today && x.distances.some((d) => distanceFor(d.distance_km) === distance))
    .map((x) => ({ id: x.id, name: x.name, date: dateOf(day.parse(x.starts_at)), km: km(x) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.km - b.km)).slice(0, r.journey.racesShown * 3)
    .sort((a, b) => a.km - b.km).slice(0, r.journey.racesShown).sort((a, b) => (a.date < b.date ? -1 : 1));
}
/** "Level up": the next goal. Someone still walking meets easy running first. */
export function levelUpGoal(goal: CoachGoal, stage: number, r: CoachRules = coachRules): CoachGoal {
  const next = r.journey.levelUp[goal] as CoachGoal;
  return stage === 0 && next !== 'train_for_event' ? r.journey.levelUpWalker : next;
}
/** The six-week focus programmes suggested after a goal (themed programmes; long-term library rules apply). */
export function themedAfter(goal: CoachGoal): Programme[] {
  const lib = coachLibrary();
  const ids = lib.nextPaths.filter((p) => (p.after as readonly string[]).includes(goal) && p.programme).map((p) => p.programme);
  return lib.programmes.filter((p) => ids.includes(p.id));
}

// ---------------------------------------------------------------- Keep it going: the nudge
/** Has activity dropped `dropWeeks` full weeks running? `weeks` = active minutes of whole weeks, oldest first. */
export function activityDropped(weeks: number[], r: CoachRules = coachRules): boolean {
  const j = r.journey;
  if (weeks.length < j.dropWeeks + 1) return false;
  const last = weeks.slice(-j.dropWeeks);
  const before = weeks.slice(-(j.dropWeeks + j.usualWeeks), -j.dropWeeks);
  const usual = before.reduce((t, x) => t + x, 0) / before.length;
  if (usual < j.usualMinimum) return false;
  const falling = last.every((x, i) => x < (i ? last[i - 1]! : before.at(-1)!));
  return falling || last.every((x) => x < usual * j.dropShare);
}
/** The whole weeks before this one that Coach has seen, for the nudge. */
export function pastWeeks(outings: Outing[], since: string, today: string, r: CoachRules = coachRules): number[] {
  const end = monday(day.parse(today));
  const n = Math.min(r.journey.dropWeeks + r.journey.usualWeeks, Math.floor((end - day.parse(since)) / 7));
  return n > 0 ? weeklyActive(outings, end - n * 7, n) : [];
}

// ---------------------------------------------------------------- Your year with RunLime
export interface YearReview { year: number; outings: number; activeDays: number; minutes: number; km: number; longestMinutes: number; longestKm: number; busiestMonth?: string; walks: number; runs: number; strength: number }
/** The year to look back on: from 1 December to 15 January, else none. */
export function reviewYear(today: string, r: CoachRules = coachRules): number | undefined {
  const y = Number(today.slice(0, 4));
  const md = today.slice(5);
  return md >= r.journey.yearlyFrom ? y : md <= r.journey.yearlyTo ? y - 1 : undefined;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** Totals only. By design this type has no weight, calories, pace or place: it is what the share card may show. */
export function yearReview(outings: Outing[], year: number): YearReview {
  const o = uniq(outings).filter((x) => dateOf(on(x)).startsWith(`${year}-`));
  const byMonth = new Array<number>(12).fill(0);
  for (const x of o) byMonth[Number(dateOf(on(x)).slice(5, 7)) - 1]! += x.minutes;
  const top = byMonth.indexOf(Math.max(...byMonth));
  return {
    year, outings: o.length, activeDays: activeDays(o), minutes: Math.round(sum(o, (x) => x.minutes)), km: tenth(sum(o, (x) => x.km)),
    longestMinutes: Math.round(Math.max(0, ...o.map((x) => x.minutes))), longestKm: tenth(Math.max(0, ...o.map((x) => x.km))),
    ...(o.length ? { busiestMonth: MONTHS[top] } : {}),
    walks: o.filter((x) => x.kind === 'walk').length, runs: o.filter((x) => x.kind === 'run').length, strength: o.filter((x) => x.kind === 'strength').length,
  };
}

// ---------------------------------------------------------------- monthly challenges
/** YYYY-MM of a TT date. */
export const monthOf = (iso: string) => iso.slice(0, 7);
/** The month's challenge (two-year cycle). */
export function challengeFor(month: string, r: CoachRules = coachRules): Challenge {
  const y = Number(month.slice(0, 4));
  const cycle = ((((y - r.journey.challengeCycleStart) % 2) + 2) % 2) + 1;
  return coachLibrary().challenges.find((c) => c.year === cycle && c.month === Number(month.slice(5, 7)))!;
}
/** Progress this month from the person's own outings (the whole month counts, whenever they joined). */
export function challengeProgress(c: Pick<Challenge, 'target'>, outings: Outing[], month: string): { value: number; amount: number; done: boolean } {
  const o = uniq(outings).filter((x) => monthOf(dateOf(on(x))) === month);
  const count = (k: Outing['kind']) => o.filter((x) => x.kind === k).length;
  const by: Record<Challenge['target']['measure'], number> = {
    outings: o.length, 'active-minutes': Math.floor(sum(o, (x) => x.minutes)), km: tenth(sum(o, (x) => x.km)), 'active-days': activeDays(o),
    walks: count('walk'), runs: count('run'), 'strength-sessions': count('strength'), 'mobility-sessions': count('mobility'),
    'steps-days': 0, // no challenge uses steps (the content test keeps it so): Coach does not read step counts
  };
  const value = by[c.target.measure];
  return { value, amount: c.target.amount, done: value >= c.target.amount };
}
const UNIT: Record<Challenge['target']['measure'], [string, string]> = {
  outings: ['outing', 'outings'], 'active-minutes': ['active minute', 'active minutes'], km: ['km', 'km'], 'active-days': ['active day', 'active days'],
  walks: ['walk', 'walks'], runs: ['run', 'runs'], 'strength-sessions': ['strength session', 'strength sessions'],
  'mobility-sessions': ['mobility session', 'mobility sessions'], 'steps-days': ['day', 'days'],
};
export const challengeText = (c: Pick<Challenge, 'target'>, value: number) =>
  `${Math.min(value, c.target.amount)} of ${c.target.amount} ${UNIT[c.target.measure][c.target.amount === 1 ? 0 : 1]}`;

/** A review's reflection headings from the content library ("block", "six-month", "yearly"). */
export const reviewPrompts = (id: 'block' | 'six-month' | 'yearly') => coachLibrary().reviewHeadings.find((x) => x.id === id)!;
/** Calorie estimate of a logged session (MET × kg × hours; coach_rules, an estimate only). */
export function sessionKcal(kind: Outing['kind'], module: string | undefined, minutes: number, kg: number, r: CoachRules = coachRules): number {
  const met = kind === 'strength' ? r.programme.strengthMet : kind === 'mobility' ? r.journey.mobilityMet : r.journey.crossTrainingMet[module ?? ''] ?? r.journey.otherMet;
  return Math.round((met * kg * minutes) / 60);
}
/** What a library session counts as. */
export function kindOfModule(type: string): Outing['kind'] {
  return type === 'walk' || type === 'run' || type === 'strength' ? type : type === 'mobility' || type === 'recovery' ? 'mobility' : 'other';
}
