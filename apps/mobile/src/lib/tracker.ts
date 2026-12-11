import { SAMPLING, estimateCalories, encodePolyline, summarise, type RunSummary } from '@runlime/shared/runs';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { NOT_LINKED, activePoints, appendPoints, clearActive, getState, saveRun, setState, type LocalRun } from './runDb';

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
  startedAt: number;
  pauses: [number, number][];
  pausedSince: number | null;
  autoPause: boolean;
  /** "Link this run to [race]" on Start (owner A5.2): the race, null = switched off, absent = not offered. */
  link?: { eventId: string; name: string } | null;
}

TaskManager.defineTask<{ locations: Location.LocationObject[] }>(RUN_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  appendPoints(data.locations.map((l) => ({ t: l.timestamp, lat: l.coords.latitude, lng: l.coords.longitude, acc: l.coords.accuracy ?? null })));
});

export function activeRun(): ActiveRun | null {
  return getState<ActiveRun>('active');
}

const UPDATE_OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.High,
  timeInterval: SAMPLING.timeIntervalMs,
  distanceInterval: SAMPLING.distanceIntervalM,
  activityType: Location.ActivityType.Fitness,
  pausesUpdatesAutomatically: false,
  showsBackgroundLocationIndicator: true,
  foregroundService: {
    notificationTitle: 'RunLime is recording your run',
    notificationBody: 'Tap to see your run. Stop the run in the app to end recording.',
    notificationColor: '#3F7D0F',
    killServiceOnDestroy: false,
  },
};
function startUpdates() {
  return Location.startLocationUpdatesAsync(RUN_TASK, UPDATE_OPTIONS);
}

export type StartResult = { ok: true } | { ok: false; reason: 'denied' | 'services_off' | 'failed' | 'unfinished' };

export async function startRun(autoPause: boolean, link?: { eventId: string; name: string } | null): Promise<StartResult> {
  // Never wipe a run that hasn't been saved or discarded yet.
  if (activeRun()) return { ok: false, reason: 'unfinished' };
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') return { ok: false, reason: 'denied' };
  if (!(await Location.hasServicesEnabledAsync())) return { ok: false, reason: 'services_off' };
  clearActive();
  setState('active', { id: Crypto.randomUUID(), startedAt: Date.now(), pauses: [], pausedSince: null, autoPause, ...(link === undefined ? {} : { link }) } satisfies ActiveRun);
  try {
    await startUpdates();
    return { ok: true };
  } catch {
    clearActive();
    return { ok: false, reason: 'failed' };
  }
}

export function pauseRun() {
  const a = activeRun();
  if (a && !a.pausedSince) setState('active', { ...a, pausedSince: Date.now() });
}
export function resumeRun() {
  const a = activeRun();
  if (a?.pausedSince) setState('active', { ...a, pauses: [...a.pauses, [a.pausedSince, Date.now()]], pausedSince: null });
}
export function setAutoPause(on: boolean) {
  const a = activeRun();
  if (a) setState('active', { ...a, autoPause: on });
}

/** Live numbers for the run in progress, from the points recorded so far. */
export function liveSummary(now = Date.now()): (RunSummary & { paused: boolean }) | null {
  const a = activeRun();
  if (!a) return null;
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, now]] : a.pauses;
  return { ...summarise(activePoints(), { startedAt: a.startedAt, now, pauses, autoPause: a.autoPause, live: true }), paused: a.pausedSince !== null };
}

/** A run whose recording was stopped from outside (app swiped away, battery saver): numbers up to its last fix. */
export function unfinishedSummary(): (RunSummary & { endedAt: number }) | null {
  const a = activeRun();
  if (!a) return null;
  const points = activePoints();
  const endedAt = points.length ? points[points.length - 1]!.t : a.startedAt;
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, endedAt]] : a.pauses;
  return { ...summarise(points, { startedAt: a.startedAt, now: endedAt, pauses, autoPause: a.autoPause }), endedAt };
}

/** Time of the last recorded fix (the run's start before the first fix). */
export function lastFixAt(): number | null {
  const a = activeRun();
  if (!a) return null;
  const points = activePoints();
  return points.length ? points[points.length - 1]!.t : a.startedAt;
}

/**
 * Watchdog for the open run screen (B5.6 emulator check, 11 Dec): after a force-stop, Android can restart the app
 * with the task still registered but the location service refused, so no fix ever arrives. True when the run has had
 * no fix for STALE_AFTER_MS (STALE_FIRST_FIX_MS before the first fix, for a slow GPS start). A tunnel can also cause
 * this: the prompt then offers "Continue recording" and goes away by itself when fixes come back.
 */
export const STALE_FIRST_FIX_MS = 180_000;
export function runLooksStalled(now = Date.now()): boolean {
  const a = activeRun();
  if (!a) return false;
  const hasFix = activePoints().length > 0;
  return now - (lastFixAt() ?? now) > (hasFix ? STALE_AFTER_MS : STALE_FIRST_FIX_MS);
}

/** Restart recording for the same run (the gap counts as a pause). Only from the open app (foreground service rule). */
export async function continueRun(): Promise<boolean> {
  if (!activeRun()) return false;
  try {
    await startUpdates();
    return true;
  } catch {
    return false;
  }
}

/** A run still recording sends a fix about every 2 s; none for this long at app start means recording had stopped. */
export const STALE_AFTER_MS = 60_000;
export type LaunchState = 'none' | 'live' | 'unfinished';
let launchCheck: Promise<LaunchState> | null = null;

/**
 * Once per app start: is there a run in progress, and is it still recording? If the location service is no longer
 * running, or no fix arrived for STALE_AFTER_MS, recording stopped while the app was closed: stop any leftover
 * updates (nothing records behind the runner's back) and report 'unfinished' so the app offers Save / Discard.
 * Later calls in the same app session return the same answer (a tunnel mid-run never triggers the prompt).
 */
export function checkRunOnLaunch(now = Date.now()): Promise<LaunchState> {
  launchCheck ??= (async () => {
    const a = activeRun();
    if (!a) return 'none';
    const running = await Location.hasStartedLocationUpdatesAsync(RUN_TASK).catch(() => false);
    const points = activePoints();
    const lastFix = points.length ? points[points.length - 1]!.t : a.startedAt;
    if (running && now - lastFix <= STALE_AFTER_MS) return 'live';
    if (await TaskManager.isTaskRegisteredAsync(RUN_TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(RUN_TASK).catch(() => undefined);
    return 'unfinished';
  })();
  return launchCheck;
}
/** Test hook: forget the launch check. */
export function resetLaunchCheck() {
  launchCheck = null;
}

function toLocalRun(a: ActiveRun, s: RunSummary, endedAt: number, opts: { steps: number | null; weightKg: number | null }): Omit<LocalRun, 'synced'> {
  const cal = estimateCalories(s.distanceM, s.movingS, opts.weightKg);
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
    point_count: s.route.length,
    event_id: a.link === undefined ? null : a.link === null ? NOT_LINKED : a.link.eventId,
  };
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
export async function stopRun(opts: { steps: number | null; weightKg: number | null }): Promise<Omit<LocalRun, 'synced'> | null> {
  if (await TaskManager.isTaskRegisteredAsync(RUN_TASK)) await Location.stopLocationUpdatesAsync(RUN_TASK);
  const a = activeRun();
  if (!a) return null;
  const now = Date.now();
  const pauses: [number, number][] = a.pausedSince ? [...a.pauses, [a.pausedSince, now]] : a.pauses;
  const s = summarise(activePoints(), { startedAt: a.startedAt, now, pauses, autoPause: a.autoPause });
  return toLocalRun(a, s, now, opts);
}
export function keepFinishedRun(run: Omit<LocalRun, 'synced'>) {
  saveRun(run);
  clearActive();
}
export function discardActiveRun() {
  clearActive();
  void stopUpdates();
}

/** Stop any recording still registered (after Save or Discard on the unfinished-run prompt; a no-op otherwise). */
export async function stopUpdates(): Promise<void> {
  if (await TaskManager.isTaskRegisteredAsync(RUN_TASK).catch(() => false)) await Location.stopLocationUpdatesAsync(RUN_TASK).catch(() => undefined);
}
