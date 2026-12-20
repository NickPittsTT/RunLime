import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { z } from 'zod';
import { BADGES, BADGE_ORDER, loadBadges, type BadgeKey } from '@/lib/badges';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';
import { Feature } from './Feature';
import { Button, Chip, T } from './ui';

/**
 * Showcase badge only (owner message 2026-12-20-02 §6, integration map C-03): no tagline and no second dark panel under
 * the profile header. The stored theme is kept as it is (no picker shown) until the owner decides on themes.
 */
const style = z.object({ theme:z.enum(['classic','forest','night']),badge:z.string().nullable() });
export function ProfileStyle({ id, mine }: { id:string; mine:boolean }) {
  const [value,setValue] = useState<z.infer<typeof style>>();
  const [earned,setEarned] = useState<BadgeKey[]>([]);
  const [note,setNote] = useState('');
  const { c } = useTheme();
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
    {badge && <View style={{ borderLeftWidth:4,borderColor:c.lime,paddingLeft:10,paddingVertical:4 }}>
      <T style={{ fontWeight:'700' }}>{'Showcase · ' + BADGES[badge].name}</T>
    </View>}
    {mine && <>
      {earned.length>0 && <Feature id="showcase" title="Showcase">
        <T>Choose one earned badge to highlight. Your profile and badge privacy settings still apply.</T>
        {earned.map(k => <Chip key={k} label={BADGES[k].name} selected={k===badge} onPress={() => setValue({ ...value,badge:k===badge ? null : k })} />)}
      </Feature>}
      {earned.length>0 && <Button label="Save showcase" variant="secondary" onPress={() => void save()} />}
      {!!note && <T>{note}</T>}
    </>}
  </>;
}
