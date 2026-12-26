import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Alert, View } from 'react-native';
import { coachRules, longDate, type EventDistance } from '@runlime/shared/training';
import { Button, Notice, T } from '@/components/ui';
import type { CoachData, CoachUpdate } from '@/lib/coachStore';
import { planRace, type PickedRace } from '@/lib/planPreset';
import { oldPlans, writePlan, type OldPlan } from '@/lib/planStore';
import { fetchRace } from '@/lib/raceDetail';

const w = coachRules.wording;

/** What changed about the race of the plan (B12-2), on Coach and Train for an event, until the person says OK. */
export function RaceNote({ data, update }: { data: CoachData; update: CoachUpdate }) {
  if (!data.raceNote) return null;
  return (
    <View testID="race-note" style={{ gap: 8 }}>
      <Notice tone="info">{data.raceNote}</Notice>
      <Button label="OK" testID="race-note-ok" variant="secondary" onPress={() => update({ ...data, raceNote: undefined })} />
    </View>
  );
}

const DISTANCE: Record<string, EventDistance> = { 5: '5k', 10: '10k', 21.1: 'half' };
/** Race plans made on the screen that RunLime no longer has: move each one to Train for an event, or remove it. */
export function OldRacePlans({ user, data, onMove }: { user: string; data: CoachData; onMove: (race: PickedRace) => void }) {
  const [plans, setPlans] = useState<OldPlan[]>([]);
  const [message, setMessage] = useState('');
  const load = useCallback(() => {
    let active = true;
    if (user) void oldPlans(user).then((p) => { if (active) setPlans(p); }, () => undefined);
    return () => { active = false; };
  }, [user]);
  useFocusEffect(load);
  const move = async (x: OldPlan) => {
    setMessage('');
    const r = await fetchRace(x.raceId).catch(() => null);
    if (!r?.race) return setMessage(r?.state === 'notFound' ? 'This race is no longer on RunLime. You can remove its plan.' : 'RunLime could not read this race now. Try again when you have a connection.');
    onMove({ ...planRace(r.race), distance: DISTANCE[x.plan!.distanceKm], ability: x.plan!.level, days: Math.max(3, x.plan!.runsPerWeek), oldKey: x.key });
  };
  const remove = (x: OldPlan) => Alert.alert('Remove this plan?', 'The plan is removed from this phone. Your saved runs stay.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => void writePlan(user, x.key).then(load, () => setMessage('The plan could not be removed. Please try again.')) },
  ]);
  if (!plans.length) return null;
  return (
    <View testID="old-race-plans" style={{ gap: 8 }}>
      <Notice tone="info">{w.oldRacePlan}</Notice>
      {plans.map((x) => {
        const there = data.event?.raceId === x.raceId;
        return (
          <View key={x.key} style={{ gap: 8 }}>
            <T style={{ fontWeight: '700' }}>{x.plan ? `Your ${x.plan.distanceKm} km race plan for ${longDate(x.date)}` : 'A race plan that RunLime can’t read'}</T>
            {there ? <T variant="muted">You already have a plan for this race in Train for an event.</T> : null}
            {x.plan && !there ? <Button label="Move it to Train for an event" testID={`old-plan-move-${x.raceId}`} onPress={() => void move(x)} /> : null}
            <Button label="Remove this plan" testID={`old-plan-remove-${x.raceId}`} variant="secondary" onPress={() => remove(x)} />
          </View>
        );
      })}
      {message ? <Notice tone="danger">{message}</Notice> : null}
    </View>
  );
}
