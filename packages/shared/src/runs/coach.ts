/**
 * Voice coach (slice 6.28, owner message 2026-12-13-06 §2): what to say during a run or walk. Pure and offline; the app
 * calls coachStep on each batch of GPS fixes (this works with the screen locked) and speaks the result.
 *  - Updates: every 1 km or 0.5 km (slice 6.16), optionally the time every 5 or 10 minutes.
 *  - Motivation (mode "coach"): first km, every km, halfway to a goal, the last 500 m of a goal, a new tracked best pace
 *    (gently, once), and finishing. Never the same line twice in a row.
 *  - Safety: nothing in the first 30 s, nothing while paused or auto-paused; one message at a time (the app holds a
 *    message while another is being spoken).
 */
import { VOICE_LINES, type VoiceLine, type VoiceLineCategory } from './voiceLines';

export type ActivityType = 'run' | 'walk';
export const ACTIVITY_LABEL: Record<ActivityType, string> = { run: 'Run', walk: 'Walk' };
export type VoiceMode = 'off' | 'updates' | 'coach';
export const VOICE_MODE_LABEL: Record<VoiceMode, string> = { off: 'Off', updates: 'Updates only', coach: 'Updates + motivation' };
export type TimeEveryMin = 0 | 5 | 10;

export interface CoachConfig {
  mode: VoiceMode;
  every: 'km' | 'half';
  timeEveryMin: TimeEveryMin;
  /** Distance goal in metres (Start screen), or null: halfway and last-500 lines need one. */
  goalM: number | null;
  /** The runner's best average pace (s/km) on earlier tracked runs of at least PB_MIN_M, or null. */
  bestPaceS: number | null;
  activity: ActivityType;
}
export interface CoachState {
  lastMarkM: number;
  lastTimeBlock: number;
  lastLineId: string | null;
  fired: { firstKm: boolean; halfway: boolean; last500: boolean; pb: boolean };
}
export interface CoachTick {
  distanceM: number;
  movingS: number;
  elapsedS: number;
  avgPaceSPerKm: number | null;
  paused: boolean;
  autoPaused: boolean;
}

export const COACH_QUIET_START_S = 30;
/** Best-pace lines only from this far into a run, against earlier runs at least this long. */
export const PB_MIN_M = 2000;

export function newCoachState(): CoachState {
  return { lastMarkM: 0, lastTimeBlock: 0, lastLineId: null, fired: { firstKm: false, halfway: false, last500: false, pb: false } };
}

function spokenDuration(s: number): string {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [h ? part(h, 'hour') : null, m || h ? part(m, 'minute') : null, sec || (!h && !m) ? part(sec, 'second') : null].filter(Boolean).join(' ');
}
function spokenKm(m: number): string {
  const km = m / 1000;
  if (Number.isInteger(km)) return `${km} kilometre${km === 1 ? '' : 's'}`;
  return `${km.toFixed(1)} kilometres`;
}
function paceSentence(p: number | null): string {
  return p && Number.isFinite(p) ? ` Average pace ${spokenDuration(p)} per kilometre.` : '';
}

/** Picks a line of the category that fits the activity, never the one said last. */
export function pickLine(cat: VoiceLineCategory, activity: ActivityType, lastId: string | null, rand: () => number): VoiceLine {
  const pool = VOICE_LINES.filter((l) => l.cat === cat && (!l.for || l.for === activity) && l.id !== lastId);
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))]!;
}

/** One step: what to say now (or null) and the new state. Call it on every batch of fixes. */
export function coachStep(cfg: CoachConfig, state: CoachState, t: CoachTick, rand: () => number = Math.random): { state: CoachState; say: string | null } {
  if (cfg.mode === 'off' || t.paused || t.autoPaused || t.elapsedS < COACH_QUIET_START_S || t.movingS < COACH_QUIET_START_S) return { state, say: null };
  const next: CoachState = { ...state, fired: { ...state.fired } };
  const step = cfg.every === 'half' ? 500 : 1000;
  const mark = Math.floor(t.distanceM / step) * step;
  const parts: string[] = [];
  let crossedKm = false;
  if (mark > 0 && mark > state.lastMarkM) {
    next.lastMarkM = mark;
    crossedKm = Math.floor(t.distanceM / 1000) > Math.floor(state.lastMarkM / 1000);
    parts.push(`${spokenKm(mark)}. Time ${spokenDuration(t.movingS)}.${paceSentence(t.avgPaceSPerKm)}`);
  }
  if (cfg.timeEveryMin > 0) {
    const block = Math.floor(t.movingS / (cfg.timeEveryMin * 60));
    if (block > state.lastTimeBlock) {
      next.lastTimeBlock = block;
      // A distance update said at the same moment already gives the time.
      if (!parts.length) parts.push(`Time ${spokenDuration(block * cfg.timeEveryMin * 60)}. ${spokenKm(Math.floor(t.distanceM / 100) * 100)}.`);
    }
  }
  if (cfg.mode === 'coach') {
    let cat: VoiceLineCategory | null = null;
    const goal = cfg.goalM && cfg.goalM >= 1500 ? cfg.goalM : null;
    if (goal && !state.fired.last500 && t.distanceM >= goal - 500 && t.distanceM < goal) {
      cat = 'last_500';
      next.fired.last500 = true;
      next.fired.halfway = true;
    } else if (goal && !state.fired.halfway && t.distanceM >= goal / 2) {
      cat = 'halfway';
      next.fired.halfway = true;
    } else if (crossedKm) {
      const pbNow = cfg.bestPaceS !== null && t.avgPaceSPerKm !== null && t.distanceM >= PB_MIN_M && t.avgPaceSPerKm < cfg.bestPaceS;
      if (pbNow && !state.fired.pb) {
        cat = 'pb_pace';
        next.fired.pb = true;
      } else if (!state.fired.firstKm) {
        cat = 'first_km';
        next.fired.firstKm = true;
      } else {
        cat = 'km';
      }
    }
    if (cat) {
      const line = pickLine(cat, cfg.activity, state.lastLineId, rand);
      next.lastLineId = line.id;
      parts.push(line.text);
    }
  }
  return { state: next, say: parts.length ? parts.join(' ') : null };
}

/** Said once when the runner stops (nothing when voice is off). */
export function coachFinish(cfg: CoachConfig, state: CoachState, s: { distanceM: number; movingS: number; avgPaceSPerKm: number | null }, rand: () => number = Math.random): string | null {
  if (cfg.mode === 'off') return null;
  const what = cfg.activity === 'walk' ? 'Walk' : 'Run';
  const summary = `${what} finished. ${spokenKm(Math.round(s.distanceM / 10) * 10)} in ${spokenDuration(s.movingS)}.${paceSentence(s.avgPaceSPerKm)}`;
  if (cfg.mode !== 'coach') return summary;
  return `${summary} ${pickLine('finish', cfg.activity, state.lastLineId, rand).text}`;
}

/**
 * State for a run the coach first sees part-way through (the app was reopened mid-run): everything already passed
 * counts as said, so there is no burst of old announcements.
 */
export function catchUpState(cfg: CoachConfig, t: Pick<CoachTick, 'distanceM' | 'movingS' | 'avgPaceSPerKm'>): CoachState {
  const step = cfg.every === 'half' ? 500 : 1000;
  const goal = cfg.goalM && cfg.goalM >= 1500 ? cfg.goalM : null;
  return {
    lastMarkM: Math.floor(t.distanceM / step) * step,
    lastTimeBlock: cfg.timeEveryMin > 0 ? Math.floor(t.movingS / (cfg.timeEveryMin * 60)) : 0,
    lastLineId: null,
    fired: {
      firstKm: t.distanceM >= 1000,
      halfway: goal !== null && t.distanceM >= goal / 2,
      last500: goal !== null && t.distanceM >= goal - 500,
      pb: cfg.bestPaceS !== null && t.avgPaceSPerKm !== null && t.distanceM >= PB_MIN_M && t.avgPaceSPerKm < cfg.bestPaceS,
    },
  };
}
