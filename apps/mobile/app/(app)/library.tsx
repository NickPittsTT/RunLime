import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import {
  coachLibrary, coachRules, day, moduleMinutes, moduleWorkout, offerable, sessionMode, type CoachModule,
} from '@runlime/shared/training';
import { Button, Chip, Notice, Screen, T } from '@/components/ui';
import { loadCoach, todayTT } from '@/lib/coachStore';
import { chooseWorkout } from '@/lib/guided';
import { useSession } from '@/state/session';

/**
 * Coach workout library (message 2026-12-21-11 §3). Walks and runs open on the run screen as guided sessions with
 * their own spoken cues; strength, mobility and indoor sessions open the circuit timer; pool sessions have no guided
 * audio (CX-33). Long-term sessions appear after 6 months on Coach (21-11 §7); event-only sessions never appear here.
 */
const TYPES: [CoachModule['type'], string][] = [
  ['walk', 'Walks'], ['run', 'Runs'], ['strength', 'Strength circuits'], ['mobility', 'Mobility'],
  ['recovery', 'Recovery'], ['rain-day', 'Indoor (rainy days)'], ['cross-training', 'Cross-training'],
];

export default function Library() {
  const router = useRouter();
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const [coachDays, setCoachDays] = useState(0);
  const [level, setLevel] = useState<Record<string, 1 | 2 | 3>>({});
  useFocusEffect(useCallback(() => {
    void loadCoach(user).then((d) => setCoachDays(d.start ? Math.max(0, todayTT() - day.parse(d.start)) : 0)).catch(() => undefined);
  }, [user]));
  const all = coachLibrary().modules;
  const shown = all.filter((m) => offerable(m, { path: 'browse', coachDays }));
  const locked = all.filter((m) => m.library === 'long-term' && !m.eventOnly && !shown.includes(m)).length;
  const seed = todayTT();

  const open = (m: CoachModule) => {
    const lv = level[m.id] ?? 1;
    const mode = sessionMode(m);
    if (mode === 'route') {
      chooseWorkout({ title: `${m.name} · level ${lv}`, workout: moduleWorkout(m, lv, seed), activity: m.type === 'run' ? 'run' : 'walk' });
      router.push('/run');
    } else if (mode === 'timer') {
      router.push({ pathname: '/session-timer', params: { module: m.id, level: String(lv), seed: String(seed) } });
    }
  };

  return (
    <Screen testID="library">
      <T variant="caption" testID="coach-caveat-line">{coachRules.wording.everyScreen}</T>
      {locked ? <Notice tone="info">{`${locked} more sessions unlock after 6 months on Coach.`}</Notice> : null}
      {TYPES.map(([type, heading]) => {
        const list = shown.filter((m) => m.type === type);
        if (!list.length) return null;
        return (
          <View key={type} style={{ gap: 10 }}>
            <T variant="title">{heading}</T>
            {list.map((m) => {
              const lv = level[m.id] ?? 1;
              const mode = sessionMode(m);
              return (
                <View key={m.id} testID={`library-${m.id}`} style={{ gap: 6, paddingVertical: 4 }}>
                  <T style={{ fontWeight: '800' }}>{m.name} · {moduleMinutes(m, lv)} min</T>
                  <T variant="muted">{m.summary}</T>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {([1, 2, 3] as const).map((n) => <Chip key={n} label={`Level ${n}`} selected={lv === n} onPress={() => setLevel((v) => ({ ...v, [m.id]: n }))} />)}
                  </View>
                  {m.hydration ? <T variant="caption">{m.hydration}</T> : null}
                  {mode === 'log'
                    ? <T variant="caption">No spoken guidance in the pool. Do it at your own pace and note the time and how it felt afterwards.</T>
                    : <Button testID={`library-start-${m.id}`} label={mode === 'route' ? 'Start guided session' : 'Start timer'} onPress={() => open(m)} />}
                </View>
              );
            })}
          </View>
        );
      })}
      <T variant="caption">Everything here stays on this phone.</T>
    </Screen>
  );
}
