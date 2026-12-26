import { formatDuration, formatPace, shownPace } from '@runlime/shared/runs';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl, View } from 'react-native';
import { EmptyArt } from '@/components/Graphic';
import { MyStats } from '@/components/MyStats';
import { Button, LinkRow, Notice, Screen, T } from '@/components/ui';
import { loadRuns, loadStats, loadTotals, statsOf, syncRuns, type RunItem, type RunStats, type ServerTotals } from '@/lib/runSync';

const day = (iso: string) => new Intl.DateTimeFormat('en-TT', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/** M23: run history with My Stats (slice 6.26) and per-race totals. Private to the runner. */
export default function RunHistory() {
  const router = useRouter();
  const [runs, setRuns] = useState<RunItem[] | null>(null);
  const [totals, setTotals] = useState<ServerTotals | null>(null);
  const [stats, setStats] = useState<RunStats | null>(null);
  const [offline, setOffline] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    await syncRuns();
    const r = await loadRuns();
    setRuns(r.runs);
    setOffline(r.offline);
    setTotals(await loadTotals());
    // IR-06: the whole history from the server; offline, the runs on this phone.
    setStats((await loadStats()) ?? statsOf(r.runs));
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const waiting = runs?.filter((r) => !r.synced && !r.attention && !r.phone_only).length ?? 0;
  const attention = runs?.filter((r) => !r.synced && r.attention && !r.phone_only).length ?? 0;
  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (setRefreshing(true), void load().finally(() => setRefreshing(false)))} />}
      testID="runs-scroll"
    >
      <Button label="Start a run" onPress={() => router.push('/run')} />
      {runs && runs.length && stats ? <MyStats stats={stats} racesAttended={stats.racesAttended ?? totals?.races_attended ?? null} listed={!offline} /> : null}
      {offline ? <Notice tone="info">Offline: showing the runs on this phone.</Notice> : null}
      {waiting ? <Notice tone="info">{`${waiting} run${waiting === 1 ? '' : 's'} waiting to upload. They upload when you're online.`}</Notice> : null}
      {attention ? <Notice tone="danger" testID="runs-attention">{`${attention} run${attention === 1 ? ' needs' : 's need'} attention. Open ${attention === 1 ? 'it' : 'them'} to see why.`}</Notice> : null}
      {totals && totals.per_race.length ? (
        <View style={{ gap: 4 }}>
          <T variant="title">Races</T>
          {totals.per_race.map((r) => (
            <T key={r.event_id}>{`${r.name}: ${(r.distance_m / 1000).toFixed(2)} km in ${formatDuration(r.moving_seconds)}`}</T>
          ))}
        </View>
      ) : null}
      <T variant="title">Your runs and walks</T>
      {runs && runs.length === 0 ? (
        <EmptyArt slot="empty/no-runs" testID="runs-empty">
          <T variant="muted" style={{ textAlign: 'center' }}>No runs or walks yet. Tap Start a run.</T>
        </EmptyArt>
      ) : null}
      {runs?.map((r) => (
        <LinkRow
          key={r.id}
          label={`${r.activity_type === 'walk' ? 'Walk · ' : ''}${day(r.started_at)} · ${(r.distance_m / 1000).toFixed(2)} km · ${formatPace(shownPace(r.distance_m, r.moving_seconds, r.avg_pace_sec_per_km))} /km${r.raceName ? ` · ${r.raceName}` : ''}${r.synced ? '' : r.phone_only ? ' · on this phone only' : r.attention ? ' · needs attention' : ' · waiting to upload'}`}
          onPress={() => router.push({ pathname: '/runs/[id]', params: { id: r.id } })}
        />
      ))}
    </Screen>
  );
}
