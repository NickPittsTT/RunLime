import { useRouter } from 'expo-router';
import * as Speech from 'expo-speech';
import { useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { coachLibrary, coachRules, moduleById, moduleMinutes, sessionMode, speechesFor, themedAfter, type CoachGoal } from '@runlime/shared/training';
import { DoneAndFeel, PainPause } from '@/components/PainPause';
import { Button, LinkRow, Notice, T } from '@/components/ui';
import { closeOffer, longTermOpen, moveThemed, reviewsDue, startThemed, themedProgramme, tickThemed } from '@/lib/coachJourney';
import { painPaused, pauseForPain, todayTT, type CoachData } from '@/lib/coachStore';
import { openModule } from '@/lib/openModule';
import { useTheme } from '@/lib/theme';

/** Pieces of "After 6 months" and the long-term extras (21-11 §7, §9; CX-32). Everything stays on this phone. */
const w = coachRules.wording;
type Update = (d: CoachData) => void;

/** One waiting milestone note. The spoken reflection plays only when Listen is pressed; its words are always written. */
export function MilestoneOffer({ data, update }: { data: CoachData; update: Update }) {
  const { c, radius } = useTheme();
  const [playing, setPlaying] = useState(false);
  const id = data.milestones.offer;
  const m = id ? coachLibrary().milestones.find((x) => x.id === id) : undefined;
  const stop = () => {
    setPlaying(false);
    try { void Promise.resolve(Speech.stop()).catch(() => undefined); } catch { /* speech is optional */ }
  };
  // Leaving the screen (or a newer note) stops the voice.
  useEffect(() => () => { try { void Promise.resolve(Speech.stop()).catch(() => undefined); } catch { /* optional */ } }, [id]);
  if (!m || !data.milestones.on) return null;
  const list = speechesFor(m.id);
  const speech = list.length ? list[todayTT() % list.length] : undefined;
  const listen = () => {
    setPlaying(true);
    try { Speech.speak(speech!.transcript, { onDone: () => setPlaying(false), onStopped: () => setPlaying(false), onError: () => setPlaying(false) }); } catch { setPlaying(false); }
  };
  return (
    <View testID="milestone-offer" style={{ gap: 8, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: 14 }}>
      <T variant="caption">{w.milestoneOffer}</T>
      <T variant="title">{m.name}</T>
      <T>{m.description}</T>
      {speech ? <T testID="milestone-transcript" variant="muted">{speech.transcript}</T> : null}
      {speech ? <Button testID="milestone-listen" label={playing ? w.speechStop : w.speechListen} onPress={playing ? stop : listen} /> : null}
      <Button testID="milestone-skip" variant="secondary" label={speech ? w.speechSkip : 'Close'} onPress={() => { stop(); update(closeOffer(data)); }} />
    </View>
  );
}

/** Look-back cards that are ready and not opened yet, and the way to everything else. */
export function JourneyLinks({ data }: { data: CoachData }) {
  const router = useRouter();
  const open = (kind: string) => router.push({ pathname: '/coach-review', params: { kind } });
  return (
    <View testID="coach-journey" style={{ gap: 8 }}>
      {reviewsDue(data).map((k) => (
        <View key={k} style={{ gap: 8 }}>
          <Notice tone="success">{k === 'six-month' ? w.reviewDue : `${w.yearTitle}: ${k.slice(5)} is ready to look back on.`}</Notice>
          <Button testID={`coach-review-${k}`} label={k === 'six-month' ? 'See my 6 months' : 'See my year'} onPress={() => open(k)} />
        </View>
      ))}
      <LinkRow label="Milestones, reviews and this month’s challenge" onPress={() => router.push('/journey')} />
    </View>
  );
}

/** Six-week focus programmes after a goal; long-term library rules apply (6 months on Coach, or advanced and expert). */
export function FocusProgrammes({ data, update, goal, onStarted }: { data: CoachData; update: Update; goal?: CoachGoal; onStarted?: () => void }) {
  if (!longTermOpen(data)) return null;
  const list = goal ? themedAfter(goal) : coachLibrary().programmes;
  if (!list.length) return null;
  const go = (id: string) => { update(startThemed(data, id)); onStarted?.(); };
  const start = (id: string) => data.setup && data.start && data.state?.status !== 'complete'
    ? Alert.alert('Start this programme?', w.themedReplaces, [{ text: 'Cancel', style: 'cancel' }, { text: 'Start', onPress: () => go(id) }])
    : go(id);
  return (
    <View testID="focus-programmes" style={{ gap: 10 }}>
      <T variant="title">{w.themed}</T>
      {list.map((p) => (
        <View key={p.id} style={{ gap: 6 }}>
          <T style={{ fontWeight: '800' }}>{p.name} · {p.weeks} weeks</T>
          <T>{p.purpose}</T>
          <T variant="caption">{p.suits}</T>
          {data.themed?.id === p.id
            ? <T variant="caption">Running now, on the Coach screen.</T>
            : <Button testID={`focus-start-${p.id}`} variant="secondary" label={`Start ${p.name}`} onPress={() => start(p.id)} />}
        </View>
      ))}
    </View>
  );
}

/** The focus programme that is running: this week's sessions; the person decides when to move on or repeat. */
export function FocusWeek({ data, update }: { data: CoachData; update: Update }) {
  const router = useRouter();
  const p = themedProgramme(data);
  const t = data.themed;
  if (!p || !t) return null;
  const week = p.outline.find((x) => x.week === t.week)!;
  const last = t.week >= p.weeks;
  const paused = painPaused(data);
  return (
    <View testID="focus-week" style={{ gap: 10 }}>
      <T variant="headline">{p.name}</T>
      <T testID="focus-week-title" variant="title">Week {t.week} of {p.weeks}{week.lighter ? ' · lighter' : ''}</T>
      {paused ? <PainPause data={data} update={update} /> : <T>{week.focus}</T>}
      {paused ? null : week.sessions.map((s, i) => {
        const m = moduleById(s.module);
        if (!m) return null;
        const done = t.done.includes(`${t.week}:${i}`);
        const log = sessionMode(m) === 'log';
        return (
          <View key={i} testID={`focus-session-${i}`} style={{ gap: 6, paddingVertical: 4 }}>
            <T style={{ fontWeight: '800' }}>{m.name} · level {s.level} · {moduleMinutes(m, s.level)} min{done ? ' · done' : ''}</T>
            {s.note ? <T variant="muted">{s.note}</T> : null}
            {done ? null : <Button testID={`focus-open-${i}`} label={log ? 'Log it afterwards' : 'Start'} onPress={() => (log ? router.push('/library') : openModule(router, m, s.level, todayTT()))} />}
            {done ? null : <DoneAndFeel testID={`focus-tick-${i}`} onDone={(f) => update(f === 'pain' ? pauseForPain(tickThemed(data, i)) : tickThemed(data, i))} />}
          </View>
        );
      })}
      {paused ? null : <Button testID="focus-next" label={last ? 'Finish this programme' : 'That felt comfortable: next week'} onPress={() => update(moveThemed(data, 'next'))} />}
      {paused ? null : <Button testID="focus-repeat" variant="secondary" label="Repeat this week" onPress={() => update(moveThemed(data, 'repeat'))} />}
      <LinkRow label="End this programme" danger onPress={() => Alert.alert('End this programme?', 'What you have done stays in your history.', [
        { text: 'Keep going', style: 'cancel' }, { text: 'End', style: 'destructive', onPress: () => update(moveThemed(data, 'end')) },
      ])} />
    </View>
  );
}
