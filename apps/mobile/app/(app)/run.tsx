import { decodePolyline, formatDuration, formatPace, voiceMark, voiceText, type VoiceEvery } from '@runlime/shared/runs';
import { RunStats } from '@/components/RunStats';
import { Stack, useRouter } from 'expo-router';
import { Pedometer } from 'expo-sensors';
import * as Speech from 'expo-speech';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Switch, View } from 'react-native';
import { RaceMap } from '@/components/RaceMap';
import { Button, Notice, Screen, Segmented, T, TextField } from '@/components/ui';
import { useEntitlement } from '@/lib/entitlements';
import { getAutoPause, getVoiceEvery, getWeightKg, markStepsPermissionAsked, setAutoPausePref, setVoiceEvery, setWeightKg, stepsPermissionAsked } from '@/lib/runPrefs';
import { raceToLink, syncRuns } from '@/lib/runSync';
import {
  activeRun,
  checkRunOnLaunch,
  discardActiveRun,
  finishUnfinishedRun,
  keepFinishedRun,
  liveSummary,
  pauseRun,
  resumeRun,
  setAutoPause,
  startRun,
  stopRun,
  unfinishedSummary,
  preflightStart,
  runLooksStalled,
  continueRun,
  type LaunchState,
} from '@/lib/tracker';
import type { LocalRun } from '@/lib/runDb';
import { displayRoute } from '@/lib/routeDisplay';
import { useTheme } from '@/lib/theme';

type Live = NonNullable<ReturnType<typeof liveSummary>>;
export const MAP_REDRAW_MS = 5_000;

/** M20–M22: Start run → live run (screen can lock) → summary (save or discard). */
export default function RunScreen() {
  const router = useRouter();
  const { c, fontSize } = useTheme();
  const allowed = useEntitlement('tracker');
  const [live, setLive] = useState<Live | null>(() => liveSummary());
  const [autoPause, setAutoPauseState] = useState(true);
  // Slice 6.16: spoken updates (on-device speech, off by default). Fire-and-forget: never touches the timer or Stop.
  const [voice, setVoice] = useState<VoiceEvery>('off');
  const lastSpokenM = useRef<number | null>(liveSummary()?.distanceM ?? null);
  const voiceRef = useRef<VoiceEvery>('off');
  useEffect(() => {
    voiceRef.current = voice;
  }, [voice]);
  const [weight, setWeight] = useState('');
  const [message, setMessage] = useState<string>();
  const [finished, setFinished] = useState<Omit<LocalRun, 'synced'> | null>(null);
  const [busy, setBusy] = useState(false);
  // Was the run in progress still recording when the app started? (owner test B5.6: battery savers stop it.)
  const [launch, setLaunch] = useState<LaunchState | null>(null);
  const [stalled, setStalled] = useState(false);
  // Owner A5.2: checked in to a race today → "Link this run to [race]", on by default.
  const [race, setRace] = useState<{ eventId: string; name: string } | null>(null);
  const [linkOn, setLinkOn] = useState(true);
  // Stop asks in the screen itself, not with an Android dialog (message 2026-12-12-03: on the owner's Redmi the
  // "Stop this run?" dialog never appeared, most likely because Android dialogs can fail silently after the screen has
  // been off).
  const [confirmStop, setConfirmStop] = useState(false);
  // Live map: redrawn at most every MAP_REDRAW_MS with a simplified line, so long runs keep the screen responsive.
  const [mapRoute, setMapRoute] = useState<[number, number][]>(() => displayRoute(liveSummary()?.route ?? []));
  const mapAt = useRef(0);
  const steps = useRef<number | null>(null);
  const stepSub = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    void checkRunOnLaunch().then(setLaunch);
    if (!activeRun()) void raceToLink().then(setRace);
    void getAutoPause().then(setAutoPauseState);
    void getVoiceEvery().then(setVoice);
    void getWeightKg().then((w) => setWeight(w ? String(w) : ''));
  }, []);

  // Live numbers once a second while a run is in progress (also after the app was reopened mid-run).
  useEffect(() => {
    const t = setInterval(() => {
      const s = liveSummary();
      setLive(s);
      if (s && !s.paused) {
        const prev = lastSpokenM.current ?? s.distanceM; // reopened mid-run: no burst of old announcements
        const mark = voiceMark(prev, s.distanceM, voiceRef.current);
        lastSpokenM.current = s.distanceM;
        if (mark !== null) {
          try {
            Speech.speak(voiceText(mark, s.movingS, s.avgPaceSPerKm));
          } catch {
            // speech is a nice-to-have; never let it affect the run
          }
        }
      }
      const now = Date.now();
      if (s && (mapAt.current === 0 || now - mapAt.current >= MAP_REDRAW_MS)) {
        mapAt.current = now;
        setMapRoute(displayRoute(s.route));
      }
      // Watchdog: a "live" run with no fix for 30 s (STALE_AFTER_MS, C2) has stopped recording (or the phone lost GPS).
      setStalled(runLooksStalled());
    }, 1000);
    // Back from the lock screen or another app: refresh at once (owner 2026-12-12-03 R3: the timer must never look stuck).
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') setLive(liveSummary());
    });
    return () => {
      clearInterval(t);
      sub?.remove(); // the test renderer's AppState mock returns nothing
    };
  }, []);

  const watchSteps = async () => {
    // Owner: ask for the step permission at the first run start, not at app start; the run works if refused.
    try {
      if (!(await stepsPermissionAsked())) {
        await markStepsPermissionAsked();
        await Pedometer.requestPermissionsAsync();
      }
      const { granted } = await Pedometer.getPermissionsAsync();
      if (!granted || !(await Pedometer.isAvailableAsync())) return;
      steps.current = 0;
      stepSub.current = Pedometer.watchStepCount((r) => {
        steps.current = r.steps;
      });
    } catch {
      steps.current = null;
    }
  };

  const onStart = async () => {
    setMessage(undefined);
    // B10 (message 2026-12-12-03 §2f): validate first (unsaved run, location permission, location on); only then
    // save preferences and ask for the step permission. A weight outside 30–250 kg is not saved (as before, the run
    // still starts and uses the default weight) and no longer wipes a weight saved earlier.
    const typed = weight.trim() === '' ? null : Number(weight);
    const kgValid = typed !== null && Number.isFinite(typed) && typed >= 30 && typed <= 250;
    setBusy(true);
    const pre = await preflightStart();
    const r = pre ?? (await (async () => {
      if (typed === null || kgValid) await setWeightKg(typed);
      await setAutoPausePref(autoPause);
      await watchSteps();
      return startRun(autoPause, race ? (linkOn ? race : null) : undefined);
    })());
    setBusy(false);
    if (!r.ok) {
      stepSub.current?.remove();
      // Never start over an unsaved run: show it so it can be saved or discarded first.
      if (r.reason === 'unfinished') return setLaunch('unfinished');
      return setMessage(
        r.reason === 'denied'
          ? 'Run tracking needs your location while the app is open. Allow it in your phone settings and try again.'
          : r.reason === 'services_off'
            ? 'Turn on your phone’s location, then start the run.'
            : 'The run could not start. Please try again.',
      );
    }
    setLive(liveSummary());
  };

  // Stop always finishes: the summary appears at once from what is saved on the phone; stopping Android's location
  // service happens in the background with a time limit (stopRun). Weight comes from the box already loaded.
  const onConfirmStop = () => {
    setConfirmStop(false);
    stepSub.current?.remove();
    const kg = weight.trim() === '' ? null : Number(weight);
    try {
      Speech.stop();
    } catch {
      // nothing to stop
    }
    lastSpokenM.current = null;
    const run = stopRun({ steps: steps.current, weightKg: kg !== null && kg >= 30 && kg <= 250 ? kg : null });
    setFinished(run);
    setLive(null);
  };

  // Saved on the phone first, then straight to the run; the upload happens in the background (works offline; a slow
  // race-day connection never leaves the runner waiting on this screen — emulator check on the Expo APK, 1 Nov).
  const onSave = () => {
    if (!finished) return;
    keepFinishedRun(finished);
    void syncRuns();
    router.replace({ pathname: '/runs/[id]', params: { id: finished.id, saved: '1' } });
  };

  if (allowed === false) {
    return (
      <Screen>
        <Notice tone="info">The run tracker is not included in your plan.</Notice>
      </Screen>
    );
  }

  const recover = (launch === 'unfinished' || (stalled && launch !== null)) && !finished ? unfinishedSummary() : null;
  if (recover) {
    const ended = new Date(recover.endedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const onSaveUnfinished = () => {
      void (async () => {
        const run = finishUnfinishedRun(await getWeightKg());
        if (!run) return;
        keepFinishedRun(run);
        void syncRuns();
        router.replace({ pathname: '/runs/[id]', params: { id: run.id, saved: '1' } });
      })();
    };
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Unfinished run', headerBackVisible: false, gestureEnabled: false }} />
        <View testID="run-unfinished" style={{ gap: 6 }}>
          <T variant="headline">You have an unfinished run</T>
          <T>{`${(recover.distanceM / 1000).toFixed(2)} km · ${formatDuration(recover.movingS)}`}</T>
          <T variant="muted">{`Recording stopped at ${ended}, probably because the app was closed, your phone's battery saver stopped it, or the phone lost GPS. Distance and time are up to that point. Continue recording to carry on with this run (the gap counts as a pause).`}</T>
        </View>
        {recover.route.length > 1 ? (
          <RaceMap label="Your route" height={220} route={recover.route.map((p) => [p.lng, p.lat] as [number, number])} showLabels={false} />
        ) : null}
        <Button label="Save" onPress={onSaveUnfinished} />
        <Button
          label="Continue recording"
          variant="secondary"
          onPress={() =>
            void continueRun().then((ok) => {
              if (!ok) return setMessage('Recording could not restart. Save the run, then start a new one.');
              setLaunch('live');
              setStalled(false);
            })
          }
        />
        {message ? <Notice tone="danger">{message}</Notice> : null}
        <Button
          label="Discard"
          variant="danger"
          onPress={() =>
            Alert.alert('Discard this run?', 'It will be deleted from this phone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Discard', style: 'destructive', onPress: () => (discardActiveRun(), setLaunch('none'), setLive(null)) },
            ])
          }
        />
      </Screen>
    );
  }
  // Until the launch check answers, don't show the live screen for a run that may have stopped recording.
  if (launch === null && activeRun()) return <Screen>{null}</Screen>;

  if (finished) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Run finished', headerBackVisible: false }} />
        <View testID="run-summary" style={{ gap: 6 }}>
          <RunStats run={finished} />
          {finished.steps !== null ? <T variant="muted">{`${finished.steps} steps`}</T> : null}
        </View>
        {finished.point_count > 1 ? (
          <RaceMap label="Your route" height={240} route={decodePolyline(finished.route_polyline).map((p) => [p.lng, p.lat] as [number, number])} showLabels={false} />
        ) : null}
        <Button label="Save run" onPress={onSave} />
        <Button
          label="Discard"
          variant="danger"
          onPress={() =>
            Alert.alert('Discard this run?', 'It will be deleted from this phone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Discard', style: 'destructive', onPress: () => (discardActiveRun(), router.back()) },
            ])
          }
        />
      </Screen>
    );
  }

  if (live) {
    const route = mapRoute;
    return (
      <Screen>
        <Stack.Screen options={{ title: live.paused ? 'Paused' : live.autoPaused ? 'Auto-paused' : 'Running', headerBackVisible: false, gestureEnabled: false }} />
        <View testID="run-live" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            ['Time', formatDuration(live.movingS)],
            ['Distance', `${(live.distanceM / 1000).toFixed(2)} km`],
            ['Pace', `${formatPace(live.avgPaceSPerKm)} /km`],
          ].map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center', flex: 1 }}>
              <T variant="caption">{k}</T>
              <T style={{ fontSize: fontSize.headline, fontWeight: '800', color: c.ink }}>{v}</T>
            </View>
          ))}
        </View>
        {live.paused ? <Notice tone="info">Paused. Time and distance aren&apos;t counting.</Notice> : live.autoPaused ? <Notice tone="info">Auto-paused while you&apos;re stopped.</Notice> : null}
        <T variant="caption">Recording continues with the screen locked. A notification shows while the run is on.</T>
        <RaceMap label="Your route so far" height={260} route={route} showLabels={false} refitEvery={100} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T>Auto-pause</T>
          <Switch
            accessibilityLabel="Auto-pause"
            value={activeRun()?.autoPause ?? autoPause}
            onValueChange={(v) => {
              setAutoPause(v);
              setAutoPauseState(v);
              void setAutoPausePref(v);
            }}
          />
        </View>
        {confirmStop ? (
          <View testID="stop-confirm" accessibilityLiveRegion="polite" style={{ gap: 8, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: c.danger }}>
            <T style={{ fontWeight: '800' }}>Stop this run?</T>
            <T variant="muted">You can save it or discard it next.</T>
            <Button label="Stop run" variant="danger" onPress={onConfirmStop} />
            <Button label="Keep running" variant="secondary" onPress={() => setConfirmStop(false)} />
          </View>
        ) : (
          <>
            {live.paused ? <Button label="Resume" onPress={() => (resumeRun(), setLive(liveSummary()))} /> : <Button label="Pause" variant="secondary" onPress={() => (pauseRun(), setLive(liveSummary()))} />}
            <Button label="Stop" variant="danger" onPress={() => setConfirmStop(true)} />
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Start run' }} />
      <T>Your run is private: only you see it. It works offline and uploads when you&apos;re back online.</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>Auto-pause</T>
          <T variant="caption">Pauses when you stop (traffic lights, water) and resumes when you move.</T>
        </View>
        <Switch accessibilityLabel="Auto-pause" value={autoPause} onValueChange={setAutoPauseState} />
      </View>
      <Segmented
        label="Spoken updates"
        options={[
          { value: 'off', label: 'Off' },
          { value: 'km', label: 'Every km' },
          { value: 'half', label: 'Every ½ km' },
        ]}
        value={voice}
        onChange={(v) => {
          setVoice(v);
          void setVoiceEvery(v);
        }}
        stretch
      />
      <T variant="caption">Your phone says the distance, time and average pace. Spoken on the phone; nothing is sent anywhere.</T>
      {race ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }}>{`Link this run to ${race.name}`}</T>
            <T variant="caption">You&apos;re checked in. The run counts towards this race in your race totals.</T>
          </View>
          <Switch accessibilityLabel={`Link this run to ${race.name}`} value={linkOn} onValueChange={setLinkOn} />
        </View>
      ) : null}
      <TextField
        label="Body weight in kg (optional)"
        hint="Only for calorie estimates. Stays on this phone; never sent to RunLime."
        value={weight}
        onChangeText={setWeight}
        keyboardType="numeric"
        maxLength={5}
      />
      <Notice tone="info">
        Locking the screen is fine. Don&apos;t swipe RunLime away while recording. Xiaomi, Redmi and POCO phones: in Settings → Apps → RunLime, set
        Battery saver to &quot;No restrictions&quot; and turn on Autostart, or the phone may stop the run.
      </Notice>
      <Button label="Open RunLime's phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <Button label="Start" onPress={() => void onStart()} busy={busy} />
    </Screen>
  );
}
