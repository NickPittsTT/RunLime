import { formatDuration } from '@runlime/shared/runs';
import { View } from 'react-native';
import { Graphic } from '@/components/Graphic';
import { T } from '@/components/ui';
import type { GraphicSlot } from '@/lib/graphics';
import type { RunStats } from '@/lib/runSync';
import { useTheme } from '@/lib/theme';

const PB_LABEL: Record<number, string> = { 1: '1 km', 5: '5 km', 10: '10 km' };

/**
 * My Stats (slice 6.26): total distance, runs recorded, races attended and personal bests, each with its approved
 * icon and a real-text label. Private to the runner. Distance and time include walks; runs and walks are counted
 * separately (slice 6.28). Personal bests are "Tracked" stats from counted runs only.
 * IR-06: the numbers cover the whole history (server) plus runs still waiting on this phone (`statsOf`/`loadStats`).
 * IR13-10: `racesAttended` null = not known, never shown as 0. `listed`: the server gave the list of runs, but not the totals.
 */
export function MyStats({ stats, racesAttended, listed = false }: { stats: RunStats; racesAttended: number | null; listed?: boolean }) {
  const { c, radius, fontSize } = useTheme();
  const distanceKm = stats.distance_m / 1000;
  const walks = stats.walks;
  const pbs = stats.pbs;
  const tiles: { slot: GraphicSlot; label: string; value: string; testID: string }[] = [
    { slot: 'icons/total-distance', label: 'Total distance', value: `${distanceKm.toFixed(1)} km`, testID: 'stat-distance' },
    { slot: 'icons/runs-recorded', label: 'Runs recorded', value: String(stats.runs), testID: 'stat-runs' },
    ...(walks ? [{ slot: 'icons/runs-recorded' as GraphicSlot, label: 'Walks recorded', value: String(walks), testID: 'stat-walks' }] : []),
    { slot: 'icons/races-attended', label: 'Races attended', value: racesAttended === null ? 'Not available' : String(racesAttended), testID: 'stat-races' },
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
      <T variant="caption" testID="stat-time">{`Total moving time: ${formatDuration(stats.moving_seconds)}`}</T>
      {stats.fromServer ? null : listed
        ? <T variant="caption" testID="stat-listed">Your full totals could not be loaded. These numbers are only from the runs listed below. Pull down to try again.</T>
        : <T variant="caption" testID="stat-offline">Offline: these numbers are from the runs on this phone.</T>}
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
