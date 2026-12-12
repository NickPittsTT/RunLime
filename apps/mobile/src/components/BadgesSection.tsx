import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { T } from '@/components/ui';
import { BADGE_ORDER, BADGES, howToEarn, loadBadges, setBadgesHidden, type BadgesResult } from '@/lib/badges';
import { useTheme } from '@/lib/theme';

/** Slice 6.9: badges on a profile. Text labels until approved artwork exists; never ranked; no value. */
export function BadgesSection({ userId, isMe }: { userId: string; isMe: boolean }) {
  const { c, radius } = useTheme();
  const [data, setData] = useState<BadgesResult | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadBadges(userId).then((r) => active && setData(r));
      return () => {
        active = false;
      };
    }, [userId]),
  );
  if (!data || !data.visible) return null;
  if (!isMe && data.badges.length === 0) return null;
  const earned = new Set(data.badges.map((b) => b.badge));
  const p = data.progress;

  const toggle = async (hidden: boolean) => {
    setData({ ...data, hidden });
    try {
      await setBadgesHidden(hidden);
    } catch {
      setData({ ...data, hidden: !hidden });
    }
  };

  return (
    <View testID="badges" style={{ gap: 8 }}>
      <T variant="title">Badges</T>
      {(isMe ? BADGE_ORDER : BADGE_ORDER.filter((k) => earned.has(k))).map((k) => (
        <View
          key={k}
          accessible
          accessibilityLabel={`${BADGES[k].name}, ${earned.has(k) ? 'earned' : 'not earned yet'}`}
          style={{ padding: 12, borderRadius: radius.md, borderWidth: earned.has(k) ? 2 : 1, borderColor: earned.has(k) ? c.leaf : c.border, opacity: earned.has(k) ? 1 : 0.75 }}
        >
          <T style={{ fontWeight: '700' }}>{earned.has(k) ? `✓ ${BADGES[k].name}` : BADGES[k].name}</T>
          {isMe && p ? <T variant="caption">{howToEarn(k, p)}</T> : null}
        </View>
      ))}
      {isMe && p ? (
        <T variant="caption">
          {`So far: ${p.counted_runs} counted runs, ${p.counted_km} km, ${p.check_ins} race check-ins${p.admin_confirmed_check_ins ? ` (${p.admin_confirmed_check_ins} confirmed by an admin)` : ''}. Runs count once they pass the speed checks; typed-in times never count.`}
        </T>
      ) : null}
      {isMe ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <T style={{ flex: 1 }}>Hide my badges from others</T>
          <Switch accessibilityLabel="Hide my badges from others" value={data.hidden ?? false} onValueChange={(v) => void toggle(v)} />
        </View>
      ) : null}
      <T variant="caption">Badges are for fun: no prizes, value or rewards.</T>
    </View>
  );
}
