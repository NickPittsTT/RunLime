import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Vibration, View } from 'react-native';
import { coachRules, kindOfModule, moduleById, skipTo, timerAt, timerCuesBetween, timerPlan, type Feel } from '@runlime/shared/training';
import { StartGate } from '@/components/StartGate';
import { Button, Chip, Notice, Screen, T } from '@/components/ui';
import { useCoach } from '@/lib/useCoach';
import { finishTimerSession, saveTold } from '@/lib/coachStore';
import { startState } from '@/lib/workoutStart';
import { useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';

/**
 * Circuit and mobility timer (message 2026-12-21-11 §3; review disposition CX-35). Strength circuits, mobility and
 * indoor rain-day sessions from the Coach library, with spoken cues at the right second: each exercise, rest, "next
 * up", "ten seconds", the last round, halfway and the finish. Nothing plays until Start is pressed (no autoplay);
 * every spoken line is also written in the transcript; Voice off silences it; Skip moves to the next part without
 * saying the skipped cues; Stop ends the session without recording it. The screen stays on while the timer runs.
 * Everything stays on this phone.
 */
const w = coachRules.wording;
const feels = Object.entries(w.feelOptions) as [Feel, string][];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const KEEP = 'runlime-session-timer';

export default function SessionTimer() {
  const router = useRouter();
  const { c } = useTheme();
  const { session } = useSession();
  // BR-1: whatever opened it (library, season, plan, link), a session waits while pain or illness has paused guidance.
  // IR12-02: and until it is known whether there is a pause; asked once more when Start is pressed.
  const coach = useCoach();
  const [checking, setChecking] = useState(false);
  const p = useLocalSearchParams<{ module: string; level?: string; coach?: string; indoor?: string; seed?: string }>();
  const m = moduleById(String(p.module ?? ''));
  const level = (Math.min(3, Math.max(1, Number(p.level) || 1)) as 1 | 2 | 3);
  const plan = useMemo(() => (m ? timerPlan(m, level, Number(p.seed) || 0) : undefined), [m, level, p.seed]);
  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [started, setStarted] = useState(false);
  const [voice, setVoice] = useState(true);
  const [heard, setHeard] = useState<{ at: number; text: string }[]>([]);
  const [answer, setAnswer] = useState<Feel | null>(null);
  const clock = useRef({ base: 0, from: 0, said: -1 });
  const voiceOn = useRef(voice);
  useEffect(() => { voiceOn.current = voice; }, [voice]);

  const speak = (lines: { at: number; text: string }[]) => {
    if (!lines.length) return;
    setHeard((h) => [...h, ...lines]);
    // After the phone was asleep or the app in the background, say only the latest line (no burst of old cues).
    const text = lines.at(-1)!.text;
    Vibration.vibrate(120);
    if (voiceOn.current) {
      try { Speech.stop(); Speech.speak(text); } catch { /* speech is optional; the transcript has it */ }
    }
  };

  useEffect(() => {
    if (!running || !plan) return;
    void activateKeepAwakeAsync(KEEP).catch(() => undefined);
    const tick = () => {
      const now = Math.min(plan.totalS, Math.floor(clock.current.from + (Date.now() - clock.current.base) / 1000));
      const due = timerCuesBetween(plan, clock.current.said, now);
      clock.current.said = now;
      speak(due);
      setElapsed(now);
      if (now >= plan.totalS) setRunning(false);
    };
    const id = setInterval(tick, 250);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
      deactivateKeepAwake(KEEP);
    };
  }, [running, plan]);
  useEffect(() => () => { try { Speech.stop(); } catch { /* optional */ } }, []);

  if (!m || !plan) {
    return <Screen><Notice tone="danger">This session is not in the library.</Notice></Screen>;
  }
  if (startState(coach) !== 'ready' && !started) return <Screen testID="session-timer"><T variant="headline">{m.name} · level {level}</T><StartGate coach={coach} /></Screen>;
  const lv = m.levels[level - 1]!;
  const at = timerAt(plan, elapsed);
  const item = plan.items[at.index]!;
  const next = plan.items[at.index + 1];
  const finished = started && at.finished;

  const start = async () => {
    if (!started) {
      setChecking(true);
      const state = await coach.check();
      setChecking(false);
      if (state !== 'ready') return; // the reason shows instead of the timer
    }
    clock.current = { base: Date.now(), from: elapsed, said: started ? clock.current.said : -1 };
    setStarted(true);
    setRunning(true);
  };
  const pause = () => { setRunning(false); try { Speech.stop(); } catch { /* optional */ } };
  const skip = () => {
    const to = skipTo(plan, elapsed);
    clock.current = { base: Date.now(), from: to, said: to - 0.5 };
    setElapsed(to);
  };
  const stop = () => Alert.alert('Stop this session?', 'It will not be recorded.', [
    { text: 'Keep going', style: 'cancel' },
    { text: 'Stop', style: 'destructive', onPress: () => { pause(); router.back(); } },
  ]);
  const done = (f: Feel) => {
    setAnswer(f);
    const log = { module: m.id, kind: kindOfModule(m.type), minutes: Math.max(1, Math.round(plan.totalS / 60)) };
    const user = session?.user.id;
    if (user) saveTold(user, () => finishTimerSession(user, p.coach ? String(p.coach) : null, f, p.coach && p.indoor ? m.id : undefined, log), f === 'pain');
  };

  return (
    <Screen testID="session-timer">
      <T variant="headline">{m.name} · level {level}</T>
      {!started ? (
        <>
          <T>{m.summary}</T>
          <T variant="muted">{Math.round(plan.totalS / 60)} min · {lv.effortText}</T>
          <Notice tone="info">{lv.stopIf}</Notice>
          <T variant="caption">{lv.safety}</T>
          {plan.hydration ? <T variant="caption">{plan.hydration}</T> : null}
        </>
      ) : null}
      {finished ? (
        <View testID="timer-finished" style={{ gap: 8 }}>
          <Notice tone="success">Session complete.</Notice>
          {!answer ? (
            <>
              <T style={{ fontWeight: '700' }}>{w.feelQuestion}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {feels.map(([f, text]) => <Chip key={f} label={text} selected={false} onPress={() => done(f)} />)}
              </View>
            </>
          ) : null}
          {answer === 'pain' ? <Notice tone="danger">{w.pain}</Notice> : null}
          {answer ? <Button label="Done" onPress={() => router.back()} /> : null}
        </View>
      ) : (
        <View testID="timer-now" style={{ gap: 6, alignItems: 'center', paddingVertical: 8 }}>
          <T variant="caption">{item.kind === 'work' ? 'Now' : item.kind === 'rest' ? 'Rest' : item.kind === 'warm-up' ? 'Warm-up' : 'Cool-down'}{item.round ? ` · round ${item.round} of ${item.rounds}` : ''}</T>
          <T variant="headline" testID="timer-title">{item.title}</T>
          <T testID="timer-left" accessibilityLabel={`${Math.ceil(at.left)} seconds left`} style={{ fontSize: 64, fontWeight: '800', color: c.ink, fontVariant: ['tabular-nums'] }}>{mmss(Math.ceil(at.left))}</T>
          <T style={{ textAlign: 'center' }}>{item.text}</T>
          {next ? <T variant="muted">Next: {next.title} ({mmss(next.seconds)})</T> : null}
          <T variant="caption">{mmss(plan.totalS - elapsed)} left in the session</T>
        </View>
      )}
      {!finished ? (
        <View style={{ gap: 8 }}>
          {running ? <Button testID="timer-pause" label="Pause" onPress={pause} /> : <Button testID="timer-start" label={started ? 'Resume' : 'Start'} busy={checking} onPress={() => void start()} />}
          {started ? <Button testID="timer-skip" variant="secondary" label="Skip to next" onPress={skip} /> : null}
          {started ? <Button testID="timer-stop" variant="secondary" label="Stop" onPress={stop} /> : null}
          <Button testID="timer-voice" variant="secondary" label={voice ? 'Voice off' : 'Voice on'} onPress={() => { setVoice((v) => !v); try { Speech.stop(); } catch { /* optional */ } }} />
        </View>
      ) : null}
      {heard.length ? (
        <View testID="timer-transcript" style={{ gap: 2 }}>
          <T variant="title">What the coach said</T>
          {heard.map((h, i) => <T key={i} variant="caption">{mmss(h.at)} · {h.text}</T>)}
        </View>
      ) : null}
    </Screen>
  );
}
