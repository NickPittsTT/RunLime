import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import {
  catalogueEventInput, coachRules, dateOf, day, eventDistanceFor, eventSwapSession, eventWorkout, hms, liveRace, type CataloguePlan, type EventAbility, type EventDistance, type EventSession, type EventWeek, type Feel,
} from '@runlime/shared/training';
import { parseClock } from '@runlime/shared/runs';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { Feature } from '@/components/Feature';
import { DoneAndFeel, PainPause } from '@/components/PainPause';
import { StartGate } from '@/components/StartGate';
import { coachFailure, type CoachFailure } from '@/lib/workoutStart';
import { Button, Chip, LinkRow, Notice, Screen, T, TextField } from '@/components/ui';
import { RainyDays, WeatherSwap } from '@/components/WeatherSwap';
import { useCalendar } from '@/lib/calendar';
import { coachAlert } from '@/lib/coachAlerts';
import {
  acceptCaveat, applyRaceChange, beginEvent, caveatAccepted, coachDays, currentEvent, endEvent, eventStage, loadCoach, recordFeel, saveCoach, todayTT, updateCoach, type CoachData,
} from '@/lib/coachStore';
import { chooseWorkout } from '@/lib/guided';
import { takePlan, takeRace } from '@/lib/planPreset';
import { fetchRace } from '@/lib/raceDetail';
import { useTheme } from '@/lib/theme';
import { useRainForecast } from '@/lib/useRainForecast';
import { useSession } from '@/state/session';

/**
 * Train for an event (owner message 2026-12-21-11 §5, map C-45). The plan stays on this phone (lib/coachStore). The
 * only network use is the public race calendar: to choose a race, and to notice a postponement or cancellation.
 */
const w = coachRules.wording;
const e = coachRules.event;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const label = (iso: string) => { const d = day.parse(iso); return `${DAYS[((d + 3) % 7 + 7) % 7]} ${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`; };
const PHASE: Record<EventWeek['phase'], string> = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper', race: 'Race week', recovery: 'Recovery' };
const DISTANCES = Object.entries(e.distances).map(([k, v]) => [k, v.label]) as [EventDistance, string][];
const ABILITIES = e.abilities.map((a) => [a, e.abilityText[a]]) as [EventAbility, string][];

function Setup({ preset, pick, onDone }: { preset?: Extract<CataloguePlan, { kind: 'event' }>; pick?: { id: string; distance: EventDistance }; onDone: (input: Parameters<typeof beginEvent>[1], race?: { id: string; name: string }) => void }) {
  const { events } = useCalendar();
  const today = dateOf(todayTT());
  // A plan picked on the Plans screen (21-11 §6) fills in the answers; the person can change any of them.
  const [race, setRace] = useState<{ id: string; name: string; date: string; options: EventDistance[] }>();
  const [own, setOwn] = useState(preset ? String(catalogueEventInput(preset, today).raceDate) : '');
  const [distance, setDistance] = useState<EventDistance | undefined>(preset?.distance);
  const [ability, setAbility] = useState<EventAbility | undefined>(preset?.ability);
  const [days, setDays] = useState<number | undefined>(preset?.days);
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const upcoming = useMemo(() => (events ?? []).flatMap((x) => {
    const date = dateOf(day.parse(x.starts_at));
    const options = [...new Set(x.distances.map((d) => eventDistanceFor(d.distance_km)).filter((d): d is EventDistance => !!d))];
    return x.status === 'published' && date > today && options.length ? [{ id: x.id, name: x.name, date, options }] : [];
  }).slice(0, 30), [events, today]);
  // A race picked on "What's next?" (21-11 §7) is selected once the calendar has it.
  const [picked, setPicked] = useState(false);
  const wanted = pick && !picked ? upcoming.find((x) => x.id === pick.id) : undefined;
  if (wanted) { setPicked(true); setRace(wanted); setDistance(pick!.distance); }
  const choices = race ? DISTANCES.filter(([k]) => race.options.includes(k)) : DISTANCES;
  const submit = () => {
    const raceDate = race?.date ?? own.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raceDate) || !Number.isFinite(Date.parse(raceDate))) return setError('Choose a race, or type its date as YYYY-MM-DD.');
    if (raceDate <= today) return setError('Choose a race date after today.');
    if (!distance || !choices.some(([k]) => k === distance)) return setError('Choose the distance.');
    if (!ability) return setError('Choose the sentence that fits you best.');
    if (!days) return setError('Choose how many days a week you can train.');
    const goalTimeS = goal.trim() ? parseClock(goal) : undefined;
    if (goalTimeS === null) return setError('Type the goal time as h:mm:ss or mm:ss, or leave it empty.');
    setError('');
    onDone({ today, raceDate, distance, ability, days, ...(goalTimeS ? { goalTimeS } : {}) }, race && { id: race.id, name: race.name });
  };
  return (
    <View testID="event-setup" style={{ gap: 12 }}>
      <T variant="headline">Train for an event</T>
      {preset ? <Notice tone="info">{`From the plan “${preset.title}”. Check the answers, then make your plan.`}</Notice> : null}
      <T>Pick a race from the calendar, or type a date. Any race date gets a plan; a very close one gets a short build.</T>
      <T variant="title">Race</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {upcoming.map((x) => <Chip key={x.id} testID={`event-race-${x.id}`} label={`${x.name} · ${label(x.date)}`} selected={race?.id === x.id} onPress={() => { setRace(race?.id === x.id ? undefined : x); setOwn(''); }} />)}
      </View>
      {!race ? <TextField label="Or the race date (YYYY-MM-DD)" testID="event-date" value={own} onChangeText={setOwn} autoCapitalize="none" /> : null}
      <T variant="title">Distance</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {choices.map(([k, v]) => <Chip key={k} testID={`event-distance-${k}`} label={v} selected={distance === k} onPress={() => setDistance(k)} />)}
      </View>
      <T variant="title">Which fits you best?</T>
      <View style={{ gap: 8 }}>
        {ABILITIES.map(([k, v]) => <Chip key={k} testID={`event-ability-${k}`} label={v} selected={ability === k} onPress={() => setAbility(k)} />)}
      </View>
      <T variant="title">Days a week to run or walk</T>
      <T variant="caption">At most. In the first weeks there can also be one short strength circuit on another day. There is always a full rest day.</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[3, 4, 5, 6].map((n) => <Chip key={n} testID={`event-days-${n}`} label={String(n)} selected={days === n} onPress={() => setDays(n)} />)}
      </View>
      <TextField label="Goal time (optional)" hint="For example 32:00 or 2:10:00. Leave empty to train to finish." testID="event-goal" value={goal} onChangeText={setGoal} autoCapitalize="none" />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button label="Make my plan" testID="event-create" onPress={submit} />
    </View>
  );
}

function SessionRow({ x, done, today, onStart, onTick, weather }: { x: EventSession; done: boolean; today: string; onStart: () => void; onTick: (f: Feel) => void; weather?: ReactNode }) {
  const { c } = useTheme();
  const startable = x.minutes > 0 && x.date === today && !done;
  return (
    <View testID={`event-session-${x.date}`} style={{ gap: 6, borderBottomWidth: 1, borderColor: c.border, paddingVertical: 8 }}>
      <T variant={x.kind === 'race' ? 'title' : 'body'}>{label(x.date)} · {x.text}{done ? ' · done' : ''}</T>
      {startable ? <Button label={x.kind === 'strength' ? 'Start circuit' : 'Start this session'} testID={`event-start-${x.date}`} onPress={onStart} /> : null}
      {startable ? weather : null}
      {x.minutes > 0 && x.date <= today && !done ? <DoneAndFeel testID={`event-tick-${x.date}`} onDone={onTick} /> : null}
    </View>
  );
}

function PlanView({ data, update }: { data: CoachData; update: (d: CoachData) => void }) {
  const router = useRouter();
  const user = useSession().session?.user.id ?? '';
  const plan = currentEvent(data)!;
  const ev = data.event!;
  const today = dateOf(todayTT());
  const stage = eventStage(data);
  const current = Math.max(0, plan.weeks.findIndex((x) => x.from <= today && today < dateOf(day.parse(x.from) + 7)));
  const [index, setIndex] = useState(current);
  const week = plan.weeks[Math.min(index, plan.weeks.length - 1)]!;
  const strength = week.sessions.find((x) => x.kind === 'strength');
  const start = (x: EventSession) => {
    if (x.kind === 'strength') return router.push({ pathname: '/session-timer', params: { module: x.module, level: String(x.level), coach: x.date, seed: String(todayTT()) } });
    chooseWorkout({ title: `Race plan · ${label(x.date)} · ${x.text}`, workout: eventWorkout(x), coach: { date: x.date }, activity: x.kind === 'recovery' ? 'walk' : 'run' });
    router.push('/run');
  };
  // 21-18 W-2: rain and thunderstorm messages on race-plan days, by the same rules as goal-plan days.
  const hourly = useRainForecast(data);
  const rain = (x: EventSession) => {
    const session = eventSwapSession(x);
    return session ? (
      <WeatherSwap date={x.date} session={session} hourly={hourly} data={data} coachDays={coachDays(data)} level={x.level}
        onPick={(module, level) => router.push({ pathname: '/session-timer', params: { module, level: String(level), coach: x.date, seed: String(todayTT()), indoor: '1' } })} />
    ) : null;
  };
  const raceLabel = `${ev.raceName ? ev.raceName + ' · ' : ''}${e.distances[plan.input.distance].label} · ${label(plan.input.raceDate)}`;
  if (stage === 'next') return (
    <View testID="event-whats-next" style={{ gap: 12 }}>
      <T variant="headline">{w.eventWhatsNext}</T>
      <T>{raceLabel}: your plan and recovery are done. Well done.</T>
      <Button label="See my options" testID="event-options" onPress={() => router.push('/whats-next')} />
      <Button label="Plan another race" variant="secondary" onPress={() => update(endEvent(data))} />
      <Button label="Back to my Coach goal" variant="secondary" onPress={() => { update(endEvent(data)); router.back(); }} />
    </View>
  );
  return (
    <View testID="event-plan" style={{ gap: 12 }}>
      <T variant="caption">{w.everyScreen}</T>
      <T variant="headline">{raceLabel}</T>
      {stage === 'pain' ? <PainPause data={data} update={update} /> : null}
      {ev.paused ? <Notice tone="info">{ev.paused}</Notice> : null}
      {ev.message ? <Notice tone="success">{ev.message}</Notice> : null}
      {plan.notes.map((n) => <Notice key={n} tone="info">{n}</Notice>)}
      <T testID="event-week" variant="title">Week {week.index} of {plan.weeks.length} · {PHASE[week.phase]}{week.lighter ? ' · lighter' : ''}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Previous" variant="secondary" testID="event-prev" disabled={index === 0} onPress={() => setIndex(index - 1)} />
        <Button label="Next" variant="secondary" testID="event-next" disabled={index >= plan.weeks.length - 1} onPress={() => setIndex(index + 1)} />
      </View>
      {week.minutes ? <T testID="event-minutes" variant="muted">About {week.minutes} minutes this week{strength ? `, plus a ${strength.minutes}-minute strength circuit on a day of its own` : ''}</T> : null}
      {week.notes.map((n) => <Notice key={n} tone="info">{n}</Notice>)}
      {stage !== 'active' ? null : week.sessions.map((x) => (
        <SessionRow key={x.date} x={x} today={today} done={!!data.sessions[x.date] || x.date in data.linked} onStart={() => start(x)} onTick={(f) => update(recordFeel(data, x.date, f))} weather={rain(x)} />
      ))}
      {stage !== 'active' ? null : <RainyDays user={user} data={data} update={update} />}
      {plan.goalPaceSPerKm ? <LinkRow label="Pacing calculator (race-day splits)" onPress={() => router.push('/pacing')} /> : null}
      <LinkRow label="Change the race or start again" danger onPress={() => Alert.alert('Start again?', 'This race plan is removed from this phone. Your Coach goal stays.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start again', style: 'destructive', onPress: () => update(endEvent(data)) },
      ])} />
      <T variant="caption">Goal times are a guide{plan.goalPaceSPerKm ? ` (${hms(plan.input.goalTimeS!)})` : ''}. Listen to your body; stop and get help if anything hurts.</T>
    </View>
  );
}

export default function EventPlanScreen() {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const router = useRouter();
  const [data, setData] = useState<CoachData | null>(null);
  const [preset, setPreset] = useState<Extract<CataloguePlan, { kind: 'event' }>>();
  const [pick, setPick] = useState<ReturnType<typeof takeRace>>();
  // IR12-02: the plan could not be read; `check` reads it again.
  const [failed, setFailed] = useState<CoachFailure>();
  const [tries, setTries] = useState(0);
  const check = () => { setFailed(undefined); setData(null); setTries((n) => n + 1); };
  // A pause that this screen did not know of shows at once.
  const update = (next: CoachData) => { setData(next); void saveCoach(user, next).then((kept) => { if (kept !== next) setData((now) => (now === next ? kept : now)); }, () => undefined); };
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    const picked = takePlan('event');
    if (picked) setPreset(picked);
    const chosen = takeRace();
    if (chosen) setPick(chosen);
    void loadCoach(user).then(async (stored) => {
      let next = stored;
      const raceId = stored.event?.raceId;
      // The calendar race moved or was cancelled: re-date or pause, and tell the person (21-11 §5).
      if (raceId) {
        const r = await fetchRace(raceId).catch(() => null);
        // IR12-02: an answer that comes after the screen was left, or for another account, does nothing. The next visit asks again.
        if (!active) return;
        const race = r?.race;
        let message: string | undefined;
        // On what is stored now: the plan may have changed while the answer was on its way.
        next = await updateCoach(user, (latest) => {
          if (!active || !race || latest.event?.raceId !== raceId) return latest;
          const changed = applyRaceChange(latest, liveRace(race));
          message = changed.message;
          return message ? changed.data : latest;
        }).catch(() => { message = undefined; return loadCoach(user); }); // not saved: no notice, asked again at the next visit
        if (message) void coachAlert(w.eventNotifyTitle, message);
      }
      if (active) { setFailed(undefined); setData(next); }
    }).catch((e: unknown) => { if (active) setFailed(coachFailure(e)); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tries`: Try again
  }, [user, tries]));
  let body;
  if (!data || failed) body = <StartGate coach={{ data, failed, update, check }} />;
  else if (!caveatAccepted(data)) body = <CoachFirstOpen onAccept={() => update(acceptCaveat(data))} />;
  else if (!data.event) body = <><Setup key={preset?.id ?? pick?.id ?? 'own'} preset={preset} pick={pick} onDone={(input, race) => update(beginEvent(data, input, race))} /><LinkRow label="Browse ready-made plans" onPress={() => router.push('/plans')} /></>;
  else body = <PlanView key={data.event.input.raceDate + data.event.input.today} data={data} update={update} />;
  return <Screen testID="event-plan-screen"><Feature id="coach" title="Train for an event">{body}</Feature></Screen>;
}
