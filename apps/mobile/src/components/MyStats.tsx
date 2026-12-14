import { formatDuration, personalBests, type PersonalBest } from '@runlime/shared/runs';
import { View } from 'react-native';
import { Graphic } from '@/components/Graphic';
import { T } from '@/components/ui';
import type { GraphicSlot } from '@/lib/graphics';
import type { RunItem } from '@/lib/runSync';
import { useTheme } from '@/lib/theme';

const PB_LABEL: Record<number, string> = { 1: '1 km', 5: '5 km', 10: '10 km' };

/**
 * My Stats (slice 6.26): total distance, runs recorded, races attended and personal bests, each with its approved
 * icon and a real-text label. Private to the runner. Distance and time include walks; runs and walks are counted
 * separately (slice 6.28). Personal bests are "Tracked" stats from counted runs only.
 */
export function MyStats({ runs, racesAttended }: { runs: RunItem[]; racesAttended: number }) {
  const { c, radius, fontSize } = useTheme();
  const distanceKm = runs.reduce((t, r) => t + r.distance_m, 0) / 1000;
  const walks = runs.filter((r) => r.activity_type === 'walk').length;
  // Slice 6.28: personal bests come from runs only; a walk never sets a running PB.
  const pbs: PersonalBest[] = personalBests(runs.filter((r) => r.activity_type !== 'walk').map((r) => ({ id: r.id, started_at: r.started_at, splits: r.splits, speedStatus: r.speedStatus })));
  const tiles: { slot: GraphicSlot; label: string; value: string; testID: string }[] = [
    { slot: 'icons/total-distance', label: 'Total distance', value: `${distanceKm.toFixed(1)} km`, testID: 'stat-distance' },
    { slot: 'icons/runs-recorded', label: 'Runs recorded', value: String(runs.length - walks), testID: 'stat-runs' },
    ...(walks ? [{ slot: 'icons/runs-recorded' as GraphicSlot, label: 'Walks recorded', value: String(walks), testID: 'stat-walks' }] : []),
    { slot: 'icons/races-attended', label: 'Races attended', value: String(racesAttended), testID: 'stat-races' },
  ];
  return (
    <View testID="my-stats" style={{ gap: 8 }}>
      <T variant="title">My stats</T>
      {tiles.map((t) => (
        <View
          key={t.label}
          testID={t.testID}
          accessible
          accessibilityLabel={`${t.label}: ${t.value}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}
        >
          <Graphic slot={t.slot} size={40} />
          <T style={{ flex: 1 }}>{t.label}</T>
          <T style={{ fontSize: fontSize.title, fontWeight: '800', color: c.ink }}>{t.value}</T>
        </View>
      ))}
      <T variant="caption" testID="stat-time">{`Total moving time: ${formatDuration(runs.reduce((t, r) => t + r.moving_seconds, 0))}`}</T>
      <View testID="stat-pbs" style={{ gap: 6, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Graphic slot="icons/personal-bests" size={40} />
          <T style={{ flex: 1 }}>Personal bests</T>
          <T variant="caption" style={{ fontWeight: '700' }}>Tracked</T>
        </View>
        {pbs.length ? (
          pbs.map((p) => (
            <View key={p.km} accessible accessibilityLabel={`Fastest ${PB_LABEL[p.km] ?? `${p.km} km`}, tracked: ${formatDuration(p.seconds)}`} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T>{`Fastest ${PB_LABEL[p.km] ?? `${p.km} km`}`}</T>
              <T style={{ fontWeight: '800' }}>{formatDuration(p.seconds)}</T>
            </View>
          ))
        ) : (
          <T variant="caption">None yet. A personal best comes from a tracked run that passed the speed checks.</T>
        )}
        <T variant="caption">From tracked runs that passed the speed checks. Walks and typed-in times never count.</T>
      </View>
    </View>
  );
}
