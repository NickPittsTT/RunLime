import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { plansFor, writePlan } from '@/lib/planStore';
import { z } from 'zod';
import { generatePlan, adaptPlan, dateOf, day, racePacePlan, type RaceEffort } from '@runlime/shared/training';
import { formatDuration, parseClock } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { Button, LinkRow, Notice, Row, Screen, Segmented, T, TextField } from '@/components/ui';
import { useRace, type RaceDetail } from '@/lib/raceDetail';
import { chooseWorkout, plannedWorkout } from '@/lib/guided';
import { useHistory } from '@/lib/trainingHistory';
import { useSession } from '@/state/session';

const saved = z.object({ today: z.iso.date(), level: z.enum(['beginner','intermediate']), runsPerWeek: z.int().min(2).max(5),
  distanceKm: z.union([z.literal(5),z.literal(10),z.literal(21.1)]), recent: z.object({ weeklyMinutes: z.number().nonnegative() }).optional() });
function Plan({ race, owner }: { race: RaceDetail; owner: string }) {
  const router = useRouter();
  const { history, offline } = useHistory();
  const [level, setLevel] = useState<'beginner'|'intermediate'>('beginner');
  const [frequency, setFrequency] = useState('3');
  const [minutes, setMinutes] = useState('');
  const [input, setInput] = useState<z.infer<typeof saved>>();
  const [message, setMessage] = useState('');
  const [week, setWeek] = useState<number>();
  const today = dateOf(day.parse(new Date().toISOString()));
  const raceDate = dateOf(day.parse(race.starts_at));
  const key = 'plan.' + owner + '.' + race.id + '.' + raceDate;
  useEffect(() => {
    let current = true;
    void plansFor(owner).then(plans => {
      const raw = plans[key];
      if (current && raw) setInput(saved.parse(JSON.parse(raw)));
    }).catch(() => setMessage('Could not load the saved plan.'));
    return () => { current = false; };
  }, [key,owner]);
  const distances = [5,10,21.1].filter(km => race.distances.some(d => Math.abs(d.distance_km - km) < 0.01));
  if (!distances.length || day.parse(raceDate) - day.parse(today) > 730 || raceDate < today) return <T>Plans are available for upcoming 5, 10 and 21.1 km races within two years.</T>;
  const create = async (distanceKm: number) => {
    const parsed = saved.safeParse({ today, level, distanceKm, runsPerWeek: Number(frequency),
      recent: minutes.trim() ? { weeklyMinutes: Number(minutes) } : undefined });
    if (!parsed.success) return setMessage('Check your weekly minutes.');
    setWeek(undefined);
    setInput(parsed.data);
    try { await writePlan(owner,key,JSON.stringify(parsed.data)); setMessage('Plan saved on this phone until sign-out.'); }
    catch { setMessage('Plan could not be saved.'); }
  };
  const original = input && distances.includes(input.distanceKm) ? generatePlan({ ...input, raceDate }) : null;
  const plan = original && history ? adaptPlan(original, history.filter(r => r.type === 'run' && r.speedStatus !== 'rejected').map(r => r.date), today) : null;
  const active = week ?? Math.max(0, plan?.weeks.findIndex(w => w.some(s => s.date === today)) ?? 0);
  return <>
    {offline && <Notice>Offline. Missing history may reduce your targets.</Notice>}
    <T variant="title">Prepare for {raceDate}</T>
    <Segmented label="Level" value={level} onChange={setLevel} options={[{ value:'beginner', label:'Beginner' }, { value:'intermediate', label:'Intermediate' }]} />
    <Segmented label="Runs per week" value={frequency} onChange={setFrequency} options={['2','3','4','5'].map(value => ({ value, label:value }))} />
    <TextField label="Recent weekly running minutes (optional)" keyboardType="numeric" value={minutes} onChangeText={setMinutes} />
    {distances.map(km => <Button key={km} label={(input ? 'Replace with ' : 'Create ') + km + ' km plan'} onPress={() => void create(km)} />)}
    {message && <T>{message}</T>}
    {plan && <>
      <T variant="title">{input?.distanceKm} km · Week {active + 1} of {plan.weeks.length}</T>
      {plan.raceReady && <Notice>Short race-ready plan. Fewer than three weeks to race day.</Notice>}
      {plan.needsBaseline && <Notice>Enter a positive weekly baseline to schedule training.</Notice>}
      <T variant="caption">Any saved run on a planned date counts as completed, even a short run. Missed dates reduce later targets. Off-plan minutes are excluded.</T>
      <T variant="caption">Tempo includes a walk at each end. Timed intervals alternate three runs and two recoveries between walks. Easy and long runs use one timer.</T>
      {plan.weeks[active]?.map(s => {
        const text = s.date + ' · ' + s.type + (s.type !== 'race' && s.durationS ? ' · ' + formatDuration(s.durationS) : '');
        if (s.type === 'race' || s.type === 'rest' || s.date !== today) return <T key={s.date}>{text}</T>;
        const kind = s.type;
        return <LinkRow key={s.date} label={'Start ' + text} onPress={() => {
          chooseWorkout({ title: text, workout: plannedWorkout(kind,s.durationS) });
          router.push('/run');
        }} />;
      })}
      {active > 0 && <LinkRow label="Earlier week" onPress={() => setWeek(active - 1)} />}
      {active + 1 < plan.weeks.length && <LinkRow label="Later week" onPress={() => setWeek(active + 1)} />}
      <LinkRow label="Remove saved plan" onPress={() => void writePlan(owner,key).then(() => { setInput(undefined); setMessage('Removed.'); }).catch(() => setMessage('Could not remove plan.'))} />
    </>}
  </>;
}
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
    <T>Use a fixed finish target before heat, or leave blank for an estimate from your best comparable tracked race. Hills redistribute time only.</T>
    <TextField label="Target (mm:ss or h:mm:ss)" value={time} onChangeText={setTime} />
    <TextField label="Extra time from the heat guide (%)" value={heat} onChangeText={setHeat} keyboardType="decimal-pad" />
    <Button label="Calculate splits" onPress={calculate} />
    {error && <T>{error}</T>}
    {plan && <>
      <T>{plan.source === 'target' ? 'Target' : 'Estimate'} · {formatDuration(plan.totalS)} over {(plan.totalM/1000).toFixed(2)} km</T>
      <T>{plan.evenSplits ? 'No complete elevation profile. Using even pace.' : 'Using heights supplied with the calendar route.'}</T>
      {plan.splits.map((s,i) => <Row key={i} label={(i + s.distanceM/1000).toFixed(2) + ' km'} value={formatDuration(s.seconds) + ' · total ' + formatDuration(s.atS)} />)}
    </>}
  </>;
}
export default function Preparation() {
  const { id } = useLocalSearchParams<{ id:string }>();
  const { race,state } = useRace(id);
  const { profile } = useSession();
  if (!race || !profile || race.status !== 'published') return <Screen><T>{state === 'loading' ? 'Loading…' : 'Race unavailable.'}</T></Screen>;
  return <Screen><T variant="headline">{race.name}</T>
    <Feature id="plans" title="Training plan"><Plan key={race.id+race.starts_at} race={race} owner={profile.id} /></Feature>
    <Feature id="race_pace" title="Race pace"><Pace race={race} /></Feature>
  </Screen>;
}
