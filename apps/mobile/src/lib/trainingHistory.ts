import { useEffect, useState } from 'react';
import type { Effort } from '@runlime/shared/training';
import { loadRuns } from './runSync';

export function useHistory() {
  const [history, setHistory] = useState<Effort[]>();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let mounted = true;
    void loadRuns().then(({ runs, offline }) => {
      if (!mounted) return;
      setOffline(offline);
      setHistory(runs.filter(r => r.distance_m > 0 && r.moving_seconds > 0 && r.elapsed_seconds > 0).map(r => ({
        date: r.started_at, type: r.activity_type ?? 'run', distanceM: r.distance_m,
        movingS: r.moving_seconds, elapsedS: r.elapsed_seconds, speedStatus: r.speedStatus,
        trackedRace: Boolean(r.synced && r.event_id && r.check_in_id),
      })));
    }).catch(() => { if (mounted) { setHistory([]); setOffline(true); } });
    return () => { mounted = false; };
  }, []);
  return { history, offline };
}
