import { COACH_QUIET_START_S, catchUpState, coachFinish, coachStep, type CoachConfig, type CoachState, type CoachTick } from '@runlime/shared/runs';
import * as Speech from 'expo-speech';
import { Vibration } from 'react-native';

/**
 * Voice coach on the phone (slice 6.28). Called from the run's location task on every batch of fixes, so it keeps
 * working with the screen locked (the run screen's own timers pause in the background). Speech is on-device only
 * (nothing is sent anywhere), follows the media volume, and asks music to duck while speaking (expo-speech patch).
 * Never over another message: while the phone is still speaking, the newest message waits (at most HOLD_MS).
 * Speech is a nice-to-have: errors are ignored and never touch recording, the timer or Stop.
 */
export const HOLD_MS = 15_000;
let runId: string | null = null;
let state: CoachState | null = null;
let pending: { text: string; at: number; step?: number } | null = null;

export function quietCoach() {
  pending = null;
  try { Speech.stop(); } catch { /* Speech is optional. */ }
}

export function resetCoach() {
  runId = null;
  state = null;
  pending = null;
}

async function speaking(): Promise<boolean> {
  try {
    return await Speech.isSpeakingAsync();
  } catch {
    return false;
  }
}
function say(text: string) {
  try {
    Speech.speak(text);
  } catch {
    // ignored: speech never affects the run
  }
}

/** One batch of fixes. Returns what was spoken (for tests), or null. */
export async function coachOnFixes(id: string, cfg: CoachConfig | undefined, t: CoachTick | null, now = Date.now(), guided?: { index:number; text?:string }): Promise<string | null> {
  if (!cfg || cfg.mode === 'off' || !t) return null;
  if (runId !== id || !state) {
    runId = id;
    pending = null;
    // First sight of this run part-way through (app reopened): start from here, no burst of old announcements.
    state = t.distanceM > 300 ? catchUpState(cfg, t) : catchUpState(cfg, { distanceM: 0, movingS: 0, avgPaceSPerKm: null });
  }
  const r = coachStep(cfg, state, t);
  state = r.state;
  if (guided && pending?.step !== guided.index) pending = null;
  if (guided?.text && t.movingS >= COACH_QUIET_START_S && t.elapsedS >= COACH_QUIET_START_S) {
    pending = { text: guided.text, at: now, step: guided.index };
  } else if (r.say && pending?.step === undefined) pending = { text: r.say, at: now };
  if (!pending) return null;
  if (now - pending.at > HOLD_MS || t.paused || t.autoPaused) {
    pending = null; // stale, or the runner stopped: silent while paused
    return null;
  }
  if (await speaking() || !pending || runId !== id) return null;
  const text = pending.text;
  pending = null;
  say(text);
  return text;
}

/**
 * A Personal Coach session cue ("Run now", "Walk now", "Halfway", "Cool-down"; message 2026-12-21-09 §1): always
 * spoken and felt, even with spoken updates turned off, because the session depends on it. Queued after anything
 * already being said. Called from the location task, so it works with the screen locked.
 */
export function sessionCue(text: string, pattern: readonly number[]) {
  try {
    Vibration.vibrate([...pattern]);
  } catch {
    // vibration is optional
  }
  say(text);
}

/** Said once after Stop (summary, plus a finish line with motivation on). Stops anything still being said first. */
export function coachOnStop(cfg: CoachConfig | undefined, s: { distanceM: number; movingS: number; avgPaceSPerKm: number | null }): string | null {
  try {
    Speech.stop();
  } catch {
    // nothing to stop
  }
  const text = cfg ? coachFinish(cfg, state ?? catchUpState(cfg, { distanceM: 0, movingS: 0, avgPaceSPerKm: null }), s) : null;
  resetCoach();
  if (text) say(text);
  return text;
}
