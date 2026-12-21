import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import {
  answerRunOffer, coachRules, eventChange, eventInput, eventPlan, redate, type EventPlan, type RaceStatus, coachSetup, upgradeSetup, day, dateOf, kcalPerMinute, nextState, planWeek, resume, startState, swapSession,
  type CoachSetup, type CoachState, type CoachWeek, type DayActivity, type Feel, type Note, type Session, type WeekLog,
} from '@runlime/shared/training';
import { createChunkedStorage } from './chunkedSecureStore';

/**
 * Personal Coach v1 data (owner message 2026-12-21-06 §4, map C-23). ON THIS PHONE ONLY: encrypted by the OS
 * keystore (expo-secure-store), excluded from device backup by the expo-secure-store config plugin, one entry per
 * account. Never sent to RunLime, never in crash reports, usage counts, logs, notifications or share cards. This file
 * must not import the network client (CoachPrivacy.test.ts fails if it does).
 */
const store = createChunkedStorage(SecureStore);
const key = (user: string) => 'coach.v1.' + user;
const feel = z.enum(['easy', 'manageable', 'hard', 'pain']);
const state = z.object({
  week: z.int().min(1), level: z.int().min(1).max(6), adjusted: z.boolean(), length: z.int().min(1), long: z.int().min(1),
  stage: z.int().min(0), qualifying: z.int().min(0), atTarget: z.int().min(0),
  lastChange: z.enum(['minutes', 'stage', 'strength', 'hard', 'mix']).nullable(), status: z.enum(['active', 'paused', 'restart', 'linked', 'complete']),
  runChoice: z.enum(['yes', 'no']).optional(), askedWeek: z.int().min(0).optional(),
  strength: z.int().min(0).optional(), hard: z.int().min(0).optional(), mix: z.int().min(0).optional(), plateauWeek: z.int().min(0).optional(),
});
export const coachData = z.object({
  rules: z.string(),
  caveat: z.object({ version: z.string(), at: z.iso.datetime({ offset: true }) }).optional(),
  setup: z.preprocess(upgradeSetup, coachSetup).optional(),
  units: z.object({ weight: z.enum(['kg', 'lb']), height: z.enum(['cm', 'ftin']) }).default({ weight: 'kg', height: 'cm' }),
  /** Monday (TT) of plan week 1. */
  start: z.iso.date().optional(),
  state: state.extend({ previous: state.optional() }).optional(),
  /** Session days done this plan, with the "How did that feel?" answer. */
  sessions: z.record(z.iso.date(), feel).default({}),
  weekFeel: z.record(z.string(), feel).default({}),
  weights: z.record(z.string(), z.number().min(30).max(300)).default({}),
  /** Coached sessions started from the plan: session date → the saved outing's id on this phone (message 21-09). */
  linked: z.record(z.iso.date(), z.string()).default({}),
  /** Swaps for today: session date → what was done instead. */
  swaps: z.record(z.iso.date(), z.enum(['walk', 'walk_run'])).default({}),
  /** Rain-day swaps (21-11 §3): session date → the indoor library module done instead. Easier: never a qualifying week. */
  indoor: z.record(z.iso.date(), z.string().max(60)).default({}),
  /**
   * Rainy days (owner messages 2026-12-21-16 §2, 21-17): treadmill or gym access (optional; treadmill sessions only with
   * yes), the usual training time (the forecast hour checked; none = the whole day) and the morning notification (on by
   * default). On this phone only.
   */
  weather: z.object({
    treadmill: z.boolean().optional(),
    trainTime: z.enum(['early', 'midday', 'afternoon', 'evening']).optional(),
    alerts: z.boolean().default(true),
  }).default({ alerts: true }),
  /** Planned sessions of past weeks by date (minutes, kcal estimate), for the 30-day view (21-11 §4). */
  planLog: z.record(z.iso.date(), z.object({ minutes: z.number().min(0), kcal: z.number().min(0) })).default({}),
  notes: z.array(z.string()).default([]),
  /** Seasons joined (21-11 §8): "season:year" → the date joined. Personal; never on boards, never sent. */
  seasons: z.record(z.string().max(40), z.iso.date()).default({}),
  /** Train for an event (21-11 §5): the plan's input; sessions done share `sessions` above. */
  event: z.object({
    input: eventInput,
    raceId: z.uuid().optional(),
    raceName: z.string().max(160).optional(),
    /** Set while the race is cancelled or postponed without a date: the message shown and notified. */
    paused: z.string().max(300).optional(),
    /** The latest re-date message, shown once on the plan. */
    message: z.string().max(300).optional(),
  }).optional(),
});
export type CoachData = z.infer<typeof coachData>;
export const emptyCoach = (): CoachData => coachData.parse({ rules: coachRules.version });

let pending = Promise.resolve();
function queue<T>(operation: () => Promise<T>) {
  const next = pending.then(operation);
  pending = next.then(() => undefined, () => undefined);
  return next;
}
export function loadCoach(user: string): Promise<CoachData> {
  return queue(async () => {
    const raw = await store.getItem(key(user));
    if (!raw) return emptyCoach();
    try {
      return coachData.parse(JSON.parse(raw));
    } catch {
      return emptyCoach();
    }
  });
}
export function saveCoach(user: string, data: CoachData) {
  return queue(() => store.setItem(key(user), JSON.stringify(coachData.parse(data))));
}
/** "Delete my Coach data", sign-out, account switch and account deletion. */
export function clearCoach(user: string) {
  return queue(() => store.removeItem(key(user)));
}

const monday = (d: number) => d - ((d + 3) % 7 + 7) % 7;
export const todayTT = (now = new Date()) => day.parse(now.toISOString());

/** Plan week for a date (1 = the week Coach started). */
export function weekOf(data: CoachData, d: number) {
  return data.start ? Math.floor((d - day.parse(data.start)) / 7) + 1 : 1;
}

/** Start (or restart) a plan from the answers. */
export function beginPlan(data: CoachData, setup: CoachSetup, today = todayTT()): CoachData {
  return { ...data, setup: coachSetup.parse(setup), start: dateOf(monday(today)), state: startState(setup), sessions: {}, weekFeel: {}, notes: [], linked: {}, swaps: {} };
}

/** Close every plan week that has ended since the last open (no back-filling of missed sessions). */
export function advance(data: CoachData, today = todayTT()): CoachData {
  if (!data.setup || !data.state || !data.start) return data;
  let st: CoachState = data.state;
  const notes: Note[] = [];
  const planLog = { ...data.planLog };
  const start = day.parse(data.start);
  const current = weekOf(data, today);
  const weights = (upTo: number) => Array.from({ length: upTo }, (_, i) => data.weights[String(i + 1)]);
  // A session is done when it was marked "I did this" or a coached outing was saved for it.
  const doneDays = [...new Set([...Object.keys(data.sessions), ...Object.keys(data.linked)])];
  const done = doneDays.map(d => day.parse(d));
  while (st.status === 'active' && st.week < current) {
    const from = start + (st.week - 1) * 7;
    const inRange = (d: string) => { const n = day.parse(d); return n >= from && n < from + 7; };
    // Strength sessions are marked too, but only the walking and running sessions count towards the week (21-11 §2).
    const strengthDays = new Set(planWeek(data.setup, st).sessions.filter(x => x.kind === 'strength').map(x => dateOf(from + x.day)));
    const counted = (d: string) => inRange(d) && !strengthDays.has(d);
    const inWeek = Object.entries(data.sessions).filter(([d]) => inRange(d));
    const last = Math.max(start - 1, ...done.filter(n => n < from + 7));
    const log: WeekLog = {
      done: doneDays.filter(counted).length,
      feels: [...inWeek.map(([, f]) => f), ...(data.weekFeel[String(st.week)] ? [data.weekFeel[String(st.week)]!] : [])],
      daysOff: from + 7 - last - 1,
      weightKg: data.weights[String(st.week)],
      easierSwaps: Object.entries(data.swaps).filter(([d, to]) => to === 'walk' && inRange(d) && doneDays.includes(d)).length
        + Object.keys(data.indoor).filter((d) => inRange(d) && doneDays.includes(d) && !strengthDays.has(d) && data.swaps[d] !== 'walk').length,
    };
    for (const x of planWeek(withLatestWeight(data, st.week), st).sessions) planLog[dateOf(from + x.day)] = { minutes: x.minutes, kcal: x.kcal };
    const step = nextState(data.setup, st, log, weights(st.week));
    notes.splice(0, notes.length, ...step.notes);
    st = step.state;
  }
  // Weeks that pass while paused or waiting for the restart check-in keep the plan where it is.
  return { ...data, state: st, planLog, notes: notes.length ? notes : data.notes };
}

/** The latest weekly weight up to a plan week (or the set-up weight): the weekly re-plan uses it (21-11 §4). */
export function latestKg(data: CoachData, upToWeek = Infinity): number | undefined {
  const last = Object.entries(data.weights).map(([w, kg]) => [Number(w), kg] as const).filter(([w]) => w <= upToWeek).sort((a, b) => b[0] - a[0])[0];
  return last?.[1] ?? data.setup?.weightKg;
}
function withLatestWeight(data: CoachData, week: number): CoachSetup {
  const kg = latestKg(data, week);
  return { ...data.setup!, ...(kg !== undefined ? { weightKg: kg } : {}) };
}

/** This week's plan with the dates of each session (re-planned from the latest weight). */
export function thisWeek(data: CoachData, today = todayTT()): (CoachWeek & { from: number }) | undefined {
  if (!data.setup || !data.state || !data.start) return;
  const plan = planWeek(withLatestWeight(data, data.state.week), data.state);
  return { ...plan, from: day.parse(data.start) + (weekOf(data, today) - 1) * 7 };
}

/** Planned activity by day for the 30-day view: past weeks from the log, this week from the plan. */
export function plannedDays(data: CoachData, today = todayTT()): DayActivity[] {
  const out: Record<string, DayActivity> = Object.fromEntries(Object.entries(data.planLog).map(([date, v]) => [date, { date, ...v }]));
  const plan = thisWeek(data, today);
  for (const x of plan?.sessions ?? []) { const date = dateOf(plan!.from + x.day); out[date] = { date, minutes: x.minutes, kcal: x.kcal }; }
  return Object.values(out);
}
/** An outing saved on this phone (walk or run), as the 30-day view needs it. */
export interface PhoneOuting { id: string; started_at: string; moving_seconds: number; calories_est: number | null; activity_type?: 'run' | 'walk' }
/**
 * Actual activity by day: every walk or run saved on this phone (its calorie estimate, or MET × kg × hours), plus
 * sessions marked "I did this" or done on the timer that have no saved outing (their planned minutes and kcal).
 */
export function actualDays(data: CoachData, outings: PhoneOuting[], today = todayTT()): DayActivity[] {
  const kg = latestKg(data) ?? coachRules.calories.defaultKg;
  const out: DayActivity[] = outings.map((o) => {
    const minutes = o.moving_seconds / 60;
    const fallback = kcalPerMinute(o.activity_type === 'walk' ? coachRules.calories.walkKmh : coachRules.calories.runKmh, o.activity_type === 'walk' ? 'walk' : 'run', kg) * minutes;
    return { date: dateOf(day.parse(o.started_at)), minutes, kcal: o.calories_est ?? fallback };
  });
  // A day with a saved outing already counts it: a tick on the same day is not added again.
  const outingDays = new Set(out.map((o) => o.date));
  const planned = new Map(plannedDays(data, today).map((d) => [d.date, d]));
  for (const date of Object.keys(data.sessions)) {
    if (outingDays.has(date)) continue;
    const p = planned.get(date);
    if (p) out.push({ date, minutes: p.minutes, kcal: p.kcal });
  }
  return out;
}

/** A session as it stands today: swapped for an easier or a harder one, or as planned. */
export function sessionFor(data: CoachData, x: Session, date: string): Session {
  const to = data.swaps[date];
  return to && data.setup && data.state ? swapSession(data.setup, x, data.state, to) : x;
}
/** "Walk instead today" / "Run/walk instead today", or undo (null). */
export function swapToday(data: CoachData, date: string, to: 'walk' | 'walk_run' | null): CoachData {
  const swaps = { ...data.swaps };
  if (to) swaps[date] = to; else delete swaps[date];
  return { ...data, swaps };
}
/** A coached outing was saved: link it to its session (done) and keep the optional "How did that feel?" answer. */
export function recordOuting(data: CoachData, date: string, runId: string, answer?: Feel): CoachData {
  const next = { ...data, linked: { ...data.linked, [date]: runId } };
  return answer ? recordFeel(next, date, answer) : next;
}
/** After Save on a coached outing: link it to its session on this phone (no network). */
export function linkCoachOuting(user: string, date: string, runId: string, answer?: Feel) {
  return loadCoach(user).then(d => d.setup || d.event ? saveCoach(user, recordOuting(d, date, runId, answer)) : undefined);
}
/** Was yesterday a running outing (planned or swapped)? Blocks "Run/walk instead today" (no two hard days in a row). */
export function ranOn(data: CoachData, plan: CoachWeek & { from: number }, d: number): boolean {
  const iso = dateOf(d);
  if (!(iso in data.sessions) && !(iso in data.linked)) return false;
  if (data.swaps[iso]) return data.swaps[iso] === 'walk_run';
  // Before this plan week: not known here, so assume it was a running outing (never two hard days in a row).
  if (d < plan.from) return true;
  const x = plan.sessions.find(v => v.day === d - plan.from);
  return !!x && x.kind !== 'walk';
}
/** "Ready to add some easy running?" Yes → walk-run stage 1 this week; No → ask again later. */
export function answerOffer(data: CoachData, yes: boolean): CoachData {
  return data.state ? { ...data, state: { ...answerRunOffer(data.state, yes), previous: data.state.previous } } : data;
}

/** A library timer session (strength circuit, or an indoor session on a rainy day) finished for a Coach day. */
export function recordTimerSession(data: CoachData, date: string, answer: Feel, indoorModule?: string): CoachData {
  const next = indoorModule ? { ...data, indoor: { ...data.indoor, [date]: indoorModule } } : data;
  return recordFeel(next, date, answer);
}
export function finishTimerSession(user: string, date: string, answer: Feel, indoorModule?: string) {
  return loadCoach(user).then(d => d.setup || d.event ? saveCoach(user, recordTimerSession(d, date, answer, indoorModule)) : undefined);
}

/** Record an outing for a session day. "Pain or unwell" pauses Coach at once. */
export function recordFeel(data: CoachData, date: string, answer: Feel): CoachData {
  const next = { ...data, sessions: { ...data.sessions, [date]: answer } };
  if (answer === 'pain' && next.state) next.state = { ...next.state, status: 'paused' };
  return next;
}
/** Resume after a pain pause: one week back, starting this week. */
export function resumeCoach(data: CoachData, today = todayTT()): CoachData {
  if (!data.state) return data;
  return { ...data, state: { ...resume(data.state), week: weekOf(data, today) }, notes: [] };
}
export function recordWeek(data: CoachData, week: number, answer: Feel | undefined, weightKg: number | undefined): CoachData {
  const weekFeel = { ...data.weekFeel };
  const weights = { ...data.weights };
  if (answer) weekFeel[String(week)] = answer; else delete weekFeel[String(week)];
  if (weightKg !== undefined) weights[String(week)] = weightKg; else delete weights[String(week)];
  const next = { ...data, weekFeel, weights };
  if (answer === 'pain' && next.state) next.state = { ...next.state, status: 'paused' };
  return next;
}

export const LB_PER_KG = 2.20462;
export const kgFrom = (value: number, unit: 'kg' | 'lb') => unit === 'kg' ? value : value / LB_PER_KG;
export const cmFrom = (cmOrFeet: number, unit: 'cm' | 'ftin', inches = 0) => unit === 'cm' ? cmOrFeet : (cmOrFeet * 12 + inches) * 2.54;
export const weightText = (kg: number, unit: 'kg' | 'lb') =>
  unit === 'kg' ? `${Math.round(kg * 10) / 10} kg` : `${Math.round(kg * LB_PER_KG)} lb`;

/** The local export file's contents (the person's own copy). */
export function exportText(data: CoachData) {
  return JSON.stringify({ exported_from: 'RunLime Coach (this phone only)', ...data, state: undefined }, null, 2);
}

/** coach.enabled (public setting; ON for the pilot). */
export const coachOff = (s: Record<string, unknown> | null) => s?.['coach.enabled'] === false || s?.['coach.enabled'] === 'false';

// ---------------------------------------------------------------- train for an event (21-11 §5)
export type EventSetup = Parameters<typeof eventPlan>[0];
export function beginEvent(data: CoachData, input: EventSetup, race?: { id: string; name: string }): CoachData {
  return { ...data, event: { input: eventInput.parse(input), ...(race ? { raceId: race.id, raceName: race.name.slice(0, 160) } : {}) } };
}
export function endEvent(data: CoachData): CoachData {
  const { event: _, ...rest } = data;
  return rest;
}
export function currentEvent(data: CoachData): EventPlan | undefined {
  return data.event ? eventPlan(data.event.input) : undefined;
}
/** none · active · paused (race cancelled or postponed without a date) · next (recovery over: "What's next?"). */
export function eventStage(data: CoachData, today = todayTT()): 'none' | 'active' | 'paused' | 'next' {
  if (!data.event) return 'none';
  if (data.event.paused) return 'paused';
  return dateOf(today) > eventPlan(data.event.input).recoveryUntil ? 'next' : 'active';
}
/**
 * A change to the calendar race: re-date the plan around a new date (weeks already done carried over) or pause it.
 * Returns the message for the notification when something changed. A race back on after a pause resumes the plan.
 */
export function applyRaceChange(data: CoachData, live: { date: string | null; status: RaceStatus }, today = todayTT()): { data: CoachData; message?: string } {
  const ev = data.event;
  if (!ev) return { data };
  const plan = eventPlan(ev.input);
  const change = eventChange(ev.input, live);
  const iso = dateOf(today);
  if (change.action === 'pause') return ev.paused === change.message ? { data } : { data: { ...data, event: { ...ev, paused: change.message } }, message: change.message };
  if (change.action === 'redate') {
    if (change.raceDate < iso) return { data };
    const next = redate(plan, change.raceDate, iso);
    const { paused: _, ...rest } = ev;
    return { data: { ...data, event: { ...rest, input: next.input, message: change.message } }, message: change.message };
  }
  if (ev.paused) {
    const { paused: _, ...rest } = ev;
    return { data: { ...data, event: rest }, message: coachRules.wording.eventResumed };
  }
  return { data };
}

// ---------------------------------------------------------------- seasons (21-11 §8)
export const seasonKey = (w: { id: string; year: number }) => `${w.id}:${w.year}`;
export function joinSeason(data: CoachData, w: { id: string; year: number }, today = todayTT()): CoachData {
  return { ...data, seasons: { ...data.seasons, [seasonKey(w)]: dateOf(today) } };
}
export function leaveSeason(data: CoachData, w: { id: string; year: number }): CoachData {
  const { [seasonKey(w)]: _, ...rest } = data.seasons;
  return { ...data, seasons: rest };
}
