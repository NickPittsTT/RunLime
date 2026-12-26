import { linkRun } from './planStore';
import { coachRules, nextCue } from '@runlime/shared/training';
import type { Guided } from './guided';
import { stopOverdue } from './deadline';
import { linkNeedsLocation, linkOn, sendLinkFix } from './emergencyLink';
import { showLinkCard } from './linkNotices';
import { FIRST_FIX_MS, GENERAL_ESTIMATE_KG, PB_MIN_M, SAMPLING, encodePolyline, estimateCalories, formatDuration, formatPace, routeTimes, summarise, type ActivityType, type CoachConfig, type RunSummary, type TrackPoint } from '@runlime/shared/runs';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { AppState, Platform } from 'react-native';
import { readPublicSetting } from './settings';
import { NOT_LINKED, activePoints, appendPoints, clearActive, getState, lastPoint, leftRecordings, localRuns, runKnown, runOwner, saveRun, setLeftRecordings, setState, type LocalRun } from './runDb';
import { coachOnFixes, quietCoach, resetCoach, sessionCue } from './voiceCoach';

/**
 * Run tracking (Phase 5, Phase 0 design): expo-location updates delivered to a TaskManager task through an Android
 * foreground service (visible notification), so recording continues with the screen locked. It needs only the
 * "while using the app" location permission because the runner starts it from the open app (no background
 * permission; ACCESS_BACKGROUND_LOCATION stays blocked). Every fix goes straight into SQLite as it arrives, so a run
 * survives the app being closed: if the phone's battery saver stops the app mid-run (owner test B5.6, Redmi), the next
 * launch offers "You have an unfinished run: Save / Discard" with the distance and time up to the last fix.
 */
export const RUN_TASK = 'runlime-run-tracker';

interface ActiveRun {
  id: string;
  /** MR7-15: the account that pressed Start. The run is saved for it, whoever is signed in at the end. */
  owner?: string | null;
  startedAt: number;
  pauses: [number, number][];
  pausedSince: number | null;
  autoPause: boolean;
  /** C1: auto-pause switched during the run, [time, on] in order (the mode at Start is `autoPauseAtStart`). */
  autoPauseChanges?: [number, boolean][];
  autoPauseAtStart?: boolean;
  /** "Link this run to [race]" on Start (owner A5.2): the race, null = switched off, absent = not offered. */
  link?: { eventId: string; name: string } | null;
  /** Lock-screen stats for this run (setting tracker.lockscreen_stats_enabled, read at Start; absent = on). */
  lockScreen?: boolean;
  /** Body weight for calories when none is entered (setting runs.default_weight_kg, read at Start; absent = 70). */
  defaultKg?: number;
  /** Slice 6.28: Run or Walk (absent = run) and the voice coach settings chosen on Start (absent = no voice). */
  activity?: ActivityType;
  coach?: CoachConfig;
  guided?: Guided;
  /** Set the moment the runner confirms Stop (message 2026-12-12-03): no more points are kept after it, and the next
   *  app start stops the location service again if stopping it failed or hung this time. */
  stopRequestedAt?: number;
  /** The last position from before Start: its own time, and when it reached us (see `placeFix`). */
  oldFix?: { t: number; at: number };
  /** How far the phone's clock is ahead of GPS time, when that was seen at Start. */
  clockAheadMs?: number;
  /** When "Continue recording" was last tapped (external review T1): the stall watchdog measures from here too. */
  continuedAt?: number;
  /** When RunLime itself last put the service back (BR-7): time for the first position, but it never puts the question off. */
  broughtBackAt?: number;
  /** The run is left alone until the runner answers Continue, Save or Discard; an emergency link's positions are not its own. */
  askedAt?: number;
  /** IR13-03: it ended with a sign-out and could not be saved. */
  left?: boolean;
}

/** A position up to this much older than Start still counts as Start (the two clocks are never exactly equal). */
export const OLD_FIX_MS = 2_000;
/**
 * Android can hand over its last known positions first, minutes old and perhaps kilometres away, one or a whole batch
 * (IR-13; Android 14 emulator, 22 Dec 2026). They are not part of the run and are never shared.
 *
 * A phone clock that is ahead of GPS time makes live positions look old too. Those are told apart by their pace: live
 * ones arrive as far apart as they were taken, stored ones arrive together. Once that is seen, positions are kept with
 * their time moved to the phone's clock, which Start, Pause and Stop use as well.
 */
export function placeFix(a: { startedAt: number; oldFix?: { t: number; at: number }; clockAheadMs?: number }, t: number, now: number): { t: number; clockAheadMs?: number } | 'old' {
  const local = t + (a.clockAheadMs ?? 0);
  if (local >= a.startedAt - OLD_FIX_MS) return { t: local };
  const apart = a.oldFix ? t - a.oldFix.t : 0;
  if (!a.oldFix || apart < 500 || Math.abs(now - a.oldFix.at - apart) > Math.max(500, apart * 0.25) || now < a.startedAt) return 'old';
  return { t: now, clockAheadMs: now - t };
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(RUN_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  stopOverdue(); // BR-5: a request that hung while the phone slept makes room for this position
  // The emergency link uses the same positions, with or without a run (it returns at once when there is none).
  void sendLinkFix(data.locations.at(-1)!).catch(() => undefined);
  // After Stop (or with no run at all) late fixes are dropped, even if the location service hasn't stopped yet.
  let a = activeRun();
  if (!a || a.stopRequestedAt || a.askedAt) return;
  const locations: Location.LocationObject[] = [];
  const now = Date.now();
  for (const l of data.locations) {
    const place = placeFix(a, l.timestamp, now);
    if (place === 'old') {
      if (!a.oldFix || l.timestamp > a.oldFix.t) setState('active', (a = { ...a, oldFix: { t: l.timestamp, at: now } }) satisfies ActiveRun);
      continue;
    }
    if (place.clockAheadMs !== undefined) setState('active', (a = { ...a, clockAheadMs: place.clockAheadMs }) satisfies ActiveRun);
    locations.push(place.t === l.timestamp ? l : { ...l, timestamp: place.t });
  }
  if (!locations.length) return;
  appendPoints(locations.map((l) => ({ t: l.timestamp, lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? null })));
  if (LOCK_SCREEN_IN_BUILD) await updateLockScreenStats();
  const current = activeRun();
  if (!current || current.id !== a.id || current.stopRequestedAt) return;
  if (current.guided) {
    const live = liveSummary();
    if (!live || live.paused || live.autoPaused) return quietCoach();
    try {
      const result = nextCue(current.guided.workout, live.movingS, live.distanceM);
      setState('active', { ...current, guided: { ...current.guided, workout: result.workout } });
      const tick = { ...live, avgPaceSPerKm:live.avgPaceSPerKm };
      if (current.guided.coach) {
        // Personal Coach session: every cue is spoken and vibrates; spoken updates (if on) carry on around it.
        const cue = result.cues[0]?.text;
        if (cue) sessionCue(cue, coachRules.guided.vibrateMs);
        if (current.coach && current.coach.mode !== 'off') await coachOnFixes(a.id, current.coach, tick, Date.now());
      } else if (current.coach && current.coach.mode !== 'off') {
        await coachOnFixes(a.id, current.coach, tick, Date.now(), { index:result.workout.state.index, text:result.cues[0]?.text });
      }
    } catch { /* A rejected sample cannot interrupt recording. */ }
    return;
  }
  if (a.coach && a.coach.mode !== 'off') {
    const live = liveSummary();
    await coachOnFixes(a.id, a.coach, live && { distanceM: live.distanceM, movingS: live.movingS, elapsedS: live.elapsedS, avgPaceSPerKm: live.avgPaceSPerKm, paused: live.paused, autoPaused: live.autoPaused }).catch(() => null);
  }
});

/**
 * Lock-screen stats (owner A5.3, free; message 2026-12-12-01): while the app is in the background, the recording
 * notification shows the run's moving time and distance, updated at most every LOCK_SCREEN_EVERY_MS when fixes arrive.
 * Android only. It calls `runLimeUpdateNotificationAsync`, added by our expo-location patch
 * (patches/expo-location@57.0.21.patch): it changes only the notification text and never starts, stops or restarts
 * location updates or the foreground service. (The first version re-sent the location options instead; if that landed
 * as the phone was unlocked, it restarted recording. Prime suspect for the run screen falling over after unlock in
 * emulator run 49213971617.)
 * Errors are ignored: recording never depends on it.
 * Off switch (message 2026-12-12-02): setting `tracker.lockscreen_stats_enabled` (default on), read when a run starts.
 * When it is off the app never calls the patched code paths, so the notification behaves exactly as before the patch.
 */
export const LOCK_SCREEN_SETTING = 'tracker.lockscreen_stats_enabled';
/**
 * Back in for the Phase 6 build (message 2026-12-13-06 §1.5), with patches/expo-location@57.0.21.patch in package.json.
 * It must pass the lock-screen emulator flow (10+ minutes locked); if it does not, set this to false and report first.
 */
export const LOCK_SCREEN_IN_BUILD = true;
export const DEFAULT_WEIGHT_SETTING = 'runs.default_weight_kg';
export async function defaultWeightKg(): Promise<number> {
  const v = Number(await readPublicSetting(DEFAULT_WEIGHT_SETTING, GENERAL_ESTIMATE_KG));
  return Number.isFinite(v) && v >= 30 && v <= 250 ? v : GENERAL_ESTIMATE_KG;
}
export async function lockScreenStatsEnabled(): Promise<boolean> {
  return (await readPublicSetting(LOCK_SCREEN_SETTING, true)) !== false;
}
export const LOCK_SCREEN_EVERY_MS = 5_000;
type LockScreenNative = {
  runLimeUpdateNotificationAsync: (body: string) => Promise<boolean>;
  /** T-4: false when nothing records or shares any more although Android still lists the task. */
  runLimeServiceRunningAsync?: () => Promise<boolean>;
};
/** The patched expo-location module, or null when this build lacks the patch (then lock-screen stats stay off). */
export function lockScreenNative(): LockScreenNative | null {
  try {
    // Loaded on first use (expo-location's own native module); a build without it simply has no lock-screen stats.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- lazy: only when a run is recording in the background
    const m = (require('expo-location/build/ExpoLocation') as { default?: Partial<LockScreenNative> | null }).default;
    return m && typeof m.runLimeUpdateNotificationAsync === 'function' ? (m as LockScreenNative) : null;
  } catch {
    return null;
  }
}
let lastLockScreenUpdate = 0;
/**
 * IR-09: does Android have the recording notification? null = not known (yet). Two failed updates in a row = missing.
 * It cannot see a notification that the phone itself hides, only that Android has no recording service to show one for.
 */
let cardFailures = 0;
export const recordingCardMissing = (): boolean => cardFailures >= 2;
/** "12:34 · 2.35 km · 5:20 /km" (time, distance, average pace), then "· Paused" or "· Auto-paused" when stopped. */
export function lockScreenText(s: { movingS: number; distanceM: number; avgPaceSPerKm: number | null; paused: boolean; autoPaused?: boolean }): string {
  const pace = s.avgPaceSPerKm === null ? '' : ` · ${formatPace(s.avgPaceSPerKm)} /km`;
  const state = s.paused ? ' · Paused' : s.autoPaused ? ' · Auto-paused' : '';
  return `${formatDuration(s.movingS)} · ${(s.distanceM / 1000).toFixed(2)} km${pace}${state}`;
}
/** `force`: at once, also with the app open (Pause, Resume, Stop and the run screen's check). */
export async function updateLockScreenStats(now = Date.now(), force = false): Promise<boolean> {
  if (Platform.OS !== 'android' || (!force && AppState.currentState === 'active')) return false;
  if (activeRun()?.lockScreen === false) return false;
  if (!force && now - lastLockScreenUpdate < LOCK_SCREEN_EVERY_MS) return false;
  const live = liveSummary(now);
  if (!live) return false;
  try {
    const native = lockScreenNative();
    if (!native) throw new Error('notification update unavailable (unpatched build)');
    const text = lockScreenText(live) + (activeRun()?.stopRequestedAt ? ' · Stopped' : '');
    const shown = await native.runLimeUpdateNotificationAsync(text);
    // IR-09: only an update that worked counts, so a failed one is tried again with the next position.
    cardFailures = shown ? 0 : cardFailures + 1;
    if (shown) lastLockScreenUpdate = now;
    return shown;
  } catch (e) {
    // Recording never depends on this; the warning shows in the device log for the emulator check.
    console.warn(`lock-screen stats: ${(e instanceof Error ? e.message : String(e)).replace(/\s*\n\s*/g, ' | ')}`); // one line, cause included
    return false;
  }
}

/**
 * "Show it again" on the run screen: asks Android to put the recording service and its notification back. It never answers
 * for the runner: a run that waits for Continue, Save or Discard stays waiting, also when that starts while Android is busy.
 */
export async function restoreRecordingCard(): Promise<boolean> {
  const id = recording() ? activeRun()?.id : undefined;
  if (!id) return false;
  try {
    await startUpdates();
  } catch {
    return false;
  }
  await new Promise((r) => setTimeout(r, 1_500)); // Android starts the service in its own time
  if (!recording()) {
    // Stopped, or asked about, meanwhile: the service goes off again, or back to the emergency link.
    await stopLocationUpdatesSafely();
    return false;
  }
  return activeRun()?.id === id && updateLockScreenStats(Date.now(), true);
}

/**
 * T-4 (owner's walk, 23 Dec 2026): the phone can end RunLime's process during a run. Android then keeps the location task but
 * not its service, so nothing records and the run card is gone. A run whose last position is at most this old goes on by
 * itself when RunLime is opened. After longer the runner is asked (Continue, Save or Discard): the run may be long over.
 */
export const GOES_ON_MS = 3600_000;
function goesOn(a: ActiveRun | null, now: number): boolean {
  if (!a || a.stopRequestedAt || a.askedAt) return false;
  const resumedAt = a.pauses.at(-1)?.[1] ?? 0;
  return a.pausedSince !== null || now - Math.max(lastPoint()?.t ?? a.startedAt, resumedAt, a.continuedAt ?? 0) <= GOES_ON_MS;
}
/** How long Android may take to show the service after it was asked for, and when that was. */
const SERVICE_START_MS = 1_500;
let serviceAskedAt = 0;
let bringing: Promise<boolean> | null = null;
/**
 * T-4: every time RunLime comes to the front, whatever screen is open: if a run or an emergency link is on and its service
 * is gone, the service and its card are put back, without a question or a button. true = nothing is missing (any more).
 */
export function bringBackService(now = Date.now()): Promise<boolean> {
  bringing ??= putBack(now).finally(() => {
    bringing = null;
  });
  return bringing;
}
async function putBack(now: number): Promise<boolean> {
  const wanted = () => {
    if (goesOn(activeRun(), now)) return 'run';
    return linkOn() ? 'link' : null; // a run that is over or being asked about is left alone, the link never is (BR-7)
  };
  if (Platform.OS !== 'android' || !wanted()) return true;
  const there = async () => (await lockScreenNative()?.runLimeServiceRunningAsync?.()) ?? true; // a build without the patch can't tell
  const settle = () => new Promise((r) => setTimeout(r, SERVICE_START_MS)); // Android starts the service in its own time
  try {
    if (await there()) return true;
    if (Date.now() - serviceAskedAt < SERVICE_START_MS) {
      await settle();
      if (await there()) return true;
    }
    const what = wanted(); // it may have been stopped meanwhile
    if (!what) return true;
    console.warn(`run tracker: the phone ended the service of the ${what}; it is started again`);
    if (what === 'run') await startAgain('broughtBackAt', now);
    else await startLinkUpdates();
    await settle();
    if (!wanted()) {
      await stopLocationUpdatesSafely();
      return true;
    }
    if (await there()) {
      cardFailures = 0;
      if (what === 'run') await updateLockScreenStats(Date.now(), true);
      return true;
    }
  } catch (e) {
    console.warn('run tracker: the service could not be started again', e instanceof Error ? e.message : String(e));
  }
  cardFailures = 2; // the run screen offers "Show it again"
  return false;
}

const stored = () => getState<ActiveRun>('active');
/** The same as `left`, for a phone so full that not even that can be written. */
let leftId: string | undefined;
const isLeft = (a: ActiveRun) => !!a.left || a.id === leftId;
/** The recording of the account signed in now. One that waits to be saved for another account is never seen here (IR13-03); a
 *  sign-in that only expired does not end a recording. */
export function activeRun(): ActiveRun | null {
  const a = stored();
  if (!a?.owner) return a;
  const who = runOwner();
  return who === a.owner || (!who && !isLeft(a)) ? a : null;
}

/** The words of the recording notification follow what is recorded: a walk never says run (FA-02). */
const updateOptions = (what: ActivityType): Location.LocationTaskOptions => ({
  accuracy: Location.Accuracy.High,
  timeInterval: SAMPLING.timeIntervalMs,
  distanceInterval: SAMPLING.distanceIntervalM,
  activityType: Location.ActivityType.Fitness,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: `RunLime is recording your ${what}`,
    notificationBody: `Tap to see your ${what}. Stop the ${what} in the app to end recording.`,
    notificationColor: '#3F7D0F',
    killServiceOnDestroy: false,
  },
});
async function startUpdates() {
  serviceAskedAt = Date.now();
  await Location.startLocationUpdatesAsync(RUN_TASK, updateOptions(activeRun()?.activity ?? 'run'));
  const link = linkOn();
  if (link) void linkCard(link.expires);
}

/**
 * Build 11, item 9: Android gives RunLime one location service, and the run has it. Without a run the emergency link uses
 * the same one with its own words; its positions are never stored. distanceInterval 0: someone lying still keeps sending.
 */
const LINK_OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.High,
  timeInterval: 10_000,
  distanceInterval: 0,
  activityType: Location.ActivityType.Fitness,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: 'You are sharing where you are',
    notificationBody: 'Your emergency link is on. It ends after 6 hours, or when you stop it. Open RunLime to stop sharing.',
    notificationColor: '#B91C1C',
    killServiceOnDestroy: false,
  },
};
async function startLinkUpdates() {
  serviceAskedAt = Date.now();
  leaveForQuestion();
  await Location.startLocationUpdatesAsync(RUN_TASK, LINK_OPTIONS);
}
/** Shown, and taken away again if the link was stopped meanwhile. */
const linkCard = (expires: number) => showLinkCard(true, expires).then(() => (linkOn() ? undefined : showLinkCard(false)));
const recording = () => {
  const a = activeRun();
  return !!a && !a.stopRequestedAt && !a.askedAt;
};
/** From here the run in progress waits for its runner's answer. */
function leaveForQuestion() {
  const a = activeRun();
  if (a && !a.stopRequestedAt && !a.askedAt) setState('active', { ...a, askedAt: Date.now() } satisfies ActiveRun);
}
linkNeedsLocation(async () => {
  const link = linkOn();
  if (recording()) return link ? linkCard(link.expires) : showLinkCard(false);
  if (!link) return void (await stopLocationUpdatesSafely());
  await startLinkUpdates();
});

export type StartResult = { ok: true } | { ok: false; reason: 'denied' | 'services_off' | 'failed' | 'unfinished' };

/**
 * B10 (message 2026-12-12-03 §2f): the checks Start needs, with no side effects, so the run screen validates before
 * it saves preferences or asks for the step permission. startRun repeats them (cheap once granted).
 */
export async function preflightStart(): Promise<StartResult | null> {
  if (activeRun()) return { ok: false, reason: 'unfinished' };
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
  if (!(await Location.hasServicesEnabledAsync())) return { ok: false, reason: 'services_off' };
  return null;
}

export async function startRun(
  autoPause: boolean,
  link?: { eventId: string; name: string } | null,
  extra: { activity?: ActivityType; coach?: CoachConfig; guided?: Guided } = {},
): Promise<StartResult> {
  // Never wipe a run that hasn't been saved or discarded yet.
  if (activeRun()) return { ok: false, reason: 'unfinished' };
  const defaultKgP = defaultWeightKg(); // read while the permission check runs; never delays Start by itself
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
  if (!(await Location.hasServicesEnabledAsync())) return { ok: false, reason: 'services_off' };
  const lockScreen = LOCK_SCREEN_IN_BUILD && Platform.OS === 'android' ? await lockScreenStatsEnabled() : false;
  if (!makeRoom()) return { ok: false, reason: 'failed' };
  cardFailures = 0;
  const defaultKg = await defaultKgP;
  resetCoach();
  setState('active', {
    id: Crypto.randomUUID(),
    owner: runOwner(),
    startedAt: Date.now(),
    pauses: [],
    pausedSince: null,
    autoPause,
    lockScreen,
    defaultKg,
    ...(link === undefined ? {} : { link }),
    ...(extra.activity ? { activity: extra.activity } : {}),
    ...(extra.guided ? { guided:extra.guided } : {}),
    ...(extra.coach ? { coach: extra.coach } : {}),
  } satisfies ActiveRun);
  try {
    await startUpdates();
    return { ok: true };
  } catch {
    clearActive();
    return { ok: false, reason: 'failed' };
  }
}

export function pauseRun() {
  quietCoach();
  const a = activeRun();
  if (a && !a.pausedSince) setState('active', { ...a, pausedSince: Date.now() });
  void updateLockScreenStats(Date.now(), true);
}
export function resumeRun() {
  const a = activeRun();
  if (a?.pausedSince) setState('active', { ...a, pauses: [...a.pauses, [a.pausedSince, Date.now()]], pausedSince: null });
  void updateLockScreenStats(Date.now(), true);
}
/**
 * C1 (owner retest, message 2026-12-13-02): switching auto-pause during a run applies from that moment only. The
 * change is stored with the run (like pauses), so time already counted never changes.
 */
export function setAutoPause(on: boolean, now = Date.now()) {
  const a = activeRun();
  if (!a || a.autoPause === on) return;
  setState('active', {
    ...a,
    autoPause: on,
    autoPauseAtStart: a.autoPauseAtStart ?? a.autoPause,
    autoPauseChanges: [...(a.autoPauseChanges ?? []), [now, on]],
  } satisfies ActiveRun);
}
/** The auto-pause options for summarise: the mode at Start plus every switch since. */
function autoPauseOpts(a: ActiveRun): { autoPause: boolean; autoPauseChanges: [number, boolean][] } {
  return { autoPause: a.autoPauseAtStart ?? a.autoPause, autoPauseChanges: a.autoPauseChanges ?? [] };
}

/** Live numbers for the run in progress, from the points recorded so far. */
export function liveSummary(now = Date.now()): (RunSummary & { paused: boolean }) | null {
  const a = activeRun();
  if (!a) return null;
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, now]] : a.pauses;
  return { ...summarise(activePoints(), { startedAt: a.startedAt, now, pauses, ...autoPauseOpts(a), live: true }), paused: a.pausedSince !== null };
}

/** A run whose recording was stopped from outside (app swiped away, battery saver): numbers up to its last fix. */
export function unfinishedSummary(): (RunSummary & { endedAt: number }) | null {
  const a = activeRun();
  if (!a) return null;
  const points = activePoints();
  // After a confirmed Stop the run ends when the runner stopped it (no fixes are kept after that).
  const endedAt = a.stopRequestedAt ?? (points.length ? points[points.length - 1]!.t : a.startedAt);
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, endedAt]] : a.pauses;
  return { ...summarise(points, { startedAt: a.startedAt, now: endedAt, pauses, ...autoPauseOpts(a) }), endedAt };
}

/** Time of the last recorded fix (the run's start before the first fix). */
export function lastFixAt(): number | null {
  const a = activeRun();
  if (!a) return null;
  const points = activePoints();
  return points.length ? points[points.length - 1]!.t : a.startedAt;
}

/** The newest position of the run in progress, for the dot on the map; `stale` after STALE_AFTER_MS without a new one. */
export function lastPosition(now = Date.now()): { lat: number; lng: number; accuracyM: number | null; stale: boolean } | null {
  const p = activeRun() ? lastPoint() : null;
  return p ? { lat: p.lat, lng: p.lng, accuracyM: p.acc, stale: now - p.t > STALE_AFTER_MS } : null;
}

/**
 * Watchdog for the open run screen (B5.6 emulator check, 11 Dec): after a force-stop, Android can restart the app
 * with the task still registered but the location service refused, so no fix ever arrives. True when the run has had
 * no fix for STALE_AFTER_MS (STALE_FIRST_FIX_MS before the first fix, for a slow GPS start). A tunnel can also cause
 * this: the prompt then offers "Continue recording" and goes away by itself when fixes come back.
 */
export const STALE_FIRST_FIX_MS = FIRST_FIX_MS;
export function runLooksStalled(now = Date.now()): boolean {
  const a = activeRun();
  // B2 (message 2026-12-12-03 §2f): never while paused (standing indoors with no fix is fine) or while stopping.
  if (!a || a.pausedSince || a.stopRequestedAt) return false;
  const hasFix = activePoints().length > 0;
  const last = lastFixAt() ?? now;
  // After "Continue recording" (external review T1, message 2026-12-12-03 §2e): measure from the tap, with the
  // first-fix allowance, until a new fix arrives; otherwise the prompt came straight back.
  const startedAgain = Math.max(a.continuedAt ?? 0, a.broughtBackAt ?? 0);
  if (startedAgain > last) return now - startedAgain > STALE_FIRST_FIX_MS;
  // After Resume, measure from the Resume tap: a pause with no fixes is not a stall.
  const resumedAt = a.pauses.length ? a.pauses[a.pauses.length - 1]![1] : 0;
  return now - Math.max(last, resumedAt) > (hasFix ? STALE_AFTER_MS : STALE_FIRST_FIX_MS);
}

/** Restart recording for the same run (the time without positions is said, T-5). Only from the open app (foreground service rule). */
export async function continueRun(): Promise<boolean> {
  const before = activeRun();
  if (!before) return false;
  try {
    await startAgain('continuedAt', Date.now());
    const a = activeRun();
    // Continue is the only thing that ends the waiting, and only once the service has started: a start that fails leaves a
    // run that still waits and takes no positions. Never a new Stop or question that came meanwhile, or another run's.
    if (a?.id === before.id) {
      const answered = (k: 'askedAt' | 'stopRequestedAt') => a[k] !== undefined && a[k] === before[k];
      if (answered('askedAt') || answered('stopRequestedAt')) {
        setState('active', {
          ...a,
          ...(answered('askedAt') ? { askedAt: undefined } : {}),
          ...(answered('stopRequestedAt') ? { stopRequestedAt: undefined } : {}),
        } satisfies ActiveRun);
      }
    }
    return true;
  } catch {
    return false;
  }
}
/**
 * Starts the service again for the run. Like after Start there is time for the first position; `continuedAt` (the runner's own
 * tap) also moves the hour after which RunLime asks, `broughtBackAt` does not. BR-7: a start that fails changes neither, or
 * the question would never come.
 */
async function startAgain(what: 'continuedAt' | 'broughtBackAt', at: number) {
  const before = activeRun();
  // Set first: the run screen must not show "Recording stopped" while Android is starting the service.
  if (before && !(what === 'broughtBackAt' && before.pausedSince)) setState('active', { ...before, [what]: at } satisfies ActiveRun);
  try {
    await startUpdates();
  } catch (e) {
    const a = activeRun();
    if (a && a.id === before?.id) setState('active', { ...a, [what]: before[what] } satisfies ActiveRun);
    throw e;
  }
}

/**
 * A run still recording sends a fix about every 2 s. C2 (owner retest, message 2026-12-13-02): the open run screen's
 * "Recording stopped" prompt shows after 30 s with no fix once the run has fixes (it was 60 s). The slower first-fix
 * allowance (STALE_FIRST_FIX_MS) is unchanged, and a paused or stopping run is never stalled (B2).
 */
export const STALE_AFTER_MS = 30_000;
/** At app start (reopen): no fix for this long means recording had stopped while the app was closed. Unchanged by C2. */
export const LAUNCH_STALE_MS = 60_000;
export type LaunchState = 'none' | 'live' | 'unfinished';
let launchCheck: Promise<LaunchState> | null = null;
let session = 0;

/**
 * A new app session starts each time the app's screens are created (AppLayout mounts), including when RunLime is
 * reopened after a swipe-away while the recording service kept its process (and JavaScript) alive. Owner's walk,
 * message 2026-12-12-03: once-per-process flags then skipped the launch check, so the reopened app showed the
 * calendar instead of the run or the unfinished-run prompt.
 */
export function newAppSession(): number {
  launchCheck = null;
  ++session;
  // Device log only (emulator checks; no personal data): when the app's screens were created again.
  if (activeRun()) console.warn(`run tracker: app session ${session} started during a run`);
  return session;
}
export function appSession(): number {
  return session;
}

/**
 * Once per app start: is there a run in progress, and is it still recording? If the phone stopped it in the last hour, it
 * goes on by itself (T-4, bringBackService). After longer, or when the service will not start: stop any leftover updates
 * (nothing records behind the runner's back) and report 'unfinished' so the app offers Save / Discard.
 * Later calls in the same app session (see newAppSession) return the same answer (a tunnel mid-run never triggers the prompt).
 */
export function checkRunOnLaunch(now = Date.now()): Promise<LaunchState> {
  launchCheck ??= (async () => {
    const a = activeRun();
    if (!a) {
      // Recording still on with no run (a Stop whose service stop failed or hung, then Save or Discard): stop it now.
      // An emergency link that is on gets its service back, also after the phone ended the app.
      if (linkOn() || (await Location.hasStartedLocationUpdatesAsync(RUN_TASK).catch(() => false))) await stopLocationUpdatesSafely();
      return 'none';
    }
    // Stop was confirmed but the run wasn't saved or discarded (app closed in between): make sure recording is off.
    if (a.stopRequestedAt) {
      await stopLocationUpdatesSafely();
      return 'unfinished';
    }
    const running = await Location.hasStartedLocationUpdatesAsync(RUN_TASK).catch(() => false);
    // B2: a paused run whose recording service is still on is live, however long ago the last fix was.
    if (running && a.pausedSince && !a.askedAt) return 'live';
    const points = activePoints();
    const resumedAt = a.pauses.length ? a.pauses[a.pauses.length - 1]![1] : 0;
    const lastFix = Math.max(points.length ? points[points.length - 1]!.t : a.startedAt, resumedAt, a.continuedAt ?? 0, a.broughtBackAt ?? 0);
    // goesOn too: `broughtBackAt` gives time for a position, it does not move the hour after which RunLime asks (BR-7).
    if (running && goesOn(a, now) && now - lastFix <= LAUNCH_STALE_MS) return 'live';
    if (goesOn(a, now) && (await startAgain('broughtBackAt', now).then(() => true, () => false))) return 'live';
    // Device log only (no personal data): why a run in progress was judged stopped.
    console.warn(`run tracker: launch check says unfinished (recording service on: ${running}, seconds since last fix: ${Math.round((now - lastFix) / 1000)})`);
    if (!goesOn(a, now)) leaveForQuestion();
    await stopLocationUpdatesSafely();
    return 'unfinished';
  })();
  return launchCheck;
}
/** Test hook: forget the launch check. */
export function resetLaunchCheck() {
  launchCheck = null;
}

function toLocalRun(a: ActiveRun, s: RunSummary, endedAt: number, opts: { steps: number | null; weightKg: number | null }): Omit<LocalRun, 'synced'> {
  const activity = a.activity ?? 'run';
  const cal = estimateCalories(s.distanceM, s.movingS, opts.weightKg, a.defaultKg ?? GENERAL_ESTIMATE_KG, activity);
  return {
    id: a.id,
    started_at: new Date(a.startedAt).toISOString(),
    ended_at: new Date(endedAt).toISOString(),
    distance_m: s.distanceM,
    moving_seconds: s.movingS,
    elapsed_seconds: s.elapsedS,
    avg_pace_sec_per_km: s.avgPaceSPerKm,
    splits: s.splits,
    steps: opts.steps,
    calories_est: cal.kcal,
    calories_basis: cal.basis,
    route_polyline: encodePolyline(s.route),
    route_times_s: routeTimes(s.route, a.startedAt),
    route_breaks: s.routeBreaks.length ? s.routeBreaks : null,
    missing_seconds: s.missingS,
    point_count: s.route.length,
    event_id: a.link === undefined ? null : a.link === null ? NOT_LINKED : a.link.eventId,
    activity_type: activity,
  };
}

/** Slice 6.28: the best average pace of earlier tracked runs (not walks) of at least PB_MIN_M on this phone, or null. */
export function bestTrackedPaceS(): number | null {
  const paces = localRuns()
    .filter((r) => (r.activity_type ?? 'run') === 'run' && r.distance_m >= PB_MIN_M && r.avg_pace_sec_per_km)
    .map((r) => r.avg_pace_sec_per_km!);
  return paces.length ? Math.min(...paces) : null;
}

/**
 * Slice 6.28: Run or Walk changed on the summary. Calories are worked out again for the new activity, with the same
 * weight (the basis says whether it was the runner's own weight or the standard one).
 */
export function withActivity(run: Omit<LocalRun, 'synced'>, activity: ActivityType, weightKg: number | null): Omit<LocalRun, 'synced'> {
  const kg = run.calories_basis === 'weight' ? weightKg : null;
  const cal = estimateCalories(run.distance_m, run.moving_seconds, kg, activeRun()?.defaultKg ?? GENERAL_ESTIMATE_KG, activity);
  return { ...run, activity_type: activity, calories_est: cal.kcal, calories_basis: cal.basis };
}

/** The unfinished run as a finished one (ends at its last fix; steps unknown), ready for Save. */
export function finishUnfinishedRun(weightKg: number | null): Omit<LocalRun, 'synced'> | null {
  const a = activeRun();
  const s = unfinishedSummary();
  if (!a || !s) return null;
  void stopUpdates();
  return toLocalRun(a, s, s.endedAt, { steps: null, weightKg });
}

/** Stops recording and returns the finished run (not saved yet: the runner chooses Save or Discard). */
/**
 * Stop always finishes (owner's walk, message 2026-12-12-03): the summary is computed from what is already saved on the
 * phone, straight away and without waiting for Android. Stopping the location service happens in the background with
 * a time limit; if it fails or hangs, the run still ends here and the next app start stops the service again
 * (checkRunOnLaunch: recording on with no run, or a confirmed Stop not yet saved).
 */
export const STOP_TIMEOUT_MS = 5_000;
export function stopRun(opts: { steps: number | null; weightKg: number | null }): Omit<LocalRun, 'synced'> | null {
  const a = activeRun();
  if (!a) return null;
  const now = Date.now();
  setState('active', { ...a, stopRequestedAt: now } satisfies ActiveRun);
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, now]] : a.pauses;
  const s = summarise(activePoints(), { startedAt: a.startedAt, now, pauses, ...autoPauseOpts(a) });
  // If Android is slow to stop the service, its notification says Stopped meanwhile.
  void updateLockScreenStats(now, true);
  void stopLocationUpdatesSafely();
  return toLocalRun(a, s, now, opts);
}

/**
 * The run no longer needs the location service: it stops, or goes on for the emergency link alone. Never throws and never
 * waits longer than STOP_TIMEOUT_MS. true = done.
 */
export async function stopLocationUpdatesSafely(timeoutMs = STOP_TIMEOUT_MS): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<'timeout'>((resolve) => {
    timer = setTimeout(() => resolve('timeout'), timeoutMs);
  });
  const stop = (async () => {
    if (linkOn()) {
      await startLinkUpdates();
      void showLinkCard(false);
      return 'stopped' as const;
    }
    if (await TaskManager.isTaskRegisteredAsync(RUN_TASK)) await Location.stopLocationUpdatesAsync(RUN_TASK);
    return 'stopped' as const;
  })();
  try {
    const r = await Promise.race([stop, timeout]);
    if (r === 'timeout') console.warn('[tracker] stopping location updates timed out; it is retried at the next app start');
    return r === 'stopped';
  } catch (e) {
    console.warn('[tracker] stopping location updates failed; it is retried at the next app start', e);
    return false;
  } finally {
    clearTimeout(timer);
  }
}
/**
 * B4 (message 2026-12-12-03 §2f): signing out during a run. The run in progress is ended and kept (it then uploads to
 * the account that recorded it before the phone's runs are cleared; nothing is lost), and the location service is
 * stopped with the same 5 s limit as Stop, so no recording or "RunLime is recording" notification is left behind.
 * Never throws; never waits longer than STOP_TIMEOUT_MS for Android.
 */
export async function endRecordingForSignOut(): Promise<void> {
  try {
    const run = activeRun() ? stopRun({ steps: null, weightKg: null }) : null;
    if (run) keepFinishedRun(run);
    else keepLeftRecordings();
  } catch (e) {
    console.warn('[tracker] could not keep the run in progress at sign-out', e);
    leave();
  }
  await stopLocationUpdatesSafely();
}
/** IR13-03: the recording that ended with a sign-out could not be saved (a full phone). It stays here, for its own account. */
function leave() {
  try {
    const a = stored();
    if (!a) return;
    leftId = a.id;
    setState('active', { ...a, left: true } satisfies ActiveRun);
  } catch {
    // Not even that can be written: `leftId` holds while RunLime is open.
  }
}
/** Saves a recording that was left, for the account that made it: up to the sign-out, once. */
function saveLeft(a: ActiveRun, points: TrackPoint[], done: () => void): boolean {
  try {
    if (!runKnown(a.id)) {
      const endedAt = a.stopRequestedAt ?? points.at(-1)?.t ?? a.startedAt;
      const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, endedAt]] : a.pauses;
      const run = toLocalRun(a, summarise(points, { startedAt: a.startedAt, now: endedAt, pauses, ...autoPauseOpts(a) }), endedAt, { steps: null, weightKg: null });
      saveRun(run, a.owner ?? null);
      linkPlan(a, run);
    }
    done();
    return true;
  } catch (e) {
    console.warn('[tracker] a recording that was left at a sign-out still cannot be saved', e);
    return false;
  }
}
/** Tried again whenever somebody signs in and before a new recording. Whoever that is: the run is saved for its own account. */
export function keepLeftRecordings(): void {
  for (const x of leftRecordings()) saveLeft(x.active as ActiveRun, x.points, () => setLeftRecordings(leftRecordings().filter((y) => y.active.id !== x.active.id)));
  const a = stored();
  if (a?.owner && (isLeft(a) || (runOwner() !== null && runOwner() !== a.owner))) saveLeft(a, activePoints(), clearActive);
}
/** Before a new recording: one that still can't be saved for another account is put aside, never deleted. */
function makeRoom(): boolean {
  try {
    keepLeftRecordings();
    const a = stored();
    if (a) setLeftRecordings([...leftRecordings().filter((x) => x.active.id !== a.id), { active: a, points: activePoints() }]);
    clearActive();
    return true;
  } catch {
    return false;
  }
}
/** Returns the Personal Coach session date when this outing was a coached session (the caller links it on the phone). */
export function keepFinishedRun(run: Omit<LocalRun, 'synced'>): { coachDate?: string } {
  const active=stored();
  saveRun(run, (active?.id === run.id ? active.owner : null) ?? runOwner());
  clearActive();
  if (active?.id===run.id) linkPlan(active,run);
  return active?.id === run.id && active.guided?.coach ? { coachDate: active.guided.coach.date } : {};
}
function linkPlan(active: ActiveRun, run: Omit<LocalRun, 'synced'>) {
  // Save only the reference locally. The plan validates the actual run again on each replay.
  if (active.guided?.plan && run.activity_type!=='walk') void linkRun(active.guided.plan,run.id).catch(() => undefined);
}
export function discardActiveRun() {
  clearActive();
  void stopUpdates();
}

/** Stop any recording still registered (after Save or Discard on the unfinished-run prompt; a no-op otherwise). */
export async function stopUpdates(): Promise<void> {
  await stopLocationUpdatesSafely();
}
