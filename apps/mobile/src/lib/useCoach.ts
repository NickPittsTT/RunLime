import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { parseSeasonOverrides } from '@runlime/shared/training';
import { useSession } from '@/state/session';
import { nudgeDate, checkJourney } from './coachJourney';
import { scheduleNudge } from './coachAlerts';
import { CoachUnreadable, advance, allOutings, loadCoach, saveCoach, type CoachData, type PhoneOuting } from './coachStore';
import { localRuns } from './runDb';
import { usePublicSettings } from './settings';
import { coachFailure, startState, type CoachFailure, type StartState } from './workoutStart';

/** Outings saved on this phone (never the server: Coach stays offline). */
export function phoneRuns(): PhoneOuting[] {
  try { return localRuns(); } catch { return []; }
}
/**
 * Coach data for a screen: loaded on focus, brought up to date (weeks, milestones, challenge) and saved when changed.
 * `failed`: the last read did not work (IR12-02); `check` reads again and says whether a guided workout may start.
 */
export function useCoach(on = true) {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const settings = usePublicSettings(true);
  const overrides = settings?.['coach.season_overrides'];
  const [data, setData] = useState<CoachData | null>(null);
  const [failed, setFailed] = useState<CoachFailure>();
  const [runs, setRuns] = useState<PhoneOuting[]>([]);
  const latest = useRef(0);
  const check = useCallback(async (): Promise<StartState> => {
    const mine = ++latest.current;
    let read: { data: CoachData | null; failed?: CoachFailure };
    try {
      if (!user) throw new Error('No account');
      const stored = await loadCoach(user);
      const saved = phoneRuns();
      try {
        const next = checkJourney(advance(stored), saved, undefined, parseSeasonOverrides(overrides));
        if (mine === latest.current) {
          setRuns(saved);
          setData(next);
          if (next !== stored) void saveCoach(user, next).catch(() => undefined);
        }
        read = { data: next };
      } catch {
        throw new CoachUnreadable();
      }
    } catch (e) {
      read = { data: null, failed: coachFailure(e) };
    }
    if (mine === latest.current) setFailed(read.failed);
    return startState(read);
  }, [user, overrides]);
  useFocusEffect(useCallback(() => {
    if (!user || !on) return;
    void check();
    return () => { ++latest.current; };
  }, [user, on, check]));
  // An answer still on its way does not know about this change.
  const update = (next: CoachData) => {
    const mine = ++latest.current;
    setData(next);
    // A pause that this screen did not know of shows at once.
    void saveCoach(user, next).then((kept) => { if (kept !== next && mine === latest.current) setData(kept); }, () => undefined);
  };
  return { user, data, failed, check, runs, update, outings: data ? allOutings(data, runs) : [] };
}
/** App open (app/(app)/_layout.tsx): move the "Keep it going" notice to 3 weeks after the last activity. */
export async function refreshNudge(user: string) {
  try {
    const data = await loadCoach(user);
    await scheduleNudge(nudgeDate(data, allOutings(data, phoneRuns())));
  } catch {
    // Never blocks opening the app.
  }
}
