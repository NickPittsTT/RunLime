import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { RaceMap } from '@/components/RaceMap';
import { Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { usePublicSettings, settingNumber } from '@/lib/settings';

const fix = z.object({ lat:z.number(),lng:z.number(),at:z.iso.datetime({ offset:true }),remaining:z.number().positive() });
export default function Live() {
  const { id } = useLocalSearchParams<{ id:string }>();
  return <Position key={id} id={id} />;
}
function Position({ id }: { id:string }) {
  const [point,setPoint] = useState<z.infer<typeof fix>>();
  const gap = settingNumber(usePublicSettings(),'live.interval_seconds',12);
  useEffect(() => {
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
  },[id,gap]);
  return <Screen>{point ? <>
    <T>Last position at {new Date(point.at).toLocaleTimeString()}</T>
    <RaceMap label="Latest shared position" pins={[{ id:'latest',lat:point.lat,lng:point.lng,label:'Latest position' }]} height={320} refitEvery={1} />
  </> : <T>Waiting for a position. This link may have expired or been shared with someone else.</T>}</Screen>;
}
