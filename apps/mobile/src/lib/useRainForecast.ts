import type { Hourly } from '@runlime/shared/training';
import { useEffect, useState } from 'react';
import { useSession } from '@/state/session';
import { refreshRain, trainHourOf, trainingDates } from './coachRain';
import type { CoachData } from './coachStore';

/** The forecast for a Coach screen; also re-schedules the notices when the plan days or the rain answers change. */
export function useRainForecast(data: CoachData): Hourly | null {
  const { session, profile } = useSession();
  const user = session?.user.id ?? '';
  const home = profile?.home_region_id ?? null;
  const [hourly, setHourly] = useState<Hourly | null>(null);
  const key = [trainingDates(data).join(), String(data.weather.alerts), String(trainHourOf(data))].join('|');
  useEffect(() => {
    let active = true;
    if (user) void refreshRain(user, home, data).then((h) => { if (active) setHourly(h); }, () => undefined);
    return () => { active = false; };
  }, [user, home, key]); // eslint-disable-line react-hooks/exhaustive-deps -- `key` holds every part of data used
  return hourly;
}
