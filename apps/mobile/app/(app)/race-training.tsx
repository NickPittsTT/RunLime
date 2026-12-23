import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { loadCoach, painPaused, saveCoach, type CoachData } from '@/lib/coachStore';
import { loadPlan, linkRun, savedPlan, writePlan, type SavedPlan } from '@/lib/planStore';
import { randomUUID } from 'expo-crypto';
import { View } from 'react-native';
import { generatePlan, adaptPlan, dateOf, day, racePacePlan, type RaceEffort } from '@runlime/shared/training';
import { formatDuration, parseClock } from '@runlime/shared/runs';
import { Feature } from '@/components/Feature';
import { PainPause } from '@/components/PainPause';
import { Button, LinkRow, Notice, Row, Screen, Segmented, T, TextField } from '@/components/ui';
import { useRace, type RaceDetail } from '@/lib/raceDetail';
import { chooseWorkout, plannedWorkout } from '@/lib/guided';
import { useHistory } from '@/lib/trainingHistory';
import { useSession } from '@/state/session';

function Plan({ race, owner }: { race: RaceDetail; owner: string }) {
  const router = useRouter();
  const { history, recordings, incomplete } = useHistory();
  const [level, setLevel] = useState<'beginner'|'intermediate'>('beginner');
  const [frequency, setFrequency] = useState('3');
  const [minutes, setMinutes] = useState('');
  const [input, setInput] = useState<SavedPlan>();
  const [message, setMessage] = useState('');
  const [picker,setPicker] = useState<string>();
  const [week, setWeek] = useState<number>();
  const today = dateOf(day.parse(new Date().toISOString()));
  // FA-01: a pain answer anywhere pauses this plan too, until Resume.
  const [coach, setCoach] = useState<CoachData>();
  const paused = !!coach && painPaused(coach);
  const raceDate = dateOf(day.parse(race.starts_at));
  const key = 'plan.' + owner + '.' + race.id + '.' + raceDate;
  useFocusEffect(useCallback(() => {
    let current = true;
    void loadCoach(owner).then(d => { if (current) setCoach(d); }).catch(() => undefined);
    void loadPlan(owner,key).then(plan => {
      if (current) setInput(plan);
    }).catch(() => { if (current) setMessage('Could not load the saved plan.'); });
    return () => { current = false; };
  },[key,owner]));
  const assign = async (date:string,id?:string) => {
    if (!input) return;
    try {
      const updated = await linkRun({owner,key,revision:input.revision,date},id);
      if (!updated) return setMessage('Plan changed. Reopen it and try again.');
      setInput(updated); setPicker(undefined); setMessage(id ? 'Run linked.' : 'Link removed. The run still counts towards weekly time.');
    } catch { setMessage('Could not update this link.'); }
  };
  const distances = [5,10,21.1].filter(km => race.distances.some(d => Math.abs(d.distance_km - km) < 0.01));
  if (!distances.length || day.parse(raceDate) - day.parse(today) > 730 || raceDate < today) return <T>Plans are available for upcoming 5, 10 and 21.1 km races within two years.</T>;
  const create = async (distanceKm: number) => {
    const parsed = savedPlan.safeParse({ revision:randomUUID(), today, level, distanceKm, runsPerWeek: Number(frequency),
      recent: minutes.trim() ? { weeklyMinutes: Number(minutes) } : undefined });
    if (!parsed.success) return setMessage('Check your weekly minutes.');
    setWeek(undefined);
    setPicker(undefined);
    try { await writePlan(owner,key,parsed.data); setInput(parsed.data); setMessage('Plan saved on this phone until sign-out.'); }
    catch { setMessage('Plan could not be saved.'); }
  };
  const original = input && distances.includes(input.distanceKm) ? generatePlan({ ...input, raceDate }) : null;
  const plan = original && history && input ? adaptPlan(original,recordings,today,input.links,incomplete) : null;
  const available = plan?.recordings.filter(r => !Object.values(input?.links ?? {}).includes(r.id)).reverse() ?? [];
  const active = week ?? Math.max(0, plan?.weeks.findIndex(w => w.some(s => s.date === today)) ?? 0);
  return <>
    {incomplete && <Notice>History may be incomplete. Unconfirmed past sessions show as unknown.</Notice>}
    <T variant="title">Prepare for {raceDate}</T>
    <Segmented label="Level" value={level} onChange={setLevel} options={[{ value:'beginner', label:'Beginner' }, { value:'intermediate', label:'Intermediate' }]} />
    <Segmented label="Runs per week" value={frequency} onChange={setFrequency} options={['2','3','4','5'].map(value => ({ value, label:value }))} />
    <TextField label="Recent weekly running minutes (optional)" keyboardType="numeric" value={minutes} onChangeText={setMinutes} />
    {distances.map(km => <Button key={km} label={(input ? 'Replace with ' : 'Create ') + km + ' km plan'} onPress={() => void create(km)} />)}
    {message && <T>{message}</T>}
    {paused && <PainPause data={coach} update={d => { setCoach(d); void saveCoach(owner,d); }} />}
    {plan && <>
      <T variant="title">{input?.distanceKm} km · Week {active + 1} of {plan.weeks.length}</T>
      {plan.raceReady && <Notice>Short race-ready plan. Fewer than three weeks to race day.</Notice>}
      {plan.needsBaseline && <Notice>Enter a positive weekly baseline to schedule training.</Notice>}
      <T variant="caption">Saved runs started here link automatically. For a moved outing, link its saved run to the original slot. All recorded running time uses the budget for the week you ran, including unlinked runs. Walks and daily steps are separate. Never double up after a missed outing.</T>
      <T variant="caption">Tempo includes a walk at each end. Timed intervals alternate three runs and two recoveries between walks. Easy and long runs use one timer.</T>
      {plan.loads[active] && <T>Recorded moving time · {formatDuration(plan.loads[active].actualS)} · unlinked {formatDuration(plan.loads[active].offPlanS)}{plan.loads[active].unknown ? ' · incomplete' : ''}</T>}
      {plan.weeks[active]?.map(s => {
        const outcome=plan.outcomes[s.date];
        if (!outcome || !input || s.type==='race') return <T key={s.date}>{s.date} · {s.type}</T>;
        const text=s.date+' · '+s.type+' · '+formatDuration(outcome.targetS);
        const kind=s.type;
        return <View key={s.date}>
          <T>{text} · {outcome.status}</T>
          {outcome.actualS!==null && <T>Recorded {formatDuration(outcome.actualS)} on {outcome.recordedDate}</T>}
          {!paused && s.date===today && outcome.status==='upcoming' && kind!=='rest' &&
            <LinkRow label={'Start '+text} onPress={() => {
              chooseWorkout({ title:text, workout:plannedWorkout(kind,s.durationS),
                plan:{owner,key,revision:input.revision,date:s.date} });
              router.push('/run');
            }} />}
          {input.links[s.date] ? <LinkRow label={'Unlink run for '+s.date} onPress={()=>void assign(s.date)} /> :
            available.length>0 && <LinkRow label={picker===s.date ? 'Close run list' : 'Link saved run to '+s.date}
              onPress={()=>setPicker(picker===s.date ? undefined : s.date)} />}
          {picker===s.date && available.map(r=><LinkRow key={r.id}
            label={r.date+' · '+new Date(r.startedAt).toLocaleTimeString('en-TT',{timeZone:'America/Port_of_Spain'})+' TT · '+(r.seconds===null ? 'Unknown duration' : formatDuration(r.seconds))}
            onPress={()=>void assign(s.date,r.id)} />)}
        </View>;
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
export default function Preparation() {
  const { id } = useLocalSearchParams<{ id:string }>();
  const { race,state } = useRace(id);
  const { profile } = useSession();
  if (!race || !profile || race.status !== 'published') return <Screen><T>{state === 'loading' ? 'Loading…' : 'Race unavailable.'}</T></Screen>;
  return <Screen><T variant="headline">{race.name}</T>
    <Feature id="plans" title="Training plan"><Plan key={profile.id+race.id+race.starts_at} race={race} owner={profile.id} /></Feature>
    <Feature id="race_pace" title="Race pace"><Pace key={profile.id+race.id+race.starts_at} race={race} /></Feature>
  </Screen>;
}
