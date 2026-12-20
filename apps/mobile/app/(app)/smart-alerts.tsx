import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch } from 'react-native';
import { z } from 'zod';
import { Feature } from '@/components/Feature';
import { Button, LinkRow, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/state/session';

const schema = z.object({ smart_races:z.boolean(),smart_deadlines:z.boolean() });
function Preferences() {
  const { profile } = useSession();
  const router = useRouter();
  const [settings,setSettings] = useState<z.infer<typeof schema>>();
  const [note,setNote] = useState('');
  useEffect(() => {
    void supabase.from('notification_settings').select('smart_races,smart_deadlines').maybeSingle().then(({ data,error }) => {
      const result = schema.safeParse(data ?? { smart_races:false,smart_deadlines:false });
      if (!error && result.success) setSettings(result.data);
      else setNote('Could not fetch preferences.');
    });
  },[]);
  const save = async () => {
    if (!profile || !settings) return;
    const { error } = await supabase.from('notification_settings').upsert({ user_id:profile.id,...settings },{ onConflict:'user_id' });
    setNote(error ? 'Could not save preferences.' : 'Saved.');
  };
  return <>
    <T>Choose at least one area and distance. Races must match both. Alerts go to your inbox and to your phone if push is on.</T>
    <LinkRow label="Choose areas and distances" onPress={() => router.push({ pathname:'/onboarding',params:{ edit:'1' } })} />
    {settings && <>
      <T>New races</T><Switch accessibilityLabel="New races" value={settings.smart_races} onValueChange={smart_races => setSettings({ ...settings,smart_races })} />
      <T>Registration deadlines</T><Switch accessibilityLabel="Registration deadlines" value={settings.smart_deadlines} onValueChange={smart_deadlines => setSettings({ ...settings,smart_deadlines })} />
      <Button label="Save alerts" onPress={() => void save()} />
    </>}
    <T>{note}</T>
  </>;
}
export default function SmartAlerts() { return <Screen><Feature id="smart_alerts" title="Smart alerts"><Preferences /></Feature></Screen>; }
