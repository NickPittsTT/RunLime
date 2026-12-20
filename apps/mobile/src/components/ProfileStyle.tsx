import { colors } from '@runlime/ui-tokens';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { z } from 'zod';
import { BADGES, BADGE_ORDER, loadBadges, type BadgeKey } from '@/lib/badges';
import { supabase } from '@/lib/supabase';
import { Feature } from './Feature';
import { Button, Chip, Segmented, T } from './ui';

const style = z.object({ theme:z.enum(['classic','forest','night']),badge:z.string().nullable() });
export function ProfileStyle({ id, mine }: { id:string; mine:boolean }) {
  const [value,setValue] = useState<z.infer<typeof style>>();
  const [earned,setEarned] = useState<BadgeKey[]>([]);
  const [note,setNote] = useState('');
  useEffect(() => {
    let mounted = true;
    void supabase.rpc('profile_style',{ p_user:id }).then(({ data }) => {
      const parsed = style.safeParse(data);
      if (mounted && parsed.success) setValue(parsed.data);
    });
    if (mine) void loadBadges(id).then(data => { if (mounted) setEarned(data?.badges.map(b => b.badge) ?? []); });
    return () => { mounted = false; };
  },[id,mine]);
  if (!value) return null;
  const badge = BADGE_ORDER.find(k => k === value.badge);
  const save = async () => {
    const { error } = await supabase.rpc('save_profile_style',{ p_theme:value.theme,p_badge:value.badge });
    setNote(error ? 'Could not save. Check that your badge is still available.' : 'Saved.');
  };
  return <>
    {(value.theme !== 'classic' || badge) && <View style={{ borderRadius:16,padding:18,backgroundColor:value.theme === 'night' ? colors.ink : colors.forest,borderLeftWidth:8,borderColor:colors.lime }}>
      <T style={{ color:colors.white,fontWeight:'800' }}>{badge ? 'Showcase · ' + BADGES[badge].name : 'Run • Discover • Belong'}</T>
    </View>}
    {mine && <>
      <Feature id="themes" title="Profile theme">
        <Segmented label="Profile theme" value={value.theme} onChange={theme => setValue({ ...value,theme })} options={[{ value:'classic',label:'Classic' },{ value:'forest',label:'Forest' },{ value:'night',label:'Night' }]} />
      </Feature>
      {earned.length>0 && <Feature id="showcase" title="Showcase">
        <T>Choose one earned badge to highlight. Your profile and badge privacy settings still apply.</T>
        {earned.map(k => <Chip key={k} label={BADGES[k].name} selected={k===badge} onPress={() => setValue({ ...value,badge:k===badge ? null : k })} />)}
      </Feature>}
      <Button label="Save profile style" variant="secondary" onPress={() => void save()} />
      {!!note && <T>{note}</T>}
    </>}
  </>;
}
