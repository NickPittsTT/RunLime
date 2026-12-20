// Deliberately outside the router. Synthetic trainer review only until approval.
import { useEffect, useRef, useState } from 'react';
import { AppState, View } from 'react-native';
import { coachMonday, coachProfile, coachWeek, reviewLimits, dateOf, day, type CoachEdit, type CoachProfile, type CoachSource } from '@runlime/shared/training';
import { useSession } from '@/state/session';
import { onRaceChange, raceTakesPriority } from '@/lib/planStore';
import { coachSource, type ReviewCoverage } from '@/lib/coachSource';
import { Button, Screen, T, TextField } from './ui';

const names = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
type Preview = {
  revision:number; profile:CoachProfile; now:string; useHistory:boolean; source?:CoachSource; edits:CoachEdit[];
};

export function CoachReview({coverage}:{coverage?:ReviewCoverage}) {
  const {session,profile} = useSession();
  return profile && profile.id===session?.user.id ? <Planner key={profile.id} owner={profile.id} coverage={coverage}/> : null;
}

function Planner({owner,coverage}:{owner:string;coverage?:ReviewCoverage}) {
  const [goal,setGoal] = useState<CoachProfile['goal']>('consistency');
  const [activity,setActivity] = useState<CoachProfile['activity']>('walk');
  const [baseline,setBaseline] = useState('');
  const [available,setAvailable] = useState('');
  const [days,setDays] = useState<number[]>([]);
  const [restWeek,setRestWeek] = useState<number>();
  const rested = restWeek===coachMonday(new Date().toISOString());
  const [difficulty,setDifficulty] = useState<CoachProfile['difficulty']>();
  const [preview,setPreview] = useState<Preview>();
  const [paused,setPaused] = useState(false);
  const [message,setMessage] = useState('');
  const [busy,setBusy] = useState(false);
  const provider = useRef(coverage);
  const request = useRef<AbortController | null>(null);
  function clear() {
    request.current?.abort();
    request.current=null;
    setPreview(undefined);
    setBusy(false);
    setMessage('');
  }
  useEffect(()=>{
    const sub = AppState.addEventListener('change',state=>{
      if (state!=='active') { clear(); setPaused(true); }
    });
    return ()=>{ request.current?.abort(); sub.remove(); };
  },[]);
  useEffect(()=>{
    function invalidate() {
      if (!request.current) return;
      clear();
      setMessage('Plans or outings changed. Review your week again.');
    }
    if (provider.current!==coverage) {
      provider.current=coverage;
      invalidate();
    }
    const stopLocal = onRaceChange(user=>{ if (user===owner) invalidate(); });
    const stopRemote = coverage?.subscribe(invalidate);
    return ()=>{ stopLocal(); stopRemote?.(); };
  },[owner,coverage]);
  const snapshot = preview?.now;
  useEffect(()=>{
    if (!snapshot) return;
    const next = (day.parse(snapshot)+1)*86400000+14400000;
    const timer = setTimeout(()=>{ clear(); setMessage('A new TT day has started. Review your week again.'); },Math.max(0,next-Date.now()));
    return ()=>clearTimeout(timer);
  },[snapshot]);
  async function build(useHistory:boolean) {
    clear();
    const now = new Date().toISOString();
    const p = coachProfile.safeParse({goal,activity,days,difficulty,previousSundayRested:restWeek===coachMonday(now),
      baselineMinutes:/^\d+$/.test(baseline) ? Number(baseline) : NaN,
      availableMinutes:/^\d+$/.test(available) ? Number(available) : NaN});
    if (!p.success) return setMessage('Select days and enter whole minutes within the review example limits.');
    const controller = new AbortController();
    request.current=controller;
    setBusy(true);
    try {
      const initial = coverage?.snapshot();
      if (!initial || initial.owner!==owner || initial.race==='unknown')
        return setMessage('Race plan status unavailable. No schedule created.');
      const race = initial.race==='active' || await raceTakesPriority(owner,dateOf(day.parse(now)));
      if (controller.signal.aborted) return;
      if (race) return setMessage('Your race plan takes priority. No second schedule was created.');
      const source = useHistory ? await coachSource(owner,now,controller.signal,coverage) : undefined;
      if (controller.signal.aborted) return;
      const latest=coverage?.snapshot();
      if (latest?.owner!==owner || latest.revision!==initial.revision || latest.race!=='clear' ||
          day.parse(now)!==day.parse(new Date().toISOString()))
        return setMessage('Plans or outings changed. Review your week again.');
      if (useHistory && !source?.complete)
        return setMessage('History coverage uncertain. Check your devices or choose manual planning.');
      setPreview({now,revision:initial.revision,profile:p.data,useHistory,edits:[],...(source ? {source} : {})});
    } catch {
      if (!controller.signal.aborted) setMessage('Could not verify this plan. Please try again.');
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const plan = preview && coachWeek({...preview,owner,raceActive:false,paused});
  function edit(change:CoachEdit) {
    if (!preview) return;
    const latest=coverage?.snapshot();
    if (!request.current || latest?.owner!==owner || latest.revision!==preview.revision ||
        latest.race!=='clear' || day.parse(preview.now)!==day.parse(new Date().toISOString())) {
      clear();
      return setMessage('Plans or outings changed. Review your week again.');
    }
    setPreview({...preview,edits:[...preview.edits,change]});
  }
  function reset() {
    clear(); setRestWeek(undefined); setGoal('consistency'); setActivity('walk'); setDays([]);
    setBaseline(''); setAvailable(''); setDifficulty(undefined); setPaused(false);
  }
  return <Screen>
    <T variant="headline">Personal Coach</T>
    <T>Trainer review draft · This week in Trinidad and Tobago · Nothing saved</T>
    {paused ? <>
      <T>Paused. Review your recent activity and available time before resuming.</T>
      <Button label="Resume planning" onPress={()=>{ setPaused(false); setRestWeek(undefined); setBaseline(''); setAvailable(''); }}/>
    </> : <>
      {!preview && !busy && <>
        <T variant="title">What fits your week?</T>
        <Button label="Walk more consistently" variant={goal==='consistency'?'primary':'secondary'} onPress={()=>{setGoal('consistency');setActivity('walk');}}/>
        {(['walk','run'] as const).map(a=><Button key={a} label={'Maintain my '+a+' routine'}
          variant={goal==='maintenance' && activity===a?'primary':'secondary'} onPress={()=>{setGoal('maintenance');setActivity(a);}}/>)}
        <T>Example limits for review only · {reviewLimits.weekly} minutes per week and {reviewLimits.outing} per outing.</T>
        <TextField label={'Usual '+activity+' minutes per week'} value={baseline} onChangeText={setBaseline} keyboardType="number-pad"/>
        <TextField label="Minutes available per outing" value={available} onChangeText={setAvailable} keyboardType="number-pad"/>
        <T>Preferred days</T>
        {names.map((name,i)=><Button key={name} label={name+(days.includes(i)?' selected':'')} variant={days.includes(i)?'primary':'secondary'}
          onPress={()=>{ if (i===0) setRestWeek(undefined); setDays(days.includes(i)?days.filter(d=>d!==i):[...days,i]); }}/>)}
        {days.includes(0) && <>
          <T>Leave Monday free unless last Sunday was a rest day.</T>
          <Button label={rested?'Last Sunday was a rest day · selected':'Last Sunday was a rest day'}
            variant={rested?'primary':'secondary'} onPress={()=>setRestWeek(rested ? undefined : coachMonday(new Date().toISOString()))}/>
        </>}
        <T>How did your last week feel? Optional</T>
        {(['easy','manageable','hard'] as const).map(d=><Button key={d} label={d+(difficulty===d?' selected':'')}
          variant={difficulty===d?'primary':'secondary'} onPress={()=>setDifficulty(difficulty===d?undefined:d)}/>)}
        <Button label="Preview without history" onPress={()=>void build(false)}/>
        <T>Optional · Use synced RunLime walk and run times from last week and this week to adjust this preview only. Check all outings have synced first. No routes, body measurements or watch data. Clear to withdraw.</T>
        <Button label="Use synced outings once" variant="secondary" onPress={()=>void build(true)}/>
      </>}
      {busy && <T>Checking this week…</T>}
      {plan && preview && <>
        <T variant="title">{activity==='walk'?'Walking':'Running'} · {plan.version}</T>
        {plan.reasons.map(reason=><T key={reason}>{reason}</T>)}
        {plan.totals && <T>{plan.totals.activeDays} active goal days · Walk {plan.totals.walk} s · Run {plan.totals.run} s</T>}
        {plan.week.map((slot,i)=><View key={slot.date}>
          <T variant="title">{names[i]} · {slot.date}</T>
          <T>{slot.status}{slot.minutes ? ' · '+slot.minutes+' min' : ''}{slot.actualSeconds ? ' · '+slot.actualSeconds+' s recorded' : ''}</T>
          {slot.minutes>0 && <>
            {slot.minutes>1 && <Button label={'Shorten '+names[i]} variant="secondary" onPress={()=>edit({action:'shorten',from:slot.date})}/>}
            <Button label={'Skip '+names[i]} variant="secondary" onPress={()=>edit({action:'skip',from:slot.date})}/>
            {plan.week.map((target,j)=>{
              if (target.status!=='rest') return null;
              const move:CoachEdit={action:'move',from:slot.date,to:target.date};
              const trial = coachWeek({...preview,owner,raceActive:false,paused,edits:[...preview.edits,move]});
              return trial.week[j]?.minutes ? <Button key={target.date} label={'Move '+names[i]+' to '+names[j]} variant="secondary" onPress={()=>edit(move)}/> : null;
            })}
          </>}
        </View>)}
      </>}
      {(busy || preview) && <Button label="Clear preview and withdraw history access" onPress={clear}/>}
      <Button label="Pause" variant="secondary" onPress={()=>{clear();setPaused(true);}}/>
    </>}
    {!!message && <T>{message}</T>}
    <Button label="Leave and clear Coach" variant="danger" onPress={reset}/>
  </Screen>;
}
