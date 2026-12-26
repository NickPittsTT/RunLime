import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { dateOf, day, racePacePlan, type RaceEffort } from '@runlime/shared/training';
import { formatDuration, parseClock } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { Button, Row, Screen, T, TextField } from '@/components/ui';
import { useRace, type RaceDetail } from '@/lib/raceDetail';
import { useHistory } from '@/lib/trainingHistory';

function Pace({ race }: { race: RaceDetail }) {
  const [time,setTime] = useState('');
  const [heat,setHeat] = useState('');
  const [plan,setPlan] = useState<ReturnType<typeof racePacePlan>>();
  const [error,setError] = useState('');
  const { history } = useHistory();
  if (!race.route?.length) return <T>No course points available for splits.</T>;
  const calculate = () => {
    const points = race.route!.map(([lng,lat],i) => ({ lat,lng,elevation:race.elevations?.[i] }));
    const today = new Date().toISOString();
    setError(''); setPlan(undefined);
    try {
      if (time.trim()) return setPlan(racePacePlan({ points, heat:Number(heat), targetS:parseClock(time) ?? 0 }));
      let best: ReturnType<typeof racePacePlan> | undefined;
      for (const run of history ?? []) {
        if (!run.trackedRace || !run.elapsedS) continue;
        try {
          const result = racePacePlan({ points, heat:Number(heat), best:{ run:run as RaceEffort, today } });
          if (!best || result.totalS < best.totalS) best = result;
        } catch { continue; }
      }
      if (best) setPlan(best);
      else setError('No comparable tracked race available. Enter a target and check the heat percentage.');
    } catch { setError('Check your finish time and heat percentage.'); }
  };
  return <>
    <T variant="title">Race pace</T>
    <T>Use a fixed finish target before heat, or leave blank for an estimate from your best comparable tracked race. Elevation redistributes the same pre-heat time across splits. This does not predict how hills affect your finish.</T>
    <TextField label="Target (mm:ss or h:mm:ss)" value={time} onChangeText={v => { setTime(v); setPlan(undefined); }} />
    <TextField label="Extra time from the heat guide (%)" value={heat} onChangeText={v => { setHeat(v); setPlan(undefined); }} keyboardType="decimal-pad" />
    <Button label="Calculate splits" onPress={calculate} />
    {error && <T>{error}</T>}
    {plan && <>
      <T>{plan.reference ? 'Estimate from '+(plan.reference.distanceM/1000).toFixed(2)+' km in '+formatDuration(plan.reference.movingS)+' on '+dateOf(day.parse(plan.reference.date)) : 'Your finish target'}</T>
      <T>Before heat · {formatDuration(Math.round(plan.baseS))} · Heat +{plan.heatPct}%</T>
      <T>Planned finish · {formatDuration(Math.round(plan.totalS))} over {(plan.totalM/1000).toFixed(2)} km</T>
      <T>{plan.evenSplits ? 'No complete elevation profile. Using even pace.' : 'Using heights supplied with the calendar route.'}</T>
      {plan.displaySplits.map((s,i) => <Row key={i} label={(i + s.distanceM/1000).toFixed(2) + ' km'} value={formatDuration(s.seconds) + ' · total ' + formatDuration(s.atS)} />)}
    </>}
  </>;
}
/** Race pace and splits for a calendar race. The training plan is made in Train for an event (B12-2). */
export default function RacePace() {
  const { id } = useLocalSearchParams<{ id:string }>();
  const { race,state } = useRace(id);
  if (!race || race.status === 'cancelled') return <Screen><T>{state === 'loading' ? 'Loading…' : 'Race unavailable.'}</T></Screen>;
  return <Screen><T variant="headline">{race.name}</T>
    <Feature id="race_pace" title="Race pace"><Pace key={race.id+race.starts_at} race={race} /></Feature>
  </Screen>;
}
