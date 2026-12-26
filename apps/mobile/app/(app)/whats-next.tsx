import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { coachRules, dateOf, eventDistanceFor, levelToday, levelUpGoal, racesNear, readyDistance, type CoachGoal, type EventDistance } from '@runlime/shared/training';
import { Feature } from '@/components/Feature';
import { FocusProgrammes } from '@/components/Journey';
import { PainPause } from '@/components/PainPause';
import { StartGate } from '@/components/StartGate';
import { Button, LinkRow, Screen, T } from '@/components/ui';
import { useCalendar } from '@/lib/calendar';
import { roughPlace } from '@/lib/coachWeather';
import { endEvent, eventOver, painPaused, todayTT } from '@/lib/coachStore';
import { chooseNext, chooseRace, planRace } from '@/lib/planPreset';
import { useCoach } from '@/lib/useCoach';
import { useSession } from '@/state/session';

/**
 * "What's next?" (21-11 §7): Keep it going · Level up · Train for an event · New goal · Repeat with a twist, and the
 * six-week focus programmes. Each choice opens the set-up with the answers filled in; nothing starts until the person
 * confirms, and the health questions are always asked again. The race list is the public calendar; the rough place used
 * to sort it stays on the phone.
 */
const w = coachRules.wording;
const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (_, k: string) => v[k] ?? '');
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const nice = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;

function Option({ title, detail, button, onPress, testID }: { title: string; detail: string; button: string; onPress: () => void; testID: string }) {
  return (
    <View style={{ gap: 6 }}>
      <T variant="title">{title}</T>
      <T>{detail}</T>
      <Button testID={testID} variant="secondary" label={button} onPress={onPress} />
    </View>
  );
}

function Races({ distance }: { distance: EventDistance }) {
  const router = useRouter();
  const { events } = useCalendar();
  const home = useSession().profile?.home_region_id ?? null;
  const [place, setPlace] = useState<{ lat: number; lng: number }>();
  useEffect(() => {
    let active = true;
    void roughPlace(home).then((p) => { if (active) setPlace(p); });
    return () => { active = false; };
  }, [home]);
  const list = events && place ? racesNear(events, distance, eventDistanceFor, place, dateOf(todayTT())) : [];
  if (!list.length) return <T variant="muted">No {coachRules.event.distances[distance].label} races are on the calendar right now.</T>;
  return (
    <>
      {list.map((x) => <Button key={x.id} testID={`next-race-${x.id}`} variant="secondary" label={`${x.name} · ${nice(x.date)}`} onPress={() => { chooseRace({ ...planRace(events!.find((r) => r.id === x.id)!), distance }); router.push('/event-plan'); }} />)}
    </>
  );
}

export default function WhatsNext() {
  const router = useRouter();
  const coach = useCoach();
  const { data, update, outings } = coach;
  if (!data || coach.failed) return <Screen testID="whats-next"><StartGate coach={coach} /></Screen>;
  const goal = data.setup?.goal;
  const st = data.state;
  const level = st && goal !== 'train_for_event' ? levelToday(st) : undefined;
  const fresh = st?.status === 'restart' || painPaused(data);
  const go = (next: CoachGoal | undefined, carry: boolean) => {
    if (eventOver(data)) update(endEvent(data));
    if (next === 'train_for_event') return router.push('/event-plan');
    chooseNext({ goal: next, carry: carry && !fresh && !!st, ...(level && carry && !fresh ? { level } : {}) });
    router.navigate('/coach');
  };
  const up = goal ? levelUpGoal(goal, st?.stage ?? 0) : undefined;
  const ready = readyDistance(outings, dateOf(todayTT()));
  const label = ready ? coachRules.event.distances[ready].label : '';
  return (
    <Screen testID="whats-next">
      <Feature id="coach" title="Coach">
        <T variant="caption">{w.everyScreen}</T>
        <T variant="headline">{w.whatsNext}</T>
        {painPaused(data) ? <PainPause data={data} update={update} /> : null}
        <Option testID="next-keep" title={w.keepGoing} detail={w.keepGoingDetail} button={w.keepGoing} onPress={() => go('maintenance', true)} />
        {up && up !== 'train_for_event' ? <Option testID="next-level" title={w.levelUp} detail={fill(w.levelUpDetail, { name: coachRules.goals[up].name })} button={w.levelUp} onPress={() => go(up, true)} /> : null}
        <View style={{ gap: 6 }}>
          <T variant="title">{w.forEvent}</T>
          <T testID="next-ready">{ready ? fill(w.forEventReady, { a: 'a', distance: label }) : w.forEventNone}</T>
          {ready ? <Races distance={ready} /> : null}
          <Button testID="next-event" variant="secondary" label="Choose a race or a date" onPress={() => go('train_for_event', false)} />
        </View>
        <Option testID="next-new" title={w.newGoal} detail={w.newGoalDetail} button={w.newGoal} onPress={() => go(undefined, false)} />
        {goal && goal !== 'train_for_event' ? <Option testID="next-twist" title={w.twist} detail={`${coachRules.goals[goal].name}. ${w.twistDetail}`} button={w.twist} onPress={() => go(goal, true)} /> : null}
        <FocusProgrammes data={data} update={update} goal={goal} onStarted={() => router.navigate('/coach')} />
        <LinkRow label="Plans (ready-made starting points)" onPress={() => router.push('/plans')} />
      </Feature>
    </Screen>
  );
}
