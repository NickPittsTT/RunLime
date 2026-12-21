import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { coachRules, planCatalogue, type CataloguePlan, type EventDistance } from '@runlime/shared/training';
import { Button, Chip, Screen, T } from '@/components/ui';
import { choosePlan } from '@/lib/planPreset';
import { useTheme } from '@/lib/theme';

/**
 * Plan catalogue (message 2026-12-21-11 §6): ready-made starting points. A race plan opens Train for an event with the
 * distance, ability, days and race date filled in; a goal opens the Coach set-up with the goal and length filled in.
 * Nothing starts until the person checks the answers and confirms.
 */
const catalogue = planCatalogue();
const GROUPS: [EventDistance | 'goals', string][] = [['goals', 'Goals'], ...Object.entries(coachRules.event.distances).map(([k, v]) => [k, v.label] as [EventDistance, string])];

export default function Plans() {
  const router = useRouter();
  const { c } = useTheme();
  const [group, setGroup] = useState<EventDistance | 'goals'>('goals');
  const shown = catalogue.filter((p) => group === 'goals' ? p.kind === 'goal' : p.kind === 'event' && p.distance === group);
  const use = (p: CataloguePlan) => {
    choosePlan(p);
    router.navigate(p.kind === 'event' ? '/event-plan' : '/coach');
  };
  return (
    <Screen testID="plans">
      <T variant="headline">Plans</T>
      <T>{catalogue.length} starting points. Pick one, check the answers, and Coach shapes it around you week by week.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {GROUPS.map(([k, v]) => <Chip key={k} testID={`plans-group-${k}`} label={v} selected={group === k} onPress={() => setGroup(k)} />)}
      </View>
      {shown.map((p) => (
        <View key={p.id} testID={`plan-${p.id}`} style={{ gap: 6, borderBottomWidth: 1, borderColor: c.border, paddingVertical: 10 }}>
          <T variant="title">{p.title}</T>
          <T>{p.description}</T>
          <T variant="caption">{p.days} days a week to start{p.kind === 'event' ? ` · race in ${p.weeks} weeks (you can change the date)` : ''}</T>
          <Button label="Use this plan" variant="secondary" testID={`plan-use-${p.id}`} onPress={() => use(p)} />
        </View>
      ))}
    </Screen>
  );
}
