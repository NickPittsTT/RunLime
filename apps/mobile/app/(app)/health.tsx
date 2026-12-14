import { requireOptionalNativeModule } from 'expo';
import { useState } from 'react';
import { PermissionsAndroid, Platform, type Permission } from 'react-native';
import { formatDuration } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { Button, Screen, T } from '@/components/ui';
import { usePublicSettings, settingNumber } from '@/lib/settings';
import { importWatch } from '@/lib/watch';

const permissions = ['READ_EXERCISE','READ_DISTANCE','READ_HEART_RATE'].map(p => ('android.permission.health.'+p) as Permission);
function Import() {
  const settings = usePublicSettings();
  const days = Math.min(30,settingNumber(settings,'health.lookback_days',14));
  const [results,setResults] = useState<ReturnType<typeof importWatch>>([]);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const read = async () => {
    setBusy(true); setResults([]); setMessage('');
    try {
      const native = requireOptionalNativeModule<{ read(days:number):Promise<unknown> }>('RunLimeHealth');
      if (Platform.OS !== 'android' || Number(Platform.Version)<34 || !native) return setMessage('This needs Android 14 or later with Health Connect and a compatible RunLime build.');
      const grants = await PermissionsAndroid.requestMultiple(permissions);
      if (!permissions.every(p => grants[p] === PermissionsAndroid.RESULTS.GRANTED)) return setMessage('Import cancelled. Review your permissions in Health Connect.');
      const rows = importWatch(await native.read(days),settings?.['health.band_edges'] ?? [100,120,140,160]);
      setResults(rows);
      if (!rows.length) setMessage('No running or walking sessions found.');
    } catch { setMessage('Could not import. Check your Health Connect access.'); }
    finally { setBusy(false); }
  };
  return <>
    <T variant="headline">Watch workouts</T>
    <T>Read the past {days} days of exercise, distance and heart rate from Health Connect. Results stay on this screen. No uploads, boards or badges. Change access in Health Connect.</T>
    <Button label="Allow and import" busy={busy} onPress={() => void read()} />
    <T>{message}</T>
    {results.length > 0 && <Button label="Clear results" variant="secondary" onPress={() => setResults([])} />}
    {results.map(s => <T key={s.start+'-'+s.end+s.type}>{s.type} · {new Date(s.start).toLocaleDateString('en-TT',{timeZone:'America/Port_of_Spain'})} · {formatDuration((s.end-s.start)/1000)} · {s.metres ? (s.metres/1000).toFixed(2)+' km' : 'Distance unavailable'}
      {'\nHeart-rate zones · readings by beats per minute'}
      {s.bands.some(b => b.count) ? s.bands.map(b => '\n'+b.label+' bpm · '+b.count) : '\nNo readings'}
    </T>)}
  </>;
}
export default function Health() { return <Screen><Feature id="health" title="Watch workouts"><Import /></Feature></Screen>; }
