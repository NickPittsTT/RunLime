import { useState } from 'react';
import { useRouter } from 'expo-router';
import { first5K } from '@runlime/shared/training';
import { formatDuration } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { FoldHeader } from '@/components/FoldHeader';
import { StartGate } from '@/components/StartGate';
import { Button, LinkRow, Screen, T } from '@/components/ui';
import { chooseWorkout, examples, programme, type Guided } from '@/lib/guided';
import { startState } from '@/lib/workoutStart';
import { useCoach } from '@/lib/useCoach';

export default function Training() {
  const router = useRouter();
  // Q24 (owner, 24 Dec): the two long parts fold; both closed at first, one open at a time. A pain pause is never folded.
  const [open, setOpen] = useState<'workouts' | 'first5k'>();
  const fold = (k: 'workouts' | 'first5k') => ({ testID: `training-open-${k}`, expanded: open === k, onPress: () => setOpen(open === k ? undefined : k) });
  const [week, setWeek] = useState(0);
  const [shorter,setShorter] = useState(false);
  const steps = first5K[week]![0]!.steps;
  // FA-01: pain on any plan holds First 5K and guided workouts too, until Resume.
  // IR12-02: and until it is known whether there is a pause.
  const coach = useCoach();
  const ready = startState(coach) === 'ready';
  const begin = (g?: Guided) => { if (g && ready) { chooseWorkout({ ...g, askFeel: true }); router.push('/run'); } };
  return <Screen>
    <T variant="headline">Your training</T>
    <T>Open a race on the calendar for a dated plan and race pace splits.</T>
    <LinkRow label="Daily steps and goal" onPress={() => router.push('/steps')} />
    <Feature id="stats" title="Advanced stats"><LinkRow label="Advanced stats" onPress={() => router.push('/advanced')} /></Feature>
    <Feature id="health" title="Watch workouts"><LinkRow label="Import watch workouts" onPress={() => router.push('/health')} /></Feature>
    <Feature id="smart_alerts" title="New-race alerts"><LinkRow label="New-race alerts" onPress={() => router.push('/smart-alerts')} /></Feature>
    <StartGate coach={coach} />
    <FoldHeader title="Guided workouts" detail={`${examples.length} workouts`} {...fold('workouts')} />
    {open === 'workouts' ? <Feature id="workouts" title="Guided workouts">
      <T variant="muted">Switch on voice updates at Start for spoken steps. Each workout includes a five-minute walk at each end.</T>
      {!ready ? null : examples.map(g => <LinkRow key={g.title} label={g.title} onPress={() => begin(g)} />)}
    </Feature> : null}
    <FoldHeader title="First 5K" detail={`${first5K.length} weeks`} {...fold('first5k')} />
    {open === 'first5k' ? <Feature id="first5k" title="First 5K">
      <T>Nine weeks of timed walks and runs towards 5 km. Finish when the time is up, whatever the distance. Walk instead, stop early or repeat any outing or week. Leave a day between outings. Skip missed outings without doubling up.</T>
      <T variant="title">Week {week + 1} of {first5K.length}</T>
      <T>{steps.filter(s => s.type === 'run').length - Number(shorter)} runs of {formatDuration('durationS' in steps[1]! ? steps[1].durationS : 0)} with {formatDuration('durationS' in steps[2]! ? steps[2].durationS : 0)} walks between.</T>
      <LinkRow label={shorter ? 'Restore the last run' : 'Shorten by one run and its walk'} onPress={() => setShorter(!shorter)} />
      {!ready ? null : first5K[week]!.map((_, i) => <Button key={i} variant="secondary" label={'Choose outing ' + (i + 1)} onPress={() => begin(programme(week, i,shorter))} />)}
      {week > 0 && <LinkRow label="Repeat previous week" onPress={() => setWeek(week - 1)} />}
      {week + 1 < first5K.length && <LinkRow label="Next week" onPress={() => setWeek(week + 1)} />}
    </Feature> : null}
  </Screen>;
}
