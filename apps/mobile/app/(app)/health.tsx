import { healthReader, openHealthConnectStore, provider } from '@/lib/healthReader';
import { useSession } from '@/state/session';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { formatDuration } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { Button, Screen, T } from '@/components/ui';
import { usePublicSettings, settingNumber } from '@/lib/settings';
import { importWatch } from '@/lib/watch';

function Import() {
  const settings = usePublicSettings();
  const days = Math.min(30,settingNumber(settings,'health.lookback_days',14));
  const [results,setResults] = useState<ReturnType<typeof importWatch>>([]);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const generation = useRef(0);
  // The Health Connect screen covers the app (Android reports background); that must not drop the answer.
  const asking = useRef(false);
  useEffect(() => {
    const invalidate = () => { generation.current++; };
    const sub = AppState.addEventListener('change',state => {
      if (state === 'background' && !asking.current) { generation.current++; setResults([]); setBusy(false); }
    });
    return () => { invalidate(); sub.remove(); };
  },[]);
  const [heart,setHeart] = useState(false);
  const [install,setInstall] = useState(false);
  const read = async (includeHeart:boolean) => {
    const request = ++generation.current;
    setBusy(true); setResults([]); setMessage('');
    try {
      asking.current = true;
      const native = await healthReader(includeHeart?'withHeart':'workouts',true).finally(() => { asking.current = false; });
      if (request !== generation.current) return;
      if (native === 'unsupported') return setMessage('Unavailable on this phone. Needs Android 9 or later with Health Connect, or an iPhone with a HealthKit-enabled build.');
      if (native === 'install') { setInstall(true); return setMessage(provider+' is missing or needs an update on this phone. It’s a free Google app.'); }
      if (native === 'denied') return setMessage('Import cancelled. Review permissions in '+provider+'.');
      const rows = importWatch(await native.readWorkouts(days,includeHeart),settings?.['health.band_edges'] ?? [100,120,140,160]);
      if (request !== generation.current) return;
      setHeart(includeHeart); setResults(rows);
      if (!rows.length) setMessage('No readable sessions. Check permissions or your watch sync.');
    } catch { setMessage('Could not import. Check your '+provider+' access.'); }
    finally { setBusy(false); }
  };
  return <>
    <T variant="headline">Watch workouts</T>
    <T>Read the past {days} days of exercise and distance from {provider}. Results stay on this screen. No uploads, boards or badges. Change access in {provider}. Overlapping workouts are shown once.</T>
    <Button label="View workouts without heart rate" busy={busy} onPress={() => void read(false)} />
    <T>Optional · Include heart rate to count readings in each band for this view only.</T>
    <Button label="View workouts with heart rate" variant="secondary" busy={busy} onPress={() => void read(true)} />
    <T>{message}</T>
    {install && <Button label={'Install '+provider} variant="secondary" onPress={() => { setInstall(false); void openHealthConnectStore(); }} />}
    {results.length > 0 && <Button label="Clear results" variant="secondary" onPress={() => setResults([])} />}
    {results.map(s => <T key={s.start+'-'+s.end+s.type}>{s.type} · {new Date(s.start).toLocaleDateString('en-TT',{timeZone:'America/Port_of_Spain'})} · {formatDuration((s.end-s.start)/1000)} · {s.metres ? (s.metres/1000).toFixed(2)+' km' : 'Distance unavailable'}
      {heart && '\nHeart-rate bands · readings by beats per minute'}
      {!heart ? null : s.bands.some(b => b.count) ? s.bands.map(b => '\n'+b.label+' bpm · '+b.count) : '\nNo readings'}
    </T>)}
  </>;
}
export default function Health() { return <Screen><Feature id="health" title="Watch workouts"><AccountImport /></Feature></Screen>; }
function AccountImport() {
  const { session, profile } = useSession();
  return profile && session?.user.id === profile.id ? <Import key={profile.id} /> : null;
}
