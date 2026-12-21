import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { z } from 'zod';
import { RaceMap } from '@/components/RaceMap';
import { Button, Notice, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { usePublicSettings, settingNumber } from '@/lib/settings';
import { lastUpdate } from '@/lib/liveAlerts';

// MR7-01: the link stays open through gaps; the last known position comes with its time and a stale flag.
const fix = z.object({ lat:z.number().nullable(),lng:z.number().nullable(),at:z.iso.datetime({ offset:true }).nullable(),
  stale:z.boolean().optional(),remaining:z.number().positive() });
export default function Live() {
  const { id } = useLocalSearchParams<{ id:string }>();
  return <Position key={id} id={id} />;
}
function Position({ id }: { id:string }) {
  const [foreground,setForeground] = useState(AppState.currentState==='active');
  const [follow,setFollow] = useState(true);
  const [point,setPoint] = useState<z.infer<typeof fix>>();
  const settings = usePublicSettings();
  const gap = settingNumber(settings,'live.interval_seconds',12);
  const staleSeconds = settingNumber(settings,'live.stale_seconds',45);
  const [now,setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()),5000);
    return () => clearInterval(t);
  },[]);
  useEffect(() => {
    const listener = AppState.addEventListener('change',state => {
      setForeground(state==='active');
      if (state!=='active') setPoint(undefined);
    });
    return () => listener.remove();
  },[]);
  useEffect(() => {
    if (!foreground) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;
    async function read() {
      const start = Date.now();
      if (!z.uuid().safeParse(id).success) return;
      try {
        const { data } = await supabase.rpc('read_live',{ p_id:id });
        if (!active) return;
        const p = fix.safeParse(data);
        const remaining = p.success ? p.data.remaining*1000 - (Date.now()-start) : 0;
        clearTimeout(expiry);
        setPoint(p.success && remaining>0 ? p.data : undefined);
        expiry = setTimeout(() => setPoint(undefined),Math.max(0,remaining));
      } catch { if (active) setPoint(undefined); }
      if (active) timer = setTimeout(() => void read(), gap*1000);
    }
    void read();
    return () => { active = false; clearTimeout(timer); clearTimeout(expiry); };
  },[id,gap,foreground]);
  const late = point?.at ? lastUpdate(point.at,now,staleSeconds) ?? (point.stale ? 'Last update over '+staleSeconds+' s ago' : undefined) : undefined;
  return <Screen>{foreground && point ? <>
    {point.lat != null && point.lng != null && point.at ? <>
      {late ? <Notice tone="danger">{late+'. The runner’s phone has not sent a new position. This is the last known position.'}</Notice>
        : <T>Last position at {new Date(point.at).toLocaleTimeString()}</T>}
      <RaceMap label="Latest shared position" pins={[{ id:'latest',lat:point.lat,lng:point.lng,label:'Latest position' }]} height={320} followPin={follow} />
      <Button label={follow ? 'Pause map following' : 'Follow latest position'} onPress={() => setFollow(!follow)} />
    </> : <T>Sharing is on. Waiting for the first position from the runner’s phone.</T>}
    <T variant="caption">This is not an emergency service.</T>
  </> : <T>Waiting for a position. This link may have expired or been shared with someone else.</T>}</Screen>;
}
