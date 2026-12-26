import * as SecureStore from 'expo-secure-store';
import { Alert } from 'react-native';
import { z } from 'zod';
import {
  answerRunOffer, blockOf, blocksIn, carryState, coachRules, kindOfModule, moduleById, sessionKcal, eventChange, eventInput, eventPlan, redate, longDate, type EventPlan, type EventWeek, type RaceStatus, coachSetup, upgradeSetup, day, dateOf, kcalPerMinute, nextState, planWeek, resume, startState, swapSession,
  type CoachSetup, type CoachState, type CoachWeek, type DayActivity, type Feel, type Note, type Outing, type Session, type WeekLog,
} from '@runlime/shared/training';
import { DamagedCopy, createChunkedStorage } from './chunkedSecureStore';
import { owed, settled } from './removals';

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
  planLog: z.record(z.iso.date(), z.object({ minutes: z.number().min(0), kcal: z.number().min(0), kind: z.enum(['walk', 'run', 'strength']).optional() })).default({}),
  notes: z.array(z.string()).default([]),
  /** Seasons joined (21-11 §8): "season:year" → the date joined. Personal; never on boards, never sent. */
  seasons: z.record(z.string().max(40), z.iso.date()).default({}),
  // ---- after 6 months and long-term extras (21-11 §7, §9). All of it stays on this phone.
  /** The first day on Coach (TT): never reset by a new programme; the long-term library and the 6-month review use it. */
  firstDay: z.iso.date().optional(),
  /** The strongest answer given for a race plan: advanced and expert runners get the long-term library from day one. */
  ability: z.enum(coachRules.event.abilities).optional(),
  /** Sessions with no saved outing: circuits, cross-training logged as time and feel, and the ticks of past programmes.
   *  `plan` = done for that day's planned session. */
  extras: z.array(z.object({
    id: z.string().max(80), date: z.iso.date(), kind: z.enum(['walk', 'run', 'strength', 'mobility', 'other']), minutes: z.number().min(0).max(1000),
    module: z.string().max(60).optional(), feel: feel.optional(), kcal: z.number().min(0).optional(), plan: z.boolean().optional(),
  })).default([]),
  /** Programmes that ended (finished or replaced), oldest first. */
  history: z.array(z.object({ name: z.string().max(80), from: z.iso.date(), to: z.iso.date(), complete: z.boolean(), blocks: z.int().min(0) })).default([]),
  /** Weekly weights by date, kept across programmes for the person's own trend. */
  weightLog: z.record(z.iso.date(), z.number().min(30).max(300)).default({}),
  /** When Resume was last pressed after a pause ("first outing after resume"). */
  resumedAt: z.iso.datetime({ offset: true }).optional(),
  /**
   * The pause after "Pain or unwell" (FA-01): one over every plan (goal, race, focus programme). `n` = the number of the last pain
   * answer, never lower than before; `at` = when it was given, for the person's own copy only, never compared. PROTECTED
   * (IR12-02): what a screen hands in here is ignored. Only a pain answer and Resume change it, below, inside the queue.
   */
  pain: z.object({ n: z.int().min(0), on: z.boolean(), at: z.iso.datetime({ offset: true }).optional() }).default({ n: 0, on: false }),
  /** Build 11 and before: when the pause began. Read once, into `pain`, and never written again. */
  painAt: z.iso.datetime({ offset: true }).optional(),
  /** Personal milestones (CX-32): off unless turned on. `totals` = the last totals seen, `reached` = id → TT date (empty:
   *  before Coach first looked), `offer` = the one note waiting. Never queued, never given later. */
  milestones: z.object({
    on: z.boolean(), totals: z.record(z.string(), z.number()).optional(), reached: z.record(z.string().max(60), z.string().max(10)).default({}), offer: z.string().max(60).optional(),
  }).default({ on: coachRules.library.milestonesDefaultOn, reached: {} }),
  /** Monthly challenges joined: YYYY-MM → join date, and the date it was done. */
  challenges: z.record(z.string().regex(/^\d{4}-\d{2}$/), z.object({ joined: z.iso.date(), done: z.iso.date().optional() })).default({}),
  /** Look-back cards already opened ("six-month", "year-2027"). */
  reviewed: z.record(z.string().max(20), z.iso.date()).default({}),
  /** The six-week focus programme running now: the person moves on or repeats a week themselves. */
  themed: z.object({ id: z.string().max(60), from: z.iso.date(), week: z.int().min(1), done: z.array(z.string().max(10)).default([]) }).optional(),
  /** Train for an event (21-11 §5): the plan's input; sessions done share `sessions` above. */
  event: z.object({
    input: eventInput,
    raceId: z.uuid().optional(),
    raceName: z.string().max(160).optional(),
    /** Set while the race is postponed without a date: the message shown. `waitsFrom`: the first day that it was no longer followed. */
    paused: z.string().max(300).optional(),
    waitsFrom: z.iso.date().optional(),
    /** 14 days or more without training: the level question comes before the plan goes on (owner, 26 Dec 2026, choice A). */
    ask: z.boolean().optional(),
    /** The plan as it was before the race moved, and the first day that it was no longer followed: the weeks already done. `next`: the
     *  first day of the plan after it, when that is later than its first week says (that day's Coach session was done already). */
    earlier: z.array(z.object({ input: eventInput, until: z.iso.date(), next: z.iso.date().optional() })).optional(),
  }).optional(),
  /** What changed about the race, until the person says OK (B12-2). `raceRev`: how often the calendar changed the race plan. */
  raceNote: z.string().max(400).optional(),
  raceRev: z.int().min(0).default(0),
  /** The person was told once about a race plan made on the old screen (planStore). */
  oldRaceTold: z.boolean().optional(),
});
export type CoachData = z.infer<typeof coachData>;
export const emptyCoach = (): CoachData => coachData.parse({ rules: coachRules.version });

/** The Coach safety notice: read and ticked once (again when its text changes) before Coach, the library, Plans or a race plan. */
export const caveatAccepted = (data: CoachData) => data.caveat?.version === coachRules.wording.caveatVersion;
export const acceptCaveat = (data: CoachData): CoachData => ({ ...data, caveat: { version: coachRules.wording.caveatVersion, at: new Date().toISOString() } });

let pending = Promise.resolve();
function queue<T>(operation: () => Promise<T>) {
  const next = pending.then(operation);
  pending = next.then(() => undefined, () => undefined);
  return next;
}
/** IR12-02: Coach data is on this phone but cannot be understood. It is never taken for an empty plan: a pain pause may be in it. */
export class CoachUnreadable extends Error {}

type Pause = CoachData['pain'];
/** The highest pain number given or read for each account since RunLime opened. A screen's old copy lives no longer than that, so a
 *  new pause can't get the number of one that such a copy knows, even after the plan was deleted. */
const numbers = new Map<string, number>();
const nextNumber = (user: string, stored = 0) => {
  const n = Math.max(numbers.get(user) ?? 0, stored) + 1;
  numbers.set(user, n);
  return n;
};
/** IR12-02: pauses that could not be saved. They hold until a save works or RunLime closes; the person is told (`saveTold`). */
const held = new Map<string, Pause>();
const holdPain = (user: string) => held.set(user, { n: nextNumber(user), on: true, at: new Date().toISOString() });

/** Rejects when the phone could not read it (try again), or with CoachUnreadable; what is stored stays as it is. */
export function loadCoach(user: string): Promise<CoachData> {
  return queue(() => latestCoach(user));
}
/** IR13-04: "Remove plan" that has not worked yet comes first: the old plan is never read again. */
async function removeOld(user: string) {
  if (!owed(user).includes('coach')) return;
  await store.removeItem(key(user));
  held.delete(user);
  settled(user, 'coach');
}
/** Inside the queue: what is stored now, with a pause that could not be saved yet. */
async function latestCoach(user: string): Promise<CoachData> {
  await removeOld(user);
  const d = await readCoach(user);
  let pain = held.get(user);
  if (!pain) {
    numbers.set(user, Math.max(numbers.get(user) ?? 0, d.pain.n));
    return d;
  }
  // Held before anything was read: it is newer than what is stored, so its number has to be higher.
  if (pain.n <= d.pain.n) held.set(user, pain = { ...pain, n: nextNumber(user, d.pain.n) });
  return withPause(d, pain);
}
async function readCoach(user: string): Promise<CoachData> {
  const raw = await store.getItemStrict(key(user)).catch((e: unknown) => {
    throw e instanceof DamagedCopy ? new CoachUnreadable() : e;
  });
  if (raw === null) return emptyCoach();
  try {
    const json = JSON.parse(raw) as object;
    const { painAt, ...d } = coachData.parse(json);
    const first = d.firstDay ?? [d.start, d.event?.input.today].filter((x) => x !== undefined).sort()[0];
    const data = first ? { ...d, firstDay: first } : d;
    return withPause(data, 'pain' in json ? data.pain : pauseBefore12(data, painAt));
  } catch {
    throw new CoachUnreadable();
  }
}
/** The goal plan is paused exactly while the pain pause is on: whether it is can't differ between the two. */
function withPause(data: CoachData, pain: Pause): CoachData {
  const from = pain.on ? 'active' : 'paused';
  const state = data.state?.status === from ? { ...data.state, status: pain.on ? 'paused' as const : 'active' as const } : data.state;
  return pain === data.pain && state === data.state ? data : { ...data, pain, ...(state ? { state } : {}) };
}
/**
 * The one place that writes Coach data, inside the queue: `stored` was read in the same turn. IR12-02: the pause always comes
 * from what is stored, never from `data`, so no older copy can end one or bring one back. `now` is the changed pause of the two
 * actions that may change it.
 */
async function writeCoach(user: string, stored: CoachData, data: CoachData, now: Pause = stored.pain, resumedAt = stored.resumedAt): Promise<CoachData> {
  const own = withPause(data, now);
  const next = own.resumedAt === resumedAt ? own : { ...own, resumedAt };
  await store.setItem(key(user), JSON.stringify(coachData.parse(next)));
  held.delete(user); // `stored` had the pause that was held here: it is saved now, or was resumed
  return next;
}
/**
 * Changes what is stored now, not a copy that a screen read earlier. Return the same object to change nothing. `answer`: the "How
 * did that feel?" answer in this change, if there is one; "Pain or unwell" pauses, in the same save. When that save fails, the
 * pause is held.
 */
export function updateCoach(user: string, change: (latest: CoachData) => CoachData, answer?: Feel): Promise<CoachData> {
  return queue(async () => {
    try {
      const latest = await latestCoach(user);
      const next = change(latest);
      if (answer === 'pain') return await writeCoach(user, latest, next, { n: nextNumber(user, latest.pain.n), on: true, at: new Date().toISOString() });
      return next === latest ? latest : await writeCoach(user, latest, next);
    } catch (e) {
      if (answer === 'pain') holdPain(user);
      throw e;
    }
  });
}
/** B12-2: a copy that a screen read before the calendar moved or ended the race plan cannot undo that change. */
function keepRace(stored: CoachData, copy: CoachData): CoachData {
  const data = stored.oldRaceTold && !copy.oldRaceTold ? { ...copy, oldRaceTold: true } : copy;
  if (data.raceRev >= stored.raceRev) return data;
  const { event: _, raceNote: __, ...rest } = data;
  const known = new Set(data.extras.map((x) => x.id));
  return {
    ...rest, raceRev: stored.raceRev, extras: [...data.extras, ...stored.extras.filter((x) => !known.has(x.id))],
    ...(stored.event ? { event: stored.event } : {}), ...(stored.raceNote ? { raceNote: stored.raceNote } : {}),
  };
}
/** Saves a screen's copy, all but the pause and a newer race change, and gives back what was saved. What cannot be read is not
 *  overwritten. */
export const saveCoach = (user: string, data: CoachData, answer?: Feel): Promise<CoachData> => updateCoach(user, (stored) => keepRace(stored, data), answer);
/** Open screens read again when the race check changed the plan behind them (lib/raceCheck). */
const watchers = new Set<(user: string) => void>();
export function watchCoach(fn: (user: string) => void) {
  watchers.add(fn);
  return () => { watchers.delete(fn); };
}
export const coachChanged = (user: string) => { for (const fn of watchers) fn(user); };
/** Resume, for the pause that the person saw (its number). When there is a newer one, that one stays, and is given back. */
export function resumePain(user: string, seen: number): Promise<CoachData> {
  return queue(async () => {
    const latest = await latestCoach(user);
    if (!latest.pain.on || latest.pain.n !== seen) return latest;
    const next = resumeCoach(latest);
    return writeCoach(user, latest, next, next.pain, next.resumedAt);
  });
}
/** What a screen does with its data: a "How did that feel?" answer goes with it, and Resume names the pause that was seen. */
export type CoachAct = Feel | { resume: number };
/** `done`: only once it is saved. */
export type CoachUpdate = (next: CoachData, act?: CoachAct, done?: (saved: CoachData) => void) => void;
/** For a screen's `update`: saves, then `show`s what was saved when that differs, such as a pause that the screen did not know of. */
export function saveFrom(user: string, next: CoachData, act: CoachAct | undefined, show: (saved: CoachData) => void, done?: (saved: CoachData) => void) {
  const save = () => (typeof act === 'object' ? resumePain(user, act.resume) : saveCoach(user, next, act));
  saveTold(user, save, act === 'pain', (saved) => {
    if (saved !== next) show(saved);
    done?.(saved);
  }, () => {
    const pain = held.get(user);
    if (pain) show(withPause(next, pain));
  });
}
/**
 * IR13-05: every plan and answer that a person gives is saved through here. When the phone could not save it, that is said at once,
 * with Try again. "Not now" makes the open screens read what is really saved, so nothing looks saved that is not. `pain`: the pause
 * is on all the same (`held`).
 */
export function saveTold(user: string, save: () => Promise<CoachData>, pain = false, done?: (saved: CoachData) => void, failed?: () => void) {
  void save().then((saved) => done?.(saved), () => {
    failed?.();
    const [title, text] = pain
      ? ['Your pause could not be saved', 'RunLime could not save on this phone that you felt pain or unwell. Guided workouts stay paused while RunLime is open. If RunLime closes, wait until you feel well before you start one.']
      : ['Not saved on this phone', 'RunLime could not save this. What was saved before is still there. You may need to make some room on the phone.'];
    Alert.alert(title, text, [
      { text: 'Not now', style: 'cancel', onPress: () => coachChanged(user) },
      { text: 'Try again', onPress: () => saveTold(user, save, pain, done, failed) },
    ], { cancelable: false });
  });
}
/** Is anything of this person's own in Coach here (more than the accepted safety notice and the units)? Something that can't
 *  be read counts as yes. */
export function coachOnPhone(user: string): Promise<boolean> {
  return queue(async () => {
    await removeOld(user);
    const raw = await store.getItemStrict(key(user));
    if (raw === null) return false;
    const d = coachData.safeParse(JSON.parse(raw));
    if (!d.success) return true;
    const empty = emptyCoach();
    return JSON.stringify({ ...d.data, rules: empty.rules, caveat: undefined, units: empty.units, raceRev: 0, raceNote: undefined, oldRaceTold: undefined }) !== JSON.stringify({ ...empty, caveat: undefined });
  });
}
/** "Delete my Coach data", "Remove plan" at sign-out, and account deletion. */
export function clearCoach(user: string) {
  return queue(async () => {
    await store.removeItem(key(user));
    held.delete(user);
  });
}

/** Is Coach paused after "Pain or unwell"? Covers the goal plan, the race plan, the older race plans and focus programmes. */
export const painPaused = (data: CoachData) => data.pain.on;
/** For a screen's own copy, until the save gives back the real number. Saving this copy alone pauses nothing. */
const showPain = (data: CoachData) => withPause(data, { n: data.pain.n + 1, on: true });
/** A pause saved by build 11 or before: a time (build 11), a paused goal plan, or a pain answer that was the last word and was
 *  never resumed (build 10). */
function pauseBefore12(data: CoachData, painAt: string | undefined): Pause {
  const answers = [...Object.entries(data.sessions), ...data.extras.flatMap((x) => (x.feel ? [[x.date, x.feel] as const] : []))];
  const last = answers.map(([d]) => d).sort().at(-1);
  const on = painAt !== undefined || data.state?.status === 'paused'
    || (!!last && answers.some(([d, f]) => d === last && f === 'pain') && !(data.resumedAt && dateOf(day.parse(data.resumedAt)) >= last));
  return on ? { n: 1, on, ...(painAt ? { at: painAt } : {}) } : { n: 0, on };
}
/** Pain reported after an outing that belongs to no plan day (a focus session, the library or an older race plan). */
export const reportPain = (user: string) => updateCoach(user, (d) => d, 'pain');

const monday = (d: number) => d - ((d + 3) % 7 + 7) % 7;
export const todayTT = (now = new Date()) => day.parse(now.toISOString());

/** Plan week for a date (1 = the week Coach started). */
export function weekOf(data: CoachData, d: number) {
  return data.start ? Math.floor((d - day.parse(data.start)) / 7) + 1 : 1;
}

/** Start (or restart) a plan from the answers. What was done so far moves to the history first. `carry`: start from the
 *  level reached in the last programme (21-11 §7), unless Coach asked for a fresh start after a long break. */
export function beginPlan(data: CoachData, setup: CoachSetup, today = todayTT(), carry = false): CoachData {
  const old = archive(data, today);
  const from = carry && data.setup && data.state && data.state.status !== 'restart' ? carryState(setup, { setup: data.setup, state: data.state }) : startState(setup);
  return {
    ...old, setup: coachSetup.parse(setup), start: dateOf(monday(today)), state: from, sessions: {}, weekFeel: {}, notes: [], linked: {}, swaps: {}, indoor: {},
    weights: {}, themed: undefined, firstDay: data.firstDay ?? dateOf(today),
  };
}
/** Days since the first Coach day (0 before it). */
export const coachDays = (data: CoachData, today = todayTT()) => (data.firstDay ? Math.max(0, today - day.parse(data.firstDay)) : 0);

/** Keep the ticks and the programme of the plan that is ending: a new plan starts with an empty week. */
export function archive(data: CoachData, today = todayTT()): CoachData {
  const known = new Set(data.extras.map((x) => x.id));
  const extras = [...data.extras, ...ticks(data, today).filter((x) => !known.has(x.id))];
  const st = data.state;
  const h = data.history;
  const programme = data.setup && data.start && st && (st.status === 'complete' || st.week > 1) && !h.some((x) => x.from === data.start)
    ? [{ name: coachRules.goals[data.setup.goal].name, from: data.start, to: dateOf(today), complete: st.status === 'complete', blocks: blocksDone(data) }] : [];
  return { ...data, extras, history: [...h, ...programme] };
}
/** 30-day blocks finished in the plan that is running (all of them once it is complete). */
export function blocksDone(data: CoachData): number {
  if (!data.state || !data.setup || data.state.status === 'linked') return 0;
  return data.state.status === 'complete' ? blocksIn(coachSetup.parse(data.setup).programmeDays) : blockOf(data.state.week) - 1;
}

/** Close every plan week that has ended since the last open (no back-filling of missed sessions). */
export function advance(data: CoachData, today = todayTT()): CoachData {
  if (!data.setup || !data.state || !data.start || painPaused(data)) return data;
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
      // Pain pauses at the answer itself. A week that is closed here was resumed since: it is repeated, and does not pause again.
      feels: [...inWeek.map(([, f]) => f), ...(data.weekFeel[String(st.week)] ? [data.weekFeel[String(st.week)]!] : [])].map((f) => (f === 'pain' ? 'hard' : f)),
      daysOff: from + 7 - last - 1,
      weightKg: data.weights[String(st.week)],
      easierSwaps: Object.entries(data.swaps).filter(([d, to]) => to === 'walk' && inRange(d) && doneDays.includes(d)).length
        + Object.keys(data.indoor).filter((d) => inRange(d) && doneDays.includes(d) && !strengthDays.has(d) && data.swaps[d] !== 'walk').length,
    };
    for (const x of planWeek(withLatestWeight(data, st.week), st).sessions) planLog[dateOf(from + x.day)] = { minutes: x.minutes, kcal: x.kcal, kind: planKind(x) };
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
export interface PlannedDay extends DayActivity { kind?: 'walk' | 'run' | 'strength' }
const planKind = (x: Session) => (x.kind === 'strength' || x.kind === 'walk' ? x.kind : 'run');
export function plannedDays(data: CoachData, today = todayTT()): PlannedDay[] {
  const out: Record<string, PlannedDay> = Object.fromEntries(Object.entries(data.planLog).map(([date, v]) => [date, { date, ...v }]));
  const plan = thisWeek(data, today);
  for (const x of plan?.sessions ?? []) { const date = dateOf(plan!.from + x.day); out[date] = { date, minutes: x.minutes, kcal: x.kcal, kind: planKind(x) }; }
  return Object.values(out);
}
/** An outing saved on this phone (walk or run), as the 30-day view needs it. */
export interface PhoneOuting { id: string; started_at: string; moving_seconds: number; calories_est: number | null; activity_type?: 'run' | 'walk'; distance_m?: number }

type Extra = CoachData['extras'][number];
/**
 * Sessions marked "I did this" in the plan that is running, as activity: the planned session's kind and minutes (a race
 * plan's session on its days), or the indoor session done instead. Days with a coached outing saved, or with the
 * finished circuit already in `extras`, are left out: they are counted there.
 */
export function ticks(data: CoachData, today = todayTT()): Extra[] {
  const counted = new Set(data.extras.filter((x) => x.plan).map((x) => x.date));
  const planned = new Map(plannedDays(data, today).map((d) => [d.date, d]));
  const race = new Map(raceSessions(data).filter((x) => x.minutes > 0).map((x) => [x.date, x]));
  const kg = latestKg(data) ?? coachRules.calories.defaultKg;
  return Object.entries(data.sessions).flatMap(([date, answer]): Extra[] => {
    if (date in data.linked || counted.has(date)) return [];
    const e = race.get(date);
    const p = planned.get(date);
    if (!e && !p) return [];
    const minutes = (e ?? p)!.minutes;
    const planKindOf = e ? (e.kind === 'strength' ? 'strength' : e.kind === 'recovery' ? 'walk' : 'run') : data.swaps[date] === 'walk' ? 'walk' : p!.kind ?? 'walk';
    const kind = data.indoor[date] ? kindOfModule(moduleById(data.indoor[date]!)?.type ?? '') : planKindOf;
    const moving = kind === 'walk' || kind === 'run' ? kind : null;
    const kcal = !e && p ? p.kcal : moving ? Math.round(kcalPerMinute(moving === 'walk' ? coachRules.calories.walkKmh : coachRules.calories.runKmh, moving, kg) * minutes) : sessionKcal(kind, undefined, minutes, kg);
    return [{ id: `tick:${date}`, date, kind, minutes, feel: answer, kcal, plan: true }];
  });
}
/** Everything the person did, for reviews, milestones and challenges: outings saved on this phone, circuits and
 *  cross-training, and ticks on days without a saved outing. Personal only. */
export function allOutings(data: CoachData, runs: PhoneOuting[], today = todayTT()): Outing[] {
  const saved: Outing[] = runs.map((o) => ({ id: o.id, startedAt: o.started_at, minutes: o.moving_seconds / 60, km: (o.distance_m ?? 0) / 1000, kind: o.activity_type ?? 'run' }));
  const savedDays = new Set(saved.map((o) => dateOf(day.parse(o.startedAt))));
  // A tick on a day with a saved outing is that outing, not a second one; a circuit or cross-training always counts.
  const rest = [...data.extras, ...ticks(data, today)].filter((x) => !(x.id.startsWith('tick:') && savedDays.has(x.date)));
  return [...saved, ...rest.map((x) => ({ id: x.id, startedAt: `${x.date}T12:00:00-04:00`, minutes: x.minutes, km: 0, kind: x.kind }))];
}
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
  // A day with a saved outing already counts it: a tick on the same day is not added again. Circuits and cross-training
  // (time and feel) always count towards weekly minutes and calories (21-11 §7).
  const outingDays = new Set(out.map((o) => o.date));
  for (const x of [...data.extras, ...ticks(data, today)]) {
    if (x.id.startsWith('tick:') && outingDays.has(x.date)) continue;
    out.push({ date: x.date, minutes: x.minutes, kcal: x.kcal ?? sessionKcal(x.kind, x.module, x.minutes, kg) });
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
  return updateCoach(user, (d) => (d.setup || d.event || d.themed ? recordOuting(d, date, runId, answer) : d), answer);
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

export const newLogId = (now = Date.now()) => `log:${now}`;
/** What was done, for sessions without a saved outing. */
export interface SessionLog { module?: string; kind: Extra['kind']; minutes: number }
/** Add a session done without the run tracker (a circuit, cross-training as time and feel). Pain pauses Coach. */
export function logSession(data: CoachData, id: string, date: string, log: SessionLog, answer: Feel, plan = false): CoachData {
  const { min, max } = coachRules.journey.logMinutes;
  const entry: Extra = { id, date, kind: log.kind, minutes: Math.round(Math.min(max, Math.max(plan ? 1 : min, log.minutes))), feel: answer, ...(log.module ? { module: log.module } : {}), ...(plan ? { plan } : {}) };
  const next = { ...data, extras: [...data.extras.filter((x) => x.id !== id), entry] };
  return answer === 'pain' ? showPain(next) : next;
}
export const removeSession = (data: CoachData, id: string): CoachData => ({ ...data, extras: data.extras.filter((x) => x.id !== id) });

/** A library timer session (strength circuit, or an indoor session on a rainy day) finished for a Coach day. */
export function recordTimerSession(data: CoachData, date: string, answer: Feel, indoorModule?: string, log?: SessionLog): CoachData {
  const next = indoorModule ? { ...data, indoor: { ...data.indoor, [date]: indoorModule } } : data;
  return recordFeel(log ? logSession(next, `plan:${date}`, date, log, answer, true) : next, date, answer);
}
/** `date` null: a session started from the library, not from the plan. It counts as activity, not as a plan day. */
export function finishTimerSession(user: string, date: string | null, answer: Feel, indoorModule?: string, log?: SessionLog, now = new Date()) {
  return updateCoach(user, (d) => {
    if (d.caveat === undefined && !d.setup && !d.event) return d;
    if (date === null) return log ? logSession(d, newLogId(now.getTime()), dateOf(todayTT(now)), log, answer) : d;
    return recordTimerSession(d, date, answer, indoorModule, log);
  }, answer);
}

/** Record an outing for a session day. "Pain or unwell" pauses Coach at once. */
export function recordFeel(data: CoachData, date: string, answer: Feel): CoachData {
  const next = { ...data, sessions: { ...data.sessions, [date]: answer } };
  return answer === 'pain' ? showPain(next) : next;
}
/** Resume after a pain pause: the goal plan goes one week back, starting this week; a race plan or focus programme
 *  carries on from its own week. Never before week 1: a phone clock set back must not refuse a Resume. Saving this copy ends nothing: resumePain does. */
export function resumeCoach(data: CoachData, today = todayTT()): CoachData {
  const running = data.state?.status === 'paused' || data.state?.status === 'active';
  return {
    ...data, notes: [], resumedAt: new Date().toISOString(), pain: { n: data.pain.n, on: false },
    ...(data.state && running ? { state: { ...resume(data.state), week: Math.max(1, weekOf(data, today)) } } : {}),
  };
}
export function recordWeek(data: CoachData, week: number, answer: Feel | undefined, weightKg: number | undefined): CoachData {
  const weekFeel = { ...data.weekFeel };
  const weights = { ...data.weights };
  if (answer) weekFeel[String(week)] = answer; else delete weekFeel[String(week)];
  if (weightKg !== undefined) weights[String(week)] = weightKg; else delete weights[String(week)];
  const weightLog = { ...data.weightLog };
  const date = data.start ? dateOf(day.parse(data.start) + (week - 1) * 7) : undefined;
  if (date) { if (weightKg !== undefined) weightLog[date] = weightKg; else delete weightLog[date]; }
  const next = { ...data, weekFeel, weights, weightLog };
  return answer === 'pain' ? showPain(next) : next;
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
/** A new race plan. The sessions done in a race plan that it replaces stay in the history. */
export function beginEvent(old: CoachData, input: EventSetup, race?: { id: string; name: string }): CoachData {
  const { raceNote: _, ...data } = old.event ? endEvent(old) : old;
  const order = coachRules.event.abilities;
  const ability = order[Math.max(order.indexOf(input.ability), data.ability ? order.indexOf(data.ability) : 0)]!;
  return { ...data, ability, firstDay: data.firstDay ?? input.today, event: { input: eventInput.parse(input), ...(race ? { raceId: race.id, raceName: race.name.slice(0, 160) } : {}) } };
}
/** The race plan's ticks that are not in the history yet. */
function raceTicks(data: CoachData) {
  const race = new Set(raceSessions(data).map((x) => x.date));
  const known = new Set(data.extras.map((x) => x.id));
  return ticks(data).filter((x) => race.has(x.date) && !known.has(x.id));
}
export function endEvent(data: CoachData): CoachData {
  // The race plan's ticks stay in the history of what was done.
  const { event: _, raceNote: __, ...rest } = { ...data, extras: [...data.extras, ...raceTicks(data)] };
  return rest;
}
/** The race plan, with the weeks followed before the race moved to another date (`earlier`) in front. */
export function currentEvent(data: CoachData): EventPlan | undefined {
  const ev = data.event;
  if (!ev) return undefined;
  const plan = eventPlan(ev.input);
  if (!ev.earlier?.length) return plan;
  const weeks = new Map<string, EventWeek>();
  const add = (week: EventWeek, sessions: EventWeek['sessions']) => {
    const all = [...(weeks.get(week.from)?.sessions ?? []), ...sessions];
    weeks.set(week.from, { ...week, sessions: all, minutes: all.reduce((n, x) => n + (x.kind === 'strength' ? 0 : x.minutes), 0) });
  };
  let from = '';
  for (const x of ev.earlier) {
    const start = from;
    for (const k of eventPlan(x.input).weeks) if (k.phase !== 'recovery' && k.from < x.until) add(k, k.sessions.filter((s) => s.kind !== 'race' && s.kind !== 'recovery' && s.date >= start && s.date < x.until));
    from = x.next ?? x.until;
  }
  for (const k of plan.weeks) add(k, k.sessions.filter((s) => s.kind === 'race' || s.date >= from));
  const first = ev.earlier[0]!.input.weeksDone;
  return { ...plan, weeks: [...weeks.values()].sort((x, y) => x.from.localeCompare(y.from)).map((k, i) => ({ ...k, index: first + i + 1 })) };
}
/** The race plan's sessions, without the days on which it waits for a new date: those belong to the goal plan. */
const raceSessions = (data: CoachData) => (currentEvent(data)?.weeks ?? []).flatMap((x) => x.sessions).filter((x) => !data.event?.waitsFrom || x.date < data.event.waitsFrom);
/** pain (see painPaused) comes before everything else. none · active · paused (race postponed without a date) · restart (the level
 *  question first; nothing guided until it is answered) · next (recovery over: "What's next?"). */
export function eventStage(data: CoachData, today = todayTT()): 'none' | 'pain' | 'active' | 'paused' | 'restart' | 'next' {
  if (!data.event) return 'none';
  if (painPaused(data)) return 'pain';
  if (data.event.paused) return 'paused';
  return eventOver(data, today) ? 'next' : data.event.ask ? 'restart' : 'active';
}
export const eventOver = (data: CoachData, today = todayTT()) => !!data.event && !data.event.paused && dateOf(today) > eventPlan(data.event.input).recoveryUntil;
/** Race day has passed: the training plan has ended and only the easy days after the race are left (B12-2). */
export const raceDone = (data: CoachData, today = todayTT()) => !!data.event && !data.event.paused && dateOf(today) > data.event.input.raceDate;
/**
 * Has the person had 14 days or more without training when the race plan starts again? The limit of the ordinary Coach plan
 * (breaks.restartAfterDays), counted as there: full days without a session done. Coach and race sessions, circuits,
 * cross-training and outings saved on this phone (`outings`: their dates) count. While the plan waited, the longest break counts,
 * also when a last short session came after it; otherwise the days up to today.
 */
export function longBreak(data: CoachData, today = todayTT(), outings: string[] = []): boolean {
  const ev = data.event!;
  const start = day.parse(ev.earlier?.[0]?.input.today ?? ev.input.today) - 1;
  const done = [...Object.keys(data.sessions), ...Object.keys(data.linked), ...data.extras.map((x) => x.date), ...outings].map((d) => day.parse(d));
  const from = ev.waitsFrom ? Math.min(day.parse(ev.waitsFrom), today) : today;
  const before = Math.max(start, ...done.filter((d) => d < from));
  const days = [before, ...done.filter((d) => d >= from && d < today).sort((a, b) => a - b), today];
  return days.slice(1).some((d, i) => d - days[i]! - 1 >= coachRules.breaks.restartAfterDays);
}
/** The answer to the level question: the race plan is built from it, from today up to the race, as for someone who starts now. */
export function answerEventLevel(data: CoachData, ability: EventSetup['ability'], today = todayTT()): CoachData {
  const { ask: _, ...ev } = data.event!;
  const { recentWeeklyMinutes: __, walkRunFrom: ___, ...input } = ev.input;
  return { ...data, event: { ...ev, input: eventInput.parse({ ...input, today: dateOf(today), ability, weeksDone: 0 }) } };
}
/** The race plan waits for the answer to its level question, and there is still a race to train for. */
export const asksLevel = (data: CoachData, today = todayTT()) => eventStage(data, today) === 'restart' && !raceDone(data, today);
const sayDate = (text: string, iso: string) => text.replace('{date}', longDate(iso));
/**
 * A change to the calendar race (B12-2): a new date re-dates the plan (the weeks already done are kept), postponed without a
 * date makes it wait, cancelled ends it. Returns the message for the notification when there is something to tell; the same
 * message stays on Coach and Train for an event (`raceNote`) until the person says OK. The pain pause is not touched here.
 */
export function applyRaceChange(data: CoachData, live: { date: string | null; status: RaceStatus }, today = todayTT(), outings: string[] = []): { data: CoachData; message?: string } {
  const ev = data.event;
  if (!ev) return { data };
  const change = eventChange(ev.input, live);
  const iso = dateOf(today);
  const w = coachRules.wording;
  const tell = (next: CoachData, message: string) => ({ data: { ...next, raceRev: data.raceRev + 1, raceNote: message }, message });
  if (change.action === 'end') return tell(endEvent(data), data.setup && data.start ? `${w.eventEnded} ${w.eventEndedCoach}` : w.eventEnded);
  const after = (d: string) => dateOf(day.parse(d) + 1);
  // The first day that the plan as it was is no longer followed: today, or tomorrow when today's session is already done.
  const doneToday = iso in data.sessions || iso in data.linked;
  const stop = doneToday ? after(iso) : iso;
  if (change.action === 'pause') return ev.paused === change.message ? { data }
    : tell({ ...data, event: { ...ev, paused: change.message, waitsFrom: ev.waitsFrom ?? stop } }, data.setup && data.start ? `${change.message} ${w.eventPostponedCoach}` : change.message);
  const { paused, waitsFrom, ...rest } = ev;
  // The same date again after days of waiting: the plan goes on from the week it stopped in, as for a new date.
  const back = change.action === 'none';
  if (back && !paused) return { data };
  const raceDate = change.action === 'redate' ? change.raceDate : ev.input.raceDate;
  const ask = raceDate > iso && (!!ev.ask || longBreak(data, today, outings));
  if (back && !ask && (raceDate < iso || !waitsFrom || waitsFrom >= iso)) {
    const on = { ...data, event: rest };
    return raceDate < iso ? { data: { ...on, raceRev: data.raceRev + 1 } } : tell(on, w.eventResumed);
  }
  // The race may have moved to a day that has already passed: then the training plan ended on that day.
  const from = raceDate < iso ? raceDate : iso;
  const waited = waitsFrom && waitsFrom <= from ? waitsFrom : undefined;
  const until = waited ?? (from === iso ? stop : from);
  const input = redate(eventPlan(ev.input), raceDate, from, coachRules, until).input;
  const next = waited && from === iso && stop > until ? stop : undefined;
  // A plan whose level question was not answered yet was never followed: no weeks of it were done.
  const earlier = !ev.ask && (until > ev.input.today || next) ? [...(ev.earlier ?? []), { input: ev.input, until, ...(next ? { next } : {}) }] : ev.earlier;
  const { ask: _, ...kept } = rest;
  const say = ask ? (back ? w.eventResumedAsk : w.eventRedatedAsk) : back ? w.eventResumed : raceDate < iso ? w.eventMovedPast : w.eventRedated;
  return tell({ ...data, event: { ...kept, input, ...(earlier ? { earlier } : {}), ...(ask ? { ask } : {}) } }, sayDate(say, raceDate));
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
