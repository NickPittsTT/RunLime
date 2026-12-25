import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import {
  coachLibrary, coachRules, continuousRun, dateOf, kindOfModule, moduleMinutes, offerable, sessionMode, type CoachModule, type Feel, type Outing,
} from '@runlime/shared/training';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { FoldHeader } from '@/components/FoldHeader';
import { FocusProgrammes } from '@/components/Journey';
import { PainPause, PausedHere } from '@/components/PainPause';
import { StartGate } from '@/components/StartGate';
import { Button, Chip, LinkRow, Notice, Screen, T, TextField } from '@/components/ui';
import { checkJourney } from '@/lib/coachJourney';
import { acceptCaveat, caveatAccepted, coachDays, logSession, newLogId, painPaused, removeSession, todayTT, type CoachData, type SessionLog } from '@/lib/coachStore';
import { openModule } from '@/lib/openModule';
import { useTheme } from '@/lib/theme';
import { useCoach } from '@/lib/useCoach';

/**
 * Coach workout library (message 2026-12-21-11 §3). Walks and runs open on the run screen as guided sessions with
 * their own spoken cues; strength, mobility and indoor sessions open the circuit timer; pool sessions have no guided
 * audio (CX-33). Long-term sessions appear after 6 months on Coach, or from day one for advanced and expert runners;
 * cross-training is logged as time and feel (21-11 §7). Event-only sessions never appear here.
 */
const TYPES: [CoachModule['type'], string][] = [
  ['walk', 'Walks'], ['run', 'Runs'], ['strength', 'Strength circuits'], ['mobility', 'Mobility'],
  ['recovery', 'Recovery'], ['rain-day', 'Indoor'], ['cross-training', 'Cross-training'],
];

const FIRST_RUN = 'walk-run';
const limits = coachRules.journey.logMinutes;
const feels = Object.entries(coachRules.wording.feelOptions) as [Feel, string][];

/** Cross-training: how long, and how it felt. Nothing else is asked. */
function LogForm({ start, onSave, onCancel }: { start: number; onSave: (minutes: number, feel: Feel) => void; onCancel: () => void }) {
  const [text, setText] = useState(String(start));
  const [feel, setFeel] = useState<Feel>();
  const [error, setError] = useState('');
  const submit = () => {
    const n = /^\d{1,3}$/.test(text.trim()) ? Number(text) : 0;
    if (n < limits.min || n > limits.max) return setError(`Type the minutes, from ${limits.min} to ${limits.max}.`);
    if (!feel) return setError('Choose how it felt.');
    onSave(n, feel);
  };
  return (
    <View testID="log-form" style={{ gap: 8 }}>
      <TextField label="Minutes" testID="log-minutes" keyboardType="number-pad" value={text} onChangeText={setText} />
      <T style={{ fontWeight: '700' }}>{coachRules.wording.feelQuestion}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {feels.map(([f, label]) => <Chip key={f} testID={`log-feel-${f}`} label={label} selected={feel === f} onPress={() => setFeel(f)} />)}
      </View>
      {feel === 'pain' ? <Notice tone="danger">{coachRules.wording.pain}</Notice> : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button testID="log-save" label="Save" onPress={submit} />
      <Button variant="secondary" label="Cancel" onPress={onCancel} />
      <T variant="caption">{coachRules.wording.crossTraining}</T>
    </View>
  );
}

const KIND: Record<Outing['kind'], string> = { walk: 'Walk', run: 'Run', strength: 'Strength', mobility: 'Mobility', other: 'Session' };
/** The latest logged sessions, with a way to take a wrong one out. */
function Recent({ data, update }: { data: CoachData; update: (d: CoachData) => void }) {
  const list = data.extras.filter((x) => x.id.startsWith('log:')).slice(-5).reverse();
  if (!list.length) return null;
  return (
    <View testID="library-recent" style={{ gap: 6 }}>
      <T variant="title">Logged lately</T>
      {list.map((x) => (
        <View key={x.id}>
          <T>{x.date} · {(x.module && coachLibrary().moduleById.get(x.module)?.name) || KIND[x.kind]} · {x.minutes} min{x.feel ? ` · ${coachRules.wording.feelOptions[x.feel]}` : ''}</T>
          <LinkRow label="Remove" danger onPress={() => update(removeSession(data, x.id))} />
        </View>
      ))}
    </View>
  );
}

export default function Library() {
  const router = useRouter();
  const { c } = useTheme();
  const coach = useCoach();
  const { data, update, runs } = coach;
  const [level, setLevel] = useState<Record<string, 1 | 2 | 3>>({});
  const [logging, setLogging] = useState<string>();
  // Q14 (owner, 23 Dec): the groups fold like the side menu; all closed at first, one open at a time.
  const [openType, setOpenType] = useState<CoachModule['type']>();
  // Q18 (owner, 24 Dec): the walk and jog session comes first, for people new to running.
  const all = [...coachLibrary().modules].sort((a, b) => Number(b.id === FIRST_RUN) - Number(a.id === FIRST_RUN));
  const shown = all.filter((m) => offerable(m, { path: 'browse', coachDays: data ? coachDays(data) : 0, ability: data?.ability }));
  const locked = all.filter((m) => m.library === 'long-term' && !m.eventOnly && !shown.includes(m)).length;
  const seed = todayTT();
  // BR-1: after "Pain or unwell" nothing guided starts here either, until Resume. A free run or walk stays possible.
  const paused = !!data && painPaused(data);

  const save = (log: SessionLog, feel: Feel) => {
    if (data) update(checkJourney(logSession(data, newLogId(), dateOf(seed), log, feel), runs), feel);
  };
  const open = (m: CoachModule) => openModule(router, m, level[m.id] ?? 1, seed);

  if (!data || coach.failed) return <Screen testID="library"><StartGate coach={coach} /></Screen>;
  if (!caveatAccepted(data)) return <Screen key="first" testID="library-first"><CoachFirstOpen onAccept={() => update(acceptCaveat(data))} /></Screen>;
  return (
    <Screen key="list" testID="library">
      <T variant="caption" testID="coach-caveat-line">{coachRules.wording.everyScreen}</T>
      {paused ? <PainPause data={data} update={update} /> : null}
      {locked ? <Notice tone="info">{`${locked} more sessions unlock after 6 months on Coach.`}</Notice> : null}
      {TYPES.map(([type, heading]) => {
        const list = shown.filter((m) => m.type === type);
        if (!list.length) return null;
        return (
          <View key={type} testID={`library-group-${type}`} style={{ gap: 10, borderTopWidth: 1, borderColor: c.border }}>
            <FoldHeader
              testID={`library-open-${type}`}
              title={heading}
              detail={`${list.length} ${list.length === 1 ? 'workout' : 'workouts'}`}
              expanded={openType === type}
              onPress={() => { setOpenType(openType === type ? undefined : type); setLogging(undefined); }}
            />
            {(openType === type ? list : []).map((m) => {
              const lv = level[m.id] ?? 1;
              const mode = sessionMode(m);
              return (
                <View key={m.id} testID={`library-${m.id}`} style={{ gap: 6, paddingVertical: 4 }}>
                  <T style={{ fontWeight: '800' }}>{m.name} · {moduleMinutes(m, lv)} min</T>
                  {m.id === FIRST_RUN ? <T testID="library-beginners" variant="caption">New to running? Start here: short jogs with walks between.</T> : null}
                  {continuousRun(m) ? <T testID={`library-continuous-${m.id}`} variant="caption">Continuous run: no timed walk breaks. You can still walk whenever you need to.</T> : null}
                  <T variant="muted">{m.summary}</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {([1, 2, 3] as const).map((n) => <Chip key={n} label={`Level ${n}`} selected={lv === n} onPress={() => setLevel((v) => ({ ...v, [m.id]: n }))} />)}
                  </View>
                  {m.hydration ? <T variant="caption">{m.hydration}</T> : null}
                  {mode === 'log'
                    ? <T variant="caption">No spoken guidance in the pool. Do it at your own pace, then log the time and how it felt.</T>
                    : <Button testID={`library-start-${m.id}`} label={mode === 'route' ? 'Start guided session' : 'Start timer'} disabled={!data || paused} onPress={() => open(m)} />}
                  {paused && mode !== 'log' ? <PausedHere where="at the top of this screen" /> : null}
                  {m.type === 'cross-training' && data ? (logging === m.id
                    ? <LogForm start={moduleMinutes(m, lv)} onSave={(minutes, feel) => { save({ module: m.id, kind: kindOfModule(m.type), minutes }, feel); setLogging(undefined); }} onCancel={() => setLogging(undefined)} />
                    : <Button testID={`library-log-${m.id}`} variant="secondary" label="Log it (time and feel)" onPress={() => setLogging(m.id)} />) : null}
                </View>
              );
            })}
          </View>
        );
      })}
      {data ? <Recent data={data} update={update} /> : null}
      {data ? <FocusProgrammes data={data} update={update} onStarted={() => router.navigate('/coach')} /> : null}
      <T variant="caption">Everything here stays on this phone.</T>
    </Screen>
  );
}
