import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Switch, View } from 'react-native';
import { EmptyArt, Graphic } from '@/components/Graphic';
import { T } from '@/components/ui';
import { BADGE_ORDER, BADGES, howToEarn, loadBadges, setBadgesHidden, type BadgeKey, type BadgesResult } from '@/lib/badges';

import type { GraphicSlot } from '@/lib/graphics';
import { useTheme } from '@/lib/theme';

/** Approved badge art (slice 6.26): file names use hyphens; the name is always real text next to it. */
const art = (k: BadgeKey, earned: boolean) => `badges/${k.replace(/_/g, '-')}${earned ? '' : '-locked'}` as GraphicSlot;

/** Slice 6.9 + 6.26: badges on a profile with the approved art; names are real text; never ranked; no value. */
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
      {isMe && earned.size === 0 ? (
        <EmptyArt slot="empty/no-badges" testID="badges-empty">
          <T variant="muted" style={{ textAlign: 'center' }}>No badges yet. Your first counted run earns First Stride.</T>
        </EmptyArt>
      ) : null}
      {(isMe ? BADGE_ORDER : BADGE_ORDER.filter((k) => earned.has(k))).map((k) => (
        <View
          key={k}
          accessible
          accessibilityLabel={`${BADGES[k].name}, ${earned.has(k) ? 'earned' : 'not earned yet'}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: earned.has(k) ? 2 : 1, borderColor: earned.has(k) ? c.leaf : c.border }}
        >
          <Graphic slot={art(k, earned.has(k))} size={48} testID={`badge-art-${k}${earned.has(k) ? '' : '-locked'}`} />
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }}>{BADGES[k].name}</T>
            <T variant="caption">{earned.has(k) ? 'Earned' : 'Not earned yet'}</T>
            {isMe && p ? <T variant="caption">{howToEarn(k, p)}</T> : null}
          </View>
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
