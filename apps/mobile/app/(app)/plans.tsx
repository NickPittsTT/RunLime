import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { coachRules, planCatalogue, type CataloguePlan, type EventDistance } from '@runlime/shared/training';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { FoldHeader } from '@/components/FoldHeader';
import { StartGate } from '@/components/StartGate';
import { Button, Screen, T } from '@/components/ui';
import { acceptCaveat, caveatAccepted } from '@/lib/coachStore';
import { choosePlan } from '@/lib/planPreset';
import { useTheme } from '@/lib/theme';
import { useCoach } from '@/lib/useCoach';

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
  const coach = useCoach();
  const { data, update } = coach;
  // Q22 (owner, 24 Dec): the groups fold like the workout library; all closed at first, one open at a time.
  const [group, setGroup] = useState<EventDistance | 'goals'>();
  const inGroup = (g: EventDistance | 'goals') => catalogue.filter((p) => g === 'goals' ? p.kind === 'goal' : p.kind === 'event' && p.distance === g);
  const use = (p: CataloguePlan) => {
    choosePlan(p);
    router.navigate(p.kind === 'event' ? '/event-plan' : '/coach');
  };
  if (!data || coach.failed) return <Screen testID="plans"><StartGate coach={coach} /></Screen>;
  if (!caveatAccepted(data)) return <Screen key="first" testID="plans-first"><CoachFirstOpen onAccept={() => update(acceptCaveat(data))} /></Screen>;
  return (
    <Screen key="list" testID="plans">
      <T variant="headline">Plans</T>
      <T>{catalogue.length} starting points. Pick one, check the answers, and Coach shapes it around you week by week.</T>
      {GROUPS.map(([k, v]) => {
        const list = inGroup(k);
        if (!list.length) return null;
        return (
          <View key={k} style={{ borderTopWidth: 1, borderColor: c.border }}>
            <FoldHeader
              testID={`plans-group-${k}`}
              title={v}
              detail={`${list.length} ${list.length === 1 ? 'plan' : 'plans'}`}
              expanded={group === k}
              onPress={() => setGroup(group === k ? undefined : k)}
            />
            {(group === k ? list : []).map((p) => (
              <View key={p.id} testID={`plan-${p.id}`} style={{ gap: 6, borderTopWidth: 1, borderColor: c.border, paddingVertical: 10 }}>
                <T variant="title">{p.title}</T>
                <T>{p.description}</T>
                <T variant="caption">{p.days} days a week to start{p.kind === 'event' ? ` · race in ${p.weeks} weeks (you can change the date)` : ''}</T>
                <Button label="Use this plan" variant="secondary" testID={`plan-use-${p.id}`} onPress={() => use(p)} />
              </View>
            ))}
          </View>
        );
      })}
    </Screen>
  );
}
