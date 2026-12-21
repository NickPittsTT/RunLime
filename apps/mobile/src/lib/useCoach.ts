import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { parseSeasonOverrides } from '@runlime/shared/training';
import { useSession } from '@/state/session';
import { nudgeDate, checkJourney } from './coachJourney';
import { scheduleNudge } from './coachAlerts';
import { advance, allOutings, loadCoach, saveCoach, type CoachData, type PhoneOuting } from './coachStore';
import { localRuns } from './runDb';
import { usePublicSettings } from './settings';

/** Outings saved on this phone (never the server: Coach stays offline). */
export function phoneRuns(): PhoneOuting[] {
  try { return localRuns(); } catch { return []; }
}
/** Coach data for a screen: loaded on focus, brought up to date (weeks, milestones, challenge) and saved when changed. */
export function useCoach() {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const settings = usePublicSettings(true);
  const overrides = settings?.['coach.season_overrides'];
  const [data, setData] = useState<CoachData | null>(null);
  const [runs, setRuns] = useState<PhoneOuting[]>([]);
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    void loadCoach(user).then((stored) => {
      if (!active) return;
      const saved = phoneRuns();
      const next = checkJourney(advance(stored), saved, undefined, parseSeasonOverrides(overrides));
      setRuns(saved);
      setData(next);
      if (next !== stored) void saveCoach(user, next);
    });
    return () => { active = false; };
  }, [user, overrides]));
  const update = (next: CoachData) => { setData(next); void saveCoach(user, next); };
  return { user, data, runs, update, outings: data ? allOutings(data, runs) : [] };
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
