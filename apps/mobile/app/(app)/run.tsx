import { takeWorkout } from '@/lib/guided';
import { EmergencyButton } from '@/components/EmergencyButton';
import { Music } from '@/components/Music';
import { ACTIVITY_LABEL, VOICE_MODE_LABEL, decodePolyline, formatDuration, formatPace, missingTimeText, replayPlan, type ActivityType, type TimeEveryMin, type VoiceMode } from '@runlime/shared/runs';
import { RunStats } from '@/components/RunStats';
import { Stack, useRouter } from 'expo-router';
import { Pedometer } from 'expo-sensors';
import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Linking, Platform, Switch, View } from 'react-native';
import { RaceMap } from '@/components/RaceMap';
import { RouteReplay } from '@/components/RouteReplay';
import { StartGate } from '@/components/StartGate';
import { useCoach } from '@/lib/useCoach';
import { startState } from '@/lib/workoutStart';
import { Button, Chip, Notice, Screen, Segmented, T, TextField } from '@/components/ui';
import { coachRules, type Feel } from '@runlime/shared/training';
import { loadRaceEmergency } from '@/lib/emergency';
import { backgroundHelp } from '@/lib/phoneHelp';
import { linkCoachOuting, reportPain, saveTold } from '@/lib/coachStore';
import { useSession } from '@/state/session';
import { useEntitlement } from '@/lib/entitlements';
import { MOTIVATION_APPROVED_SETTING, effectiveVoiceMode, getActivity, getAutoPause, getVoicePrefs, getWeightKg, markStepsPermissionAsked, setActivity, setAutoPausePref, setVoicePrefs, setWeightKg, stepsPermissionAsked, voiceModesOffered, type VoicePrefs } from '@/lib/runPrefs';
import { readPublicSetting } from '@/lib/settings';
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
  recordingCardMissing,
  restoreRecordingCard,
  updateLockScreenStats,
  unfinishedSummary,
  preflightStart,
  lastPosition,
  runLooksStalled,
  continueRun,
  bestTrackedPaceS,
  withActivity,
  type LaunchState,
} from '@/lib/tracker';
import { coachOnStop } from '@/lib/voiceCoach';
import type { LocalRun } from '@/lib/runDb';
import { displayLines } from '@/lib/routeDisplay';
import { useTheme } from '@/lib/theme';
import { countUsage } from '@/lib/usage';

type Live = NonNullable<ReturnType<typeof liveSummary>>;
export const MAP_REDRAW_MS = 5_000;

/** The one help line for phones that close apps by themselves (T-4). */

/** M20–M22: Start run → live run (screen can lock) → summary (save or discard). */
export default function RunScreen() {
  const router = useRouter();
  const [guided, setGuided] = useState(takeWorkout);
  const guidedActivity = useRef(guided?.activity);
  // IR12-02: a guided workout starts only when it is known that the person is not paused for pain. Without one, never asked.
  const coach = useCoach(!!guided);
  const mayStart = !guided || startState(coach) === 'ready';
  const { c, fontSize } = useTheme();
  const allowed = useEntitlement('tracker');
  const [live, setLive] = useState<Live | null>(() => liveSummary());
  const [autoPause, setAutoPauseState] = useState(true);
  // Slice 6.28: Run or Walk, and the voice coach (spoken from the run's location task, so it works locked).
  const [activity, setActivityState] = useState<ActivityType>('run');
  const [voice, setVoice] = useState<VoicePrefs>({ mode: 'off', every: 'km', timeEveryMin: 0 });
  // Motivation lines are a draft until the owner approves them (owner, 14 Dec): see effectiveVoiceMode.
  const [motivationOk, setMotivationOk] = useState(false);
  const voiceMode = effectiveVoiceMode(voice.mode, motivationOk);
  const [goalKm, setGoalKm] = useState<string>('none');
  const updateVoice = (p: Partial<VoicePrefs>) => {
    const next = { ...voice, ...p };
    setVoice(next);
    void setVoicePrefs(next);
  };
  const [weight, setWeight] = useState('');
  const [message, setMessage] = useState<string>();
  const [finished, setFinished] = useState<Omit<LocalRun, 'synced'> | null>(null);
  // Personal Coach: the session this outing was started from, and the optional "How did that feel?" answer.
  const { session } = useSession();
  const [replay, setReplay] = useState(false);
  const [coachDate, setCoachDate] = useState<string | null>(null);
  const [feel, setFeel] = useState<Feel | undefined>();
  const [askFeel, setAskFeel] = useState(false);
  const linkCoach = (kept: { coachDate?: string } | undefined, runId: string) => {
    const user = session?.user.id;
    if (kept?.coachDate && user) saveTold(user, () => linkCoachOuting(user, kept.coachDate!, runId, feel), feel === 'pain');
    else painNow();
  };
  // FA-01: "Pain or unwell" pauses every plan, also after an outing with no Coach day and when the outing is discarded.
  const painNow = () => {
    const user = session?.user.id;
    if (feel === 'pain' && user) saveTold(user, () => reportPain(user), true);
  };
  const [busy, setBusy] = useState(false);
  // Was the run in progress still recording when the app started? (owner test B5.6: battery savers stop it.)
  const [launch, setLaunch] = useState<LaunchState | null>(null);
  const [stalled, setStalled] = useState(false);
  const [cardMissing, setCardMissing] = useState(false);
  // Owner A5.2: checked in to a race today → "Link this run to [race]", on by default.
  const [race, setRace] = useState<{ eventId: string; name: string } | null>(null);
  const [linkOn, setLinkOn] = useState(true);
  // Stop asks in the screen itself, not with an Android dialog (message 2026-12-12-03: on the owner's Redmi the
  // "Stop this run?" dialog never appeared, most likely because Android dialogs can fail silently after the screen has
  // been off).
  const [confirmStop, setConfirmStop] = useState(false);
  // Live map: redrawn at most every MAP_REDRAW_MS with a simplified line, so long runs keep the screen responsive.
  const [mapRoute, setMapRoute] = useState<{ route: [number, number][]; breaks: number[] }>(() => {
    const s = liveSummary();
    return displayLines(s?.route ?? [], s?.routeBreaks);
  });
  const [here, setHere] = useState(() => lastPosition());
  const mapAt = useRef(0);
  const steps = useRef<number | null>(null);
  const stepSub = useRef<{ remove: () => void } | null>(null);

  useEffect(() => {
    void checkRunOnLaunch().then(setLaunch);
    void loadRaceEmergency(); // race day: keeps the medical tent and emergency contact on the phone for use without signal
    if (!activeRun()) void raceToLink().then(setRace);
    void getAutoPause().then(setAutoPauseState);
    void getVoicePrefs().then(setVoice);
    void readPublicSetting(MOTIVATION_APPROVED_SETTING, false).then((v) => setMotivationOk(v === true), () => setMotivationOk(false));
    // A Coach session preselects Run or Walk (message 2026-12-21-09); otherwise the last choice.
    void getActivity().then((a) => setActivityState(guidedActivity.current ?? a));
  }, []);
  // FA-09: this account's own weight, never the one typed by whoever used the phone before.
  const runner = session?.user.id;
  useEffect(() => {
    void getWeightKg(runner).then((w) => setWeight(w ? String(w) : ''));
  }, [runner]);

  // Live numbers once a second while a run is in progress (also after the app was reopened mid-run).
  useEffect(() => {
    let ticks = 0;
    const t = setInterval(() => {
      const s = liveSummary();
      setLive(s);
      const now = Date.now();
      if (s && (mapAt.current === 0 || now - mapAt.current >= MAP_REDRAW_MS)) {
        mapAt.current = now;
        setMapRoute(displayLines(s.route, s.routeBreaks));
      }
      setHere((was) => {
        const at = lastPosition(now);
        return at && was && at.lat === was.lat && at.lng === was.lng && at.accuracyM === was.accuracyM && at.stale === was.stale ? was : at;
      });
      // Watchdog: a "live" run with no fix for 30 s (STALE_AFTER_MS, C2) has stopped recording (or the phone lost GPS).
      setStalled(runLooksStalled());
      // IR-09: every 10 s, is the recording notification still there? Its text is brought up to date at the same time.
      if (s && ++ticks % 10 === 0) void updateLockScreenStats(now, true).then(() => setCardMissing(recordingCardMissing()));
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
      if (runner && (typed === null || kgValid)) await setWeightKg(runner, typed);
      await setAutoPausePref(autoPause);
      await setActivity(activity);
      await watchSteps();
      const voiceCoach = {
        ...voice,
        mode: voiceMode,
        goalM: voiceMode === 'coach' && goalKm !== 'none' ? Math.round(Number(goalKm) * 1000) : null,
        bestPaceS: activity === 'run' ? bestTrackedPaceS() : null,
        activity,
      };
      // Once more, right before the start: the answer may have changed since the workout was chosen.
      if (guided && (await coach.check()) !== 'ready') return { ok: false as const, reason: 'held' as const };
      return startRun(autoPause, race ? (linkOn ? race : null) : undefined, { activity, coach: voiceCoach, ...(guided ? { guided } : {}) });
    })());
    setBusy(false);
    if (r.ok) countUsage(`run.start.${activity}`);
    if (!r.ok) {
      stepSub.current?.remove();
      // Never start over an unsaved run: show it so it can be saved or discarded first.
      if (r.reason === 'unfinished') return setLaunch('unfinished');
      if (r.reason === 'held') return; // the reason shows above Start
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
    const coach = activeRun()?.coach;
    const from = activeRun()?.guided;
    setCoachDate(from?.coach?.date ?? null);
    setAskFeel(!!(from?.coach || from?.askFeel || from?.plan));
    const run = stopRun({ steps: steps.current, weightKg: kg !== null && kg >= 30 && kg <= 250 ? kg : null });
    if (run) coachOnStop(coach, { distanceM: run.distance_m, movingS: run.moving_seconds, avgPaceSPerKm: run.avg_pace_sec_per_km });
    setFinished(run);
    setLive(null);
  };

  // Saved on the phone first, then straight to the run; the upload happens in the background (works offline; a slow
  // race-day connection never leaves the runner waiting on this screen — emulator check on the Expo APK, 1 Nov).
  // IR13-03: a phone that can't write it says so; the recording stays, and Save works again when there is room.
  const save = (run: Omit<LocalRun, 'synced'>) => {
    try {
      linkCoach(keepFinishedRun(run), run.id);
    } catch {
      return setMessage(`This ${run.activity_type === 'walk' ? 'walk' : 'run'} could not be saved on this phone. It is still here. Make some room on the phone, then tap Save again.`);
    }
    void syncRuns();
    router.replace({ pathname: '/runs/[id]', params: { id: run.id, saved: '1' } });
  };
  const onSave = () => {
    if (finished) save(finished);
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
    const was = activeRun()?.activity ?? 'run';
    const onSaveUnfinished = () => {
      void (async () => {
        const run = finishUnfinishedRun(await getWeightKg(runner));
        if (run) save(run);
      })();
    };
    return (
      <Screen footer={<EmergencyButton />}>
        <Stack.Screen options={{ title: `Unfinished ${was}`, headerBackVisible: false, gestureEnabled: false }} />
        <View testID="run-unfinished" style={{ gap: 6 }}>
          <T variant="headline">{`You have an unfinished ${was}`}</T>
          <T>{`${(recover.distanceM / 1000).toFixed(2)} km · ${formatDuration(recover.movingS)}`}</T>
          <T variant="muted">{`Recording stopped at ${ended}, probably because the app was closed, your phone's battery saver stopped it, or the phone lost GPS. Distance and time are up to that point. Continue recording to carry on with this ${was} (it will say how long there was no position).`}</T>
        </View>
        {recover.route.length > 1 ? (
          <RaceMap label="Your route" height={220} route={recover.route.map((p) => [p.lng, p.lat] as [number, number])} breaks={recover.routeBreaks} showLabels={false} />
        ) : null}
        <Button label="Save" onPress={onSaveUnfinished} />
        <Button
          label="Continue recording"
          variant="secondary"
          onPress={() =>
            void continueRun().then((ok) => {
              if (!ok) return setMessage('Recording could not restart. Save it, then start a new one.');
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
            Alert.alert(`Discard this ${was}?`, 'It will be deleted from this phone.', [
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
    const finishedLine = decodePolyline(finished.route_polyline).map((p) => [p.lng, p.lat] as [number, number]);
    if (replay) return <RouteReplay route={finishedLine} breaks={finished.route_breaks} run={finished} onClose={() => setReplay(false)} />;
    return (
      <Screen footer={<EmergencyButton />}>
        <Stack.Screen options={{ title: finished.activity_type === 'walk' ? 'Walk finished' : 'Run finished', headerBackVisible: false }} />
        <View testID="run-summary" style={{ gap: 6 }}>
          <Segmented<ActivityType>
            label="This was a"
            options={(['run', 'walk'] as const).map((a) => ({ value: a, label: ACTIVITY_LABEL[a] }))}
            value={finished.activity_type ?? 'run'}
            onChange={(a) => {
              const kg = weight.trim() === '' ? null : Number(weight);
              setFinished(withActivity(finished, a, kg !== null && kg >= 30 && kg <= 250 ? kg : null));
            }}
            stretch
          />
          <RunStats run={finished} />
          {finished.steps !== null ? <T variant="muted">{`${finished.steps} steps`}</T> : null}
        </View>
        {askFeel ? (
          <View testID="coach-summary-feel" style={{ gap: 6 }}>
            <T style={{ fontWeight: '700' }}>{coachRules.wording.feelQuestion}</T>
            <T variant="caption">{coachDate ? 'Saved to your Coach plan on this phone.' : 'Stays on this phone. If you were in pain or unwell, your plans pause.'}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(Object.entries(coachRules.wording.feelOptions) as [Feel, string][]).map(([f, text]) => (
                <Chip key={f} label={text} selected={feel === f} onPress={() => setFeel(feel === f ? undefined : f)} />
              ))}
            </View>
            {feel === 'pain' ? <Notice tone="danger">{coachRules.wording.pain}</Notice> : null}
          </View>
        ) : null}
        {finished.point_count > 1 ? (
          <RaceMap label="Your route" height={240} route={finishedLine} breaks={finished.route_breaks} showLabels={false} mapSwitch />
        ) : null}
        {replayPlan(finishedLine, finished.route_breaks) ? <Button label="Replay my route" variant="secondary" testID="route-replay-open" onPress={() => setReplay(true)} /> : null}
        {message ? <Notice tone="danger">{message}</Notice> : null}
        <Button label={finished.activity_type === 'walk' ? 'Save walk' : 'Save run'} onPress={onSave} />
        <Button
          label="Discard"
          variant="danger"
          onPress={() =>
            Alert.alert(finished.activity_type === 'walk' ? 'Discard this walk?' : 'Discard this run?', 'It will be deleted from this phone.', [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Discard', style: 'destructive', onPress: () => (painNow(), discardActiveRun(), router.back()) },
            ])
          }
        />
      </Screen>
    );
  }

  if (live) {
    const route = mapRoute;
    const walking = activeRun()?.activity === 'walk';
    return (
      <Screen ownNotice footer={<EmergencyButton />}>
        <Stack.Screen options={{ title: live.paused ? 'Paused' : live.autoPaused ? 'Auto-paused' : (activeRun()?.activity ?? 'run') === 'walk' ? 'Walking' : 'Running', headerBackVisible: false, gestureEnabled: false }} />
        <View testID="run-live" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {[
            ['Time', formatDuration(live.movingS)],
            ['Distance', `${(live.distanceM / 1000).toFixed(2)} km`],
            ['Pace', `${formatPace(live.avgPaceSPerKm)} /km`],
          ].map(([k, v]) => (
            <View key={k} style={{ alignItems: 'center', flex: 1 }}>
              <T variant="caption">{k}</T>
              <T numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: fontSize.headline, fontWeight: '800', color: c.ink }}>{v}</T>
            </View>
          ))}
        </View>
        {/* What to do now and next sits right under the numbers, visible without scrolling (emulator check, map C-37). */}
        {activeRun()?.guided && <GuidedProgress />}
        {live.paused ? <Notice tone="info">Paused. Time and distance aren&apos;t counting.</Notice> : live.autoPaused ? <Notice tone="info">Auto-paused while you&apos;re stopped.</Notice> : null}
        {missingTimeText(live.missingS) ? <Notice tone="info" testID="missing-time">{missingTimeText(live.missingS)}</Notice> : null}
        <T variant="caption">{Platform.OS==='ios' ? 'Keep RunLime open for recording. Lock-screen stats are unavailable on iPhone. Check the location indicator.' : 'Recording continues with the screen locked. A notification shows while you are recording.'}</T>
        {cardMissing ? (
          <Notice tone="danger" testID="card-missing">
            <View style={{ gap: 8 }}>
              <T>The recording notification is missing. Android may stop recording when the screen is locked. Keep RunLime open, or show the notification again.</T>
              <Button variant="secondary" label="Show it again" onPress={() => void restoreRecordingCard().then((ok) => {
                // The run waits for an answer: show the question, this button never answers it.
                if (activeRun()?.askedAt) return setLaunch('unfinished');
                setCardMissing(!ok);
              })} />
            </View>
          </Notice>
        ) : null}
        {/* Lower while Stop asks, so "Stop run" is never under the Emergency bar (emulator, 23 Dec 2026). */}
        <RaceMap label="Your route so far" height={confirmStop ? 100 : activeRun()?.guided ? 200 : 260} route={route.route} breaks={route.breaks} showLabels={false} me={here} mapSwitch />
        {/* Pause and Stop right under the map: in a Coach session they were below the screen (emulator, 22 Dec 2026). */}
        {confirmStop ? (
          <View testID="stop-confirm" accessibilityLiveRegion="polite" style={{ gap: 8, padding: 12, borderRadius: 12, borderWidth: 2, borderColor: c.danger }}>
            <T style={{ fontWeight: '800' }}>{walking ? 'Stop this walk?' : 'Stop this run?'}</T>
            <T variant="muted">You can save it or discard it next.</T>
            <Button label={walking ? 'Stop walk' : 'Stop run'} variant="danger" onPress={onConfirmStop} />
            <Button label={walking ? 'Keep walking' : 'Keep running'} variant="secondary" onPress={() => setConfirmStop(false)} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              {live.paused ? <Button label="Resume" onPress={() => (resumeRun(), setLive(liveSummary()))} /> : <Button label="Pause" variant="secondary" onPress={() => (pauseRun(), setLive(liveSummary()))} />}
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Stop" variant="danger" onPress={() => setConfirmStop(true)} />
            </View>
          </View>
        )}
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
        {/* Below Pause and Stop: above the map it pushed Stop under the Emergency bar (T-5, emulator run 51411382205). */}
        {missingTimeText(live.missingS) && Platform.OS === 'android' ? (
          <>
            <T variant="caption" testID="missing-help">{`Your phone may be stopping RunLime in the background. ${backgroundHelp()}`}</T>
            <Button label="Open RunLime’s phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />
          </>
        ) : null}
        {/* T-3: below Pause and Stop, so opening the share step never pushes them away. */}
        <Music />
      </Screen>
    );
  }

  return (
    <Screen footer={<EmergencyButton />}>
      <Stack.Screen options={{ title: activity === 'walk' ? 'Start walk' : 'Start run' }} />
      {guided && <><T variant="title">{guided.title}</T><Button variant="secondary" label="Remove workout" onPress={() => setGuided(undefined)} /><StartGate coach={coach} />{mayStart ? null : <T variant="caption">To go without the workout, press Remove workout.</T>}</>}
      <T>{activity === 'walk' ? 'Your walk' : 'Your run'} is private: only you see it. It works offline and uploads when you&apos;re back online.</T>
      <Segmented<ActivityType>
        label="Activity"
        options={(['run', 'walk'] as const).map((a) => ({ value: a, label: ACTIVITY_LABEL[a] }))}
        value={activity}
        onChange={setActivityState}
        stretch
      />
      {race ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }}>{`Link this run to ${race.name}`}</T>
            <T variant="caption">You&apos;re checked in. The run counts towards this race in your race totals.</T>
          </View>
          <Switch accessibilityLabel={`Link this run to ${race.name}`} value={linkOn} onValueChange={setLinkOn} />
        </View>
      ) : null}
      {message ? <Notice tone="danger">{message}</Notice> : null}
      <Button label="Start" onPress={() => void onStart()} busy={busy} disabled={!mayStart} />
      <T style={{ fontWeight: '700', marginTop: 8 }}>{activity === 'walk' ? 'Settings for this walk' : 'Settings for this run'}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>Auto-pause</T>
          <T variant="caption">Pauses when you stop (traffic lights, water) and resumes when you move.</T>
        </View>
        <Switch accessibilityLabel="Auto-pause" value={autoPause} onValueChange={setAutoPauseState} />
      </View>
      <T style={{ fontWeight: '700' }}>Voice</T>
      {Platform.OS==='ios' && <T variant="caption">Turn off silent mode to hear spoken updates on iPhone.</T>}
      <Segmented<VoiceMode>
        label="Voice"
        options={voiceModesOffered(motivationOk).map((m) => ({ value: m, label: VOICE_MODE_LABEL[m] }))}
        value={voiceMode}
        onChange={(mode) => updateVoice({ mode })}
        stretch
      />
      {voiceMode !== 'off' ? (
        <>
          <Segmented<'km' | 'half'>
            label="Distance updates"
            options={[
              { value: 'km', label: 'Every km' },
              { value: 'half', label: 'Every ½ km' },
            ]}
            value={voice.every}
            onChange={(every) => updateVoice({ every })}
            stretch
          />
          <Segmented<'0' | '5' | '10'>
            label="Time updates"
            options={[
              { value: '0', label: 'No time updates' },
              { value: '5', label: 'Every 5 min' },
              { value: '10', label: 'Every 10 min' },
            ]}
            value={String(voice.timeEveryMin) as '0' | '5' | '10'}
            onChange={(t) => updateVoice({ timeEveryMin: Number(t) as TimeEveryMin })}
            stretch
          />
          {voiceMode === 'coach' ? (
            <>
              <T variant="caption">Distance goal (optional): adds halfway and last-500 m encouragement.</T>
              <Segmented<string>
                label="Distance goal"
                options={[
                  { value: 'none', label: 'None' },
                  { value: '3', label: '3K' },
                  { value: '5', label: '5K' },
                  { value: '10', label: '10K' },
                  { value: '21.1', label: '21.1K' },
                ]}
                value={goalKm}
                onChange={setGoalKm}
                stretch
              />
            </>
          ) : null}
        </>
      ) : null}
      <T variant="caption">
        Spoken on your phone at media volume; music goes quieter while it speaks. Works with the screen locked. Nothing is sent anywhere. Quiet for the first 30 seconds and
        while paused.
      </T>
      <TextField
        label="Body weight in kg (optional)"
        hint="Only for calorie estimates. Your weight stays on this phone, is never sent to RunLime, and is removed when you sign out. The calorie estimate is saved with your run. Coach keeps its own weight, also only on this phone."
        value={weight}
        onChangeText={setWeight}
        keyboardType="numeric"
        maxLength={5}
      />
      <Notice tone="info">
        {`Locking the screen is fine. Don't swipe RunLime away while recording.${Platform.OS === 'android' ? ` If a recording ever stops by itself, your phone may be saving battery. ${backgroundHelp()}` : ''}`}
      </Notice>
      <Button label="Open RunLime’s phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />
    </Screen>
  );
}

const STEP_LABEL = { 'warm-up': 'Warm-up walk', run: 'Run', walk: 'Walk', recover: 'Easy recovery', 'cool-down': 'Cool-down walk', fast: 'Hard effort', easy: 'Easy run' } as const;
const stepLength = (s: { durationS: number } | { distanceM: number }) =>
  'durationS' in s ? (s.durationS % 60 ? `${Math.floor(s.durationS / 60)}:${String(s.durationS % 60).padStart(2, '0')} min` : `${s.durationS / 60} min`) : `${s.distanceM} m`;
/** The guided workout in plain words: what to do now, what comes next (message 2026-12-21-09). */
function GuidedProgress() {
  const g = activeRun()?.guided;
  if (!g) return null;
  const i = g.workout.state?.index ?? 0;
  const step = g.workout.steps[i];
  const next = g.workout.steps[i + 1];
  return (
    <View testID="guided-progress" style={{ gap: 2 }}>
      <T variant="title">{g.title}</T>
      {step ? (
        <>
          <T style={{ fontWeight: '800' }}>{`Now: ${STEP_LABEL[step.type]} · ${stepLength(step)} (step ${i + 1} of ${g.workout.steps.length})`}</T>
          {step.label ? <T testID="guided-step-label">{step.label}</T> : null}
          {next ? <T variant="muted">{`Next: ${STEP_LABEL[next.type]} · ${stepLength(next)}`}</T> : null}
        </>
      ) : <T style={{ fontWeight: '800' }}>Workout complete</T>}
    </View>
  );
}
