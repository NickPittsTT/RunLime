import { Ionicons } from '@expo/vector-icons';
import { formatEventTime } from '@runlime/shared/events';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { T } from '@/components/ui';
import { loadRaceEmergency } from '@/lib/emergency';
import { finisherShared, loadRaceDay, raceDaySteps, type RaceDay, type StepState } from '@/lib/raceDay';
import { useTheme } from '@/lib/theme';

/** Slice 6.12: on race day, Home shows one card with the three steps, ticked off as they happen. */
export function RaceDayCard() {
  const router = useRouter();
  const { c, spacing, radius, minTouchTarget } = useTheme();
  const [day, setDay] = useState<{ d: RaceDay; shared: boolean } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadRaceDay().then(async (d) => {
        if (d) void loadRaceEmergency(d.event_id); // a copy for the race itself, where signal may be poor
        const shared = d ? await finisherShared(d.event_id) : false;
        if (active) setDay(d ? { d, shared } : null);
      });
      return () => {
        active = false;
      };
    }, []),
  );
  if (!day) return null;
  const { d, shared } = day;
  const steps = raceDaySteps(d, shared);

  const step = (key: string, state: StepState, label: string, hint: string, onPress: (() => void) | null) => (
    <Pressable
      key={key}
      testID={`race-day-${key}`}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${state === 'done' ? 'done' : state === 'next' ? 'next step' : 'later'}`}
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      onPress={onPress ?? undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: minTouchTarget }}
    >
      <Ionicons name={state === 'done' ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={state === 'done' ? c.leaf : state === 'next' ? c.ink : c.inkMuted} />
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: state === 'next' ? '700' : '400', color: state === 'later' ? c.inkMuted : c.ink }}>{label}</T>
        {state === 'next' ? <T variant="caption">{hint}</T> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={c.inkMuted} /> : null}
    </Pressable>
  );

  return (
    <View testID="race-day-card" style={{ borderWidth: 2, borderColor: c.leaf, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs, backgroundColor: c.surface }}>
      <T variant="caption">RACE DAY</T>
      <T variant="title">{d.name}</T>
      <T variant="muted">{`Starts ${formatEventTime(d.starts_at, d.timezone)} · check-in opens ${formatEventTime(d.opens_at, d.timezone)}`}</T>
      {step('checkin', steps.checkIn, 'Check in', 'At the start area, using GPS', steps.checkIn === 'done' ? null : () => router.push({ pathname: '/race/[id]', params: { id: d.event_id } }))}
      {step('run', steps.run, 'Start run', 'Your run is linked to this race', steps.run === 'done' || steps.checkIn !== 'done' ? null : () => router.push('/run'))}
      {step(
        'share',
        steps.share,
        'Share finisher card',
        d.run_id && !d.run_counts ? 'Your run is waiting for a speed check' : 'From your run page',
        d.run_id && d.run_counts ? () => router.push({ pathname: '/runs/[id]', params: { id: d.run_id as string } }) : null,
      )}
    </View>
  );
}
