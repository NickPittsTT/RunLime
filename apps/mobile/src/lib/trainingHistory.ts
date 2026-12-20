import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import type { Effort,Recording } from '@runlime/shared/training';
import { loadRuns } from './runSync';

export function useHistory() {
  const [history, setHistory] = useState<Effort[]>();
  const [offline, setOffline] = useState(false);
  const [recordings,setRecordings] = useState<Recording[]>([]);
  const [limited,setLimited] = useState(false);
  useFocusEffect(useCallback(() => {
    let mounted = true;
    let sequence=0;
    let timer:ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      // TT has no daylight saving changes. Re-evaluate streak and plan when midnight passes.
      const ms=Date.now();
      const midnight=Date.parse(new Date(ms-4*3600000).toISOString().slice(0,10)+'T04:00:00Z');
      timer=setTimeout(refresh,midnight+86400000-ms);
      const current=++sequence;
      void loadRuns().then(({ runs, offline }) => {
        if (!mounted || current!==sequence) return;
        setOffline(offline);
        setLimited(runs.length>=500 || runs.some(r=>r.activity_type!=='walk' && (r.speedStatus==='rejected' || !r.activity_type)));
        setRecordings(runs.flatMap((r):Recording[] => r.activity_type==='walk' || r.speedStatus==='rejected' ? [] : [{
          id:r.id,date:r.started_at,endedAt:r.ended_at,type:'run',distanceM:r.distance_m,
          movingS:r.moving_seconds || null,elapsedS:r.elapsed_seconds,speedStatus:r.speedStatus,
        }]));
        setHistory(runs.filter(r => r.distance_m > 0 && r.moving_seconds > 0 && r.elapsed_seconds > 0).map(r => ({
          date: r.started_at, type: r.activity_type ?? 'run', distanceM: r.distance_m,
          movingS: r.moving_seconds, elapsedS: r.elapsed_seconds, speedStatus: r.speedStatus,
          trackedRace: Boolean(r.synced && r.event_id && r.check_in_id),
        })));
      }).catch(() => { if (mounted && current===sequence) { setHistory([]); setRecordings([]); setOffline(true); } });
    }
    refresh();
    const listener=AppState.addEventListener('change',state=>{ if (state==='active') refresh(); });
    return () => { mounted = false; clearTimeout(timer); listener.remove(); };
  }, []));
  return { history, offline, recordings, incomplete:offline || limited };
}
