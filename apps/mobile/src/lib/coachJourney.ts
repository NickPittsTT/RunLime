import {
  activityDropped, blocksIn, challengeFor, challengeProgress, coachRules, coachLibrary, dateOf, day, lookBack, milestonesCrossed, monthOf, pastWeeks, progress, reviewYear, seasonWindows,
  unlocked, type Outing, type SeasonOverride,
} from '@runlime/shared/training';
import { allOutings, archive, blocksDone, coachDays, painPaused, todayTT, type CoachData, type PhoneOuting } from './coachStore';

/**
 * After 6 months and long-term extras (message 2026-12-21-11 §7, §9; dispositions CX-32, CX-34): works on the Coach data
 * and the outings saved on this phone. Like coachStore, this file must never import the network client. Nothing here
 * counts for boards or badges.
 */
const j = coachRules.journey;

/** Is a themed programme or long-term session open to this person? (6 months on Coach, or advanced / expert.) */
export const longTermOpen = (data: CoachData, today = todayTT()) => unlocked({ library: 'long-term' }, { coachDays: coachDays(data, today), ability: data.ability });

function seasonsDone(data: CoachData, today: number, overrides: SeasonOverride[]) {
  const iso = dateOf(today);
  return Object.keys(data.seasons).filter((key) => {
    const [id, year] = key.split(':');
    const w = seasonWindows(Number(year), overrides).find((x) => x.id === id);
    return !!w && w.to < iso;
  }).length;
}
/** The totals milestones are measured on. */
export function totalsNow(data: CoachData, outings: Outing[], today = todayTT(), overrides: SeasonOverride[] = []) {
  const running = data.start && !data.history.some((x) => x.from === data.start);
  const resumed = data.resumedAt ? Date.parse(data.resumedAt) : undefined;
  return progress({
    outings,
    blocksComplete: data.history.reduce((t, x) => t + x.blocks, 0) + (running ? blocksDone(data) : 0),
    programmesComplete: data.history.filter((x) => x.complete).length + (running && data.state?.status === 'complete' ? 1 : 0),
    seasonsComplete: seasonsDone(data, today, overrides),
    firstAfterResume: resumed !== undefined && outings.some((o) => Date.parse(o.startedAt) > resumed),
  });
}
/**
 * Look for milestones reached since the last look. The first look only notes what is already behind the person (nothing
 * is given for the past). At most one note waits at a time: the newest replaces an unopened one, and nothing is queued.
 * Returns the same object when nothing changed.
 */
export function checkMilestones(data: CoachData, outings: Outing[], today = todayTT(), overrides: SeasonOverride[] = []): CoachData {
  const now = totalsNow(data, outings, today, overrides);
  const m = data.milestones;
  if (!m.totals) {
    const reached = Object.fromEntries(coachLibrary().milestones.filter((x) => now[x.rule.measure] >= x.rule.amount).map((x) => [x.id, '']));
    return { ...data, milestones: { ...m, totals: now, reached: { ...reached, ...m.reached } } };
  }
  const same = Object.entries(now).every(([k, v]) => m.totals![k] === v);
  if (same) return data;
  const x = milestonesCrossed(m.totals, now, new Set(Object.keys(m.reached)), m.on);
  return {
    ...data,
    milestones: { ...m, totals: now, reached: { ...m.reached, ...Object.fromEntries(x.passed.map((id) => [id, dateOf(today)])) }, ...(x.offer ? { offer: x.offer.id } : {}) },
  };
}
export const setMilestones = (data: CoachData, on: boolean): CoachData => {
  const { offer: _, ...rest } = data.milestones;
  return { ...data, milestones: { ...rest, on } };
};
/** Skip or finished with it: the note is gone and never comes back. */
export const closeOffer = (data: CoachData): CoachData => setMilestones(data, data.milestones.on);

// ---------------------------------------------------------------- reviews
export function sixMonthReview(data: CoachData, outings: Outing[], today = todayTT()) {
  const from = data.firstDay ?? dateOf(today);
  return { ...lookBack(outings, from, dateOf(today)), days: coachDays(data, today) };
}
/** The card to show on Coach now, unless it was already opened. */
export function reviewsDue(data: CoachData, today = todayTT()): ('six-month' | `year-${number}`)[] {
  const year = reviewYear(dateOf(today));
  const list: ('six-month' | `year-${number}`)[] = [];
  if (coachDays(data, today) >= j.reviewDays) list.push('six-month');
  if (year && data.firstDay && data.firstDay.slice(0, 4) <= String(year)) list.push(`year-${year}`);
  return list.filter((k) => !data.reviewed[k]);
}
export const markReviewed = (data: CoachData, key: string, today = todayTT()): CoachData => (data.reviewed[key] ? data : { ...data, reviewed: { ...data.reviewed, [key]: dateOf(today) } });

// ---------------------------------------------------------------- monthly challenge
export function joinChallenge(data: CoachData, today = todayTT()): CoachData {
  const iso = dateOf(today);
  return { ...data, challenges: { ...data.challenges, [monthOf(iso)]: { joined: iso } } };
}
export function leaveChallenge(data: CoachData, today = todayTT()): CoachData {
  const { [monthOf(dateOf(today))]: _, ...rest } = data.challenges;
  return { ...data, challenges: rest };
}
export function currentChallenge(data: CoachData, outings: Outing[], today = todayTT()) {
  const month = monthOf(dateOf(today));
  const challenge = challengeFor(month);
  return { month, challenge, joined: data.challenges[month], ...challengeProgress(challenge, outings, month) };
}
/** Note the day a joined challenge was done. */
export function checkChallenge(data: CoachData, outings: Outing[], today = todayTT()): CoachData {
  const c = currentChallenge(data, outings, today);
  return c.joined && c.done && !c.joined.done ? { ...data, challenges: { ...data.challenges, [c.month]: { ...c.joined, done: dateOf(today) } } } : data;
}
/** Everything checked when Coach opens or a session is recorded. */
export function checkJourney(data: CoachData, runs: PhoneOuting[], today = todayTT(), overrides: SeasonOverride[] = []): CoachData {
  const outings = allOutings(data, runs, today);
  return checkChallenge(checkMilestones(data, outings, today, overrides), outings, today);
}

// ---------------------------------------------------------------- Keep it going
export function nudgeDue(data: CoachData, outings: Outing[], today = todayTT()): boolean {
  return data.setup?.goal === 'maintenance' && data.state?.status === 'active' && !painPaused(data) && !!data.firstDay && activityDropped(pastWeeks(outings, data.firstDay, dateOf(today)));
}
/** The day of the quiet-weeks notice if nothing more is recorded: 3 weeks after the last activity. */
export function nudgeDate(data: CoachData, outings: Outing[], today = todayTT()): string | null {
  if (data.setup?.goal !== 'maintenance' || data.state?.status !== 'active' || painPaused(data) || !data.start) return null;
  const last = Math.max(day.parse(data.start), ...outings.map((o) => day.parse(o.startedAt)));
  const d = last + j.dropWeeks * 7;
  return d > today ? dateOf(d) : null;
}

// ---------------------------------------------------------------- six-week focus programmes
export const themedProgramme = (data: CoachData) => (data.themed ? coachLibrary().programmes.find((p) => p.id === data.themed!.id) : undefined);
export function startThemed(data: CoachData, id: string, today = todayTT()): CoachData {
  if (!longTermOpen(data, today) || !coachLibrary().programmes.some((p) => p.id === id)) return data;
  const old = archive(data, today);
  // No plan runs beside it: `start` goes, the last level stays for "Repeat with a twist" afterwards.
  return { ...old, start: undefined, sessions: {}, linked: {}, swaps: {}, indoor: {}, notes: [], themed: { id, from: dateOf(today), week: 1, done: [] }, firstDay: data.firstDay ?? dateOf(today) };
}
export function tickThemed(data: CoachData, i: number): CoachData {
  const t = data.themed;
  if (!t) return data;
  const k = `${t.week}:${i}`;
  return t.done.includes(k) ? data : { ...data, themed: { ...t, done: [...t.done, k] } };
}
/** The person decides: next week, the same week again, or (after the last week) finish. */
export function moveThemed(data: CoachData, to: 'next' | 'repeat' | 'end', today = todayTT()): CoachData {
  const p = themedProgramme(data);
  const t = data.themed;
  if (!t || !p) return data;
  if (to === 'repeat') return { ...data, themed: { ...t, done: t.done.filter((x) => !x.startsWith(`${t.week}:`)) } };
  if (to === 'next' && t.week < p.weeks) return { ...data, themed: { ...t, week: t.week + 1 } };
  const complete = to === 'next';
  return { ...data, themed: undefined, history: [...data.history, { name: p.name, from: t.from, to: dateOf(today), complete, blocks: complete ? blocksIn(p.weeks * 7) - 1 : 0 }] };
}
