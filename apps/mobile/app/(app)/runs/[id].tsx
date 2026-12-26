import { formatEventDate, localDateKey } from '@runlime/shared/events';
import { decodePolyline, replayPlan, speedStatusLabel, toGpx, withTimes } from '@runlime/shared/runs';
import { RunStats } from '@/components/RunStats';
import { exportFile, shareAndDrop } from '@/lib/exportFile';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { FinisherCard } from '@/components/FinisherCard';
import { RaceMap } from '@/components/RaceMap';
import { RouteReplay } from '@/components/RouteReplay';
import { RunShoePicker } from '@/components/RunShoePicker';
import { Button, Notice, Screen, T } from '@/components/ui';
import { useLeaderboardPrompt } from '@/lib/leaderboardPrompt';
import { localRuns, markPhoneOnly } from '@/lib/runDb';
import { deleteRun, loadRuns, plainReason, retryRun, syncRuns, type RunItem } from '@/lib/runSync';

/** How often a run that is still waiting to upload is retried while its page is open. */
export const RETRY_MS = 20_000;

/** M24: one run: map, numbers, splits, GPX export, delete. Private to the runner. */
export default function RunDetail() {
  const { id, saved } = useLocalSearchParams<{ id: string; saved?: string }>();
  const router = useRouter();
  // The phone's copy first (instant, also offline); the effect then uploads anything waiting and refreshes.
  const [run, setRun] = useState<RunItem | null | undefined>(() => {
    const local = localRuns().find((x) => x.id === id);
    return local ? { ...local, raceName: null } : undefined;
  });
  const [message, setMessage] = useState<string>();
  const [replay, setReplay] = useState(false);
  useLeaderboardPrompt(saved === '1');

  // While this run is still waiting to upload, try again every RETRY_MS (a slow reply can time out on the phone after
  // the server saved it; uploads are idempotent). The phone's copy is re-read after each try, never a stale one.
  const [attempt, setAttempt] = useState(0);
  // IR-02: a run the server refused waits for "Try again" (no automatic retries).
  const waiting = run ? !run.synced && !run.attention && !run.phone_only : false;
  useEffect(() => {
    let active = true;
    void syncRuns()
      .then(() => loadRuns())
      .then((r) => {
        if (!active) return;
        const fresh = r.runs.find((x) => x.id === id);
        const local = localRuns().find((x) => x.id === id);
        setRun(fresh ?? (local ? { ...local, raceName: null } : null));
      });
    return () => {
      active = false;
    };
  }, [id, attempt]);
  useEffect(() => {
    if (!waiting) return;
    const t = setTimeout(() => setAttempt((n) => n + 1), RETRY_MS);
    return () => clearTimeout(t);
  }, [waiting, attempt]);

  if (run === undefined) return <Screen><T variant="muted">Loading…</T></Screen>;
  if (run === null) return <Screen><T>This run can&apos;t be found.</T></Screen>;
  const points = decodePolyline(run.route_polyline);
  const date = localDateKey(run.started_at, 'America/Port_of_Spain'); // IR13-11: the day the runner knows; the times in the file are UTC
  const name = `RunLime run ${date}`;

  const retry = () => void retryRun(run.id).then(() => setAttempt((n) => n + 1));

  const exportGpx = async () => {
    try {
      const file = exportFile(`runlime-run-${date}-${run.id.slice(0, 8)}.gpx`);
      file.write(toGpx({ name, startedAt: run.started_at, points: withTimes(points, run.started_at, run.route_times_s), breaks: run.route_breaks }));
      await shareAndDrop(file, { mimeType: 'application/gpx+xml', dialogTitle: 'Export run as GPX', UTI: 'com.topografix.gpx' });
    } catch {
      setMessage('The GPX file could not be shared. Please try again.');
    }
  };

  const line = points.map((p) => [p.lng, p.lat] as [number, number]);
  const canReplay = replayPlan(line, run.route_breaks) !== null;
  if (replay) return <RouteReplay route={line} breaks={run.route_breaks} run={run} onClose={() => setReplay(false)} />;

  return (
    <Screen>
      <Stack.Screen options={{ title: run.activity_type === 'walk' ? 'Walk' : 'Run' }} />
      {run.phone_only && !run.synced ? (
        <>
          <Notice tone="info" testID="run-phone-only">Kept on this phone only. It is not in your RunLime account, so it is lost if you delete the app or change phones. Export GPX keeps a copy.</Notice>
          <Button label="Try uploading again" variant="secondary" testID="run-attention-retry" onPress={retry} />
        </>
      ) : run.attention && !run.synced ? (
        <>
          <Notice tone="danger" testID="run-attention">{`Needs attention: RunLime did not accept this run. ${plainReason(run.attention)}`}</Notice>
          <Button label="Try again" testID="run-attention-retry" onPress={retry} />
          <Button
            label="Keep on phone only"
            variant="secondary"
            testID="run-keep-local"
            onPress={() => {
              markPhoneOnly(run.id, true);
              setRun({ ...run, phone_only: true });
            }}
          />
          <T variant="caption">Keep on phone only stops the reminders. The run stays on this phone, for your account only.</T>
        </>
      ) : saved ? (run.synced ? <Notice tone="success">Saved.</Notice> : <Notice tone="info">Saved on this phone. It uploads when you&apos;re online.</Notice>) : null}
      {run.raceName ? <T>{`Race: ${run.raceName}`}</T> : null}
      {speedStatusLabel(run.speedStatus) ? <T variant="muted" testID="run-speed-status">{speedStatusLabel(run.speedStatus)}</T> : null}
      <RunStats run={run} />
      {run.steps !== null ? <T variant="muted">{`${run.steps} steps`}</T> : null}
      {points.length > 1 ? <RaceMap label="Run route" height={260} route={line} breaks={run.route_breaks} showLabels={false} mapSwitch /> : null}
      {canReplay ? <Button label="Replay my route" variant="secondary" testID="route-replay-open" onPress={() => setReplay(true)} /> : null}
      <T variant="caption">Only you can see this route.</T>
      {run.synced ? <RunShoePicker key={`${run.id}-${run.shoeId ?? ''}`} runId={run.id} shoeId={run.shoeId} /> : null}
      {run.raceName && run.synced && (run.speedStatus === 'counted' || run.speedStatus === 'approved') ? (
        <FinisherCard raceName={run.raceName} date={formatEventDate(run.started_at, run.raceTimezone ?? 'America/Port_of_Spain')} distanceM={run.distance_m} movingSeconds={run.moving_seconds} eventId={run.event_id} />
      ) : null}
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <Button label="Export GPX" variant="secondary" onPress={() => void exportGpx()} />
      <Button
        label="Delete run"
        variant="danger"
        onPress={() =>
          Alert.alert('Delete this run?', 'It is deleted from RunLime and this phone.', [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Delete',
              style: 'destructive',
              onPress: () => void deleteRun(run.id).then((how) => {
                router.back();
                if (how === 'waiting') Alert.alert('Deleted on this phone', 'RunLime still has to delete it on the server. It does that by itself when you are signed in and online.');
              }, () => setMessage('The run could not be deleted. Please try again.')),
            },
          ])
        }
      />
    </Screen>
  );
}
