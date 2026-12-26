import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Alert, View } from 'react-native';
import {
  afterRace, catalogueEventInput, coachRules, dateOf, day, eventSwapSession, eventWorkout, hms, longDate, trainingWeeks, typedDate, type CataloguePlan, type EventAbility, type EventDistance, type EventSession, type EventWeek, type Feel,
} from '@runlime/shared/training';
import { parseClock } from '@runlime/shared/runs';
import { CoachFirstOpen } from '@/components/CoachFirstOpen';
import { Feature } from '@/components/Feature';
import { DoneAndFeel, PainPause } from '@/components/PainPause';
import { OldRacePlans, RaceNote } from '@/components/RacePlanNotes';
import { StartGate } from '@/components/StartGate';
import { coachFailure, type CoachFailure } from '@/lib/workoutStart';
import { Button, Chip, LinkRow, Notice, Screen, T, TextField } from '@/components/ui';
import { RainyDays, WeatherSwap } from '@/components/WeatherSwap';
import { useCalendar } from '@/lib/calendar';
import {
  acceptCaveat, answerEventLevel, asksLevel, beginEvent, caveatAccepted, coachDays, currentEvent, endEvent, eventOver, eventStage, loadCoach, painPaused, raceDone, recordFeel, saveFrom, todayTT, watchCoach, type CoachData, type CoachUpdate,
} from '@/lib/coachStore';
import { chooseWorkout } from '@/lib/guided';
import { canPlan, planRace, takePlan, takeRace, type PickedRace, type PlanRace } from '@/lib/planPreset';
import { writePlan } from '@/lib/planStore';
import { checkRaceDate } from '@/lib/raceCheck';
import { useTheme } from '@/lib/theme';
import { useRainForecast } from '@/lib/useRainForecast';
import { useSession } from '@/state/session';

/**
 * Train for an event (owner message 2026-12-21-11 §5, map C-45). The plan stays on this phone (lib/coachStore). The
 * only network use is the public race calendar: to choose a race, and to notice a postponement or cancellation.
 * B12-2 (owner, 26 Dec 2026): the one place where a race plan is made. It follows the race date and ends on race day, or when
 * the race is cancelled (lib/raceCheck); the easy days after the race are shown apart from it.
 */
const w = coachRules.wording;
const e = coachRules.event;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const label = (iso: string) => { const d = day.parse(iso); return `${DAYS[((d + 3) % 7 + 7) % 7]} ${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`; };
const PHASE: Record<EventWeek['phase'], string> = { base: 'Base', build: 'Build', peak: 'Peak', taper: 'Taper', race: 'Race week', recovery: 'Recovery' };
const DISTANCES = Object.entries(e.distances).map(([k, v]) => [k, v.label]) as [EventDistance, string][];
const ABILITIES = e.abilities.map((a) => [a, e.abilityText[a]]) as [EventAbility, string][];

function Setup({ preset, pick, onDone }: { preset?: Extract<CataloguePlan, { kind: 'event' }>; pick?: PickedRace; onDone: (input: Parameters<typeof beginEvent>[1], race?: { id: string; name: string }) => void }) {
  const { events } = useCalendar();
  const today = dateOf(todayTT());
  // A plan picked on the Plans screen (21-11 §6) fills in the answers; the person can change any of them.
  // A race picked on its own page, on "What's next?" or for an old plan is chosen already, with its distance when it has only one.
  const chosen = pick && canPlan(pick, today) ? pick : undefined;
  const [race, setRace] = useState<PlanRace | undefined>(chosen);
  const [own, setOwn] = useState(preset && !pick ? longDate(String(catalogueEventInput(preset, today).raceDate)) : '');
  const [distance, setDistance] = useState<EventDistance | undefined>(pick ? pick.options.find((d) => d === pick.distance || pick.options.length === 1) : preset?.distance);
  const [ability, setAbility] = useState<EventAbility | undefined>(pick ? pick.ability : preset?.ability);
  const [days, setDays] = useState<number | undefined>(pick ? pick.days : preset?.days);
  const [goal, setGoal] = useState('');
  const [error, setError] = useState('');
  const upcoming = useMemo(() => {
    const list = (events ?? []).map(planRace).filter((x) => canPlan(x, today)).slice(0, 30);
    return chosen && !list.some((x) => x.id === chosen.id) ? [chosen, ...list] : list;
  }, [events, today, chosen]);
  const choices = race ? DISTANCES.filter(([k]) => race.options.includes(k)) : DISTANCES;
  const submit = () => {
    const raceDate = race?.date ?? typedDate(own);
    if (!raceDate) return setError(`Choose a race, or type its date like this: ${longDate(dateOf(todayTT() + 90))}.`);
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
      {pick && !chosen ? <Notice tone="info">{pick.cancelled ? `${pick.name} is cancelled. If it comes back, you can make a plan from its race page.`
        : !pick.date ? `${pick.name} has no new date yet. You can make a plan for it when it has one.`
          : pick.date <= today ? `${pick.name}: ${longDate(pick.date)}. Plans are for races after today.`
            : `RunLime has no plan for the distances of ${pick.name}.`}</Notice> : null}
      {preset && !pick ? <Notice tone="info">{`From the plan “${preset.title}”. Check the answers, then make your plan.`}</Notice> : null}
      <T>Pick a race from the calendar, or type a date. Any race date gets a plan; a very close one gets a short build.</T>
      <T variant="title">Race</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {upcoming.map((x) => <Chip key={x.id} testID={`event-race-${x.id}`} label={`${x.name} · ${longDate(x.date!)}`} selected={race?.id === x.id} onPress={() => { setRace(race?.id === x.id ? undefined : x); setOwn(''); }} />)}
      </View>
      {!race ? <TextField label={`Or the race date, for example ${longDate(dateOf(todayTT() + 90))}`} testID="event-date" value={own} onChangeText={setOwn} autoCapitalize="none" /> : null}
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

/** After 14 days or more off (owner, 26 Dec 2026): the level question again, unanswered, as the ordinary Coach plan asks it. */
function AskLevel({ onAnswer }: { onAnswer: (ability: EventAbility) => void }) {
  const [ability, setAbility] = useState<EventAbility>();
  const [error, setError] = useState(false);
  return (
    <View testID="event-ask-level" style={{ gap: 8 }}>
      <Notice tone="info">{w.restart}</Notice>
      <T variant="title">Which fits you best?</T>
      {ABILITIES.map(([k, v]) => <Chip key={k} testID={`event-ability-${k}`} label={v} selected={ability === k} onPress={() => setAbility(k)} />)}
      {error && !ability ? <Notice tone="danger">Choose the sentence that fits you best.</Notice> : null}
      <Button label="Make my plan" testID="event-level-done" onPress={() => (ability ? onAnswer(ability) : setError(true))} />
    </View>
  );
}

function PlanView({ data, update }: { data: CoachData; update: CoachUpdate }) {
  const router = useRouter();
  const user = useSession().session?.user.id ?? '';
  const plan = currentEvent(data)!;
  const weeks = trainingWeeks(plan);
  const ev = data.event!;
  const today = dateOf(todayTT());
  const stage = eventStage(data);
  const current = Math.max(0, weeks.findIndex((x) => x.from <= today && today < dateOf(day.parse(x.from) + 7)));
  const [index, setIndex] = useState(current);
  const week = weeks[Math.min(index, weeks.length - 1)]!;
  const over = raceDone(data);
  const asks = asksLevel(data);
  const easy = afterRace(plan);
  const strength = week.sessions.find((x) => x.kind === 'strength');
  const start = (x: EventSession) => {
    if (x.kind === 'strength') return router.push({ pathname: '/session-timer', params: { module: x.module, level: String(x.level), coach: x.date, seed: String(todayTT()) } });
    chooseWorkout({ title: `${x.kind === 'recovery' ? w.eventAfterRace : 'Race plan'} · ${label(x.date)} · ${x.text}`, workout: eventWorkout(x), coach: { date: x.date }, activity: x.kind === 'recovery' ? 'walk' : 'run' });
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
  const raceLabel = `${ev.raceName ? ev.raceName + ' · ' : ''}${e.distances[plan.input.distance].label} · ${longDate(plan.input.raceDate)}`;
  const row = (x: EventSession) => (
    <SessionRow key={x.date} x={x} today={today} done={!!data.sessions[x.date] || x.date in data.linked} onStart={() => start(x)} onTick={(f) => update(recordFeel(data, x.date, f), f)} weather={rain(x)} />
  );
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
      {asks ? <AskLevel onAnswer={(a) => update(answerEventLevel(data, a))} /> : null}
      {ev.paused && !data.raceNote ? <Notice tone="info">{ev.paused}</Notice> : null}
      {over ? <T testID="event-over">{`Your training plan ended on race day, ${longDate(plan.input.raceDate)}.`}</T> : asks ? null : <>
      {plan.notes.map((n) => <Notice key={n} tone="info">{n}</Notice>)}
      <T testID="event-week" variant="title">Week {week.index} of {weeks.at(-1)!.index} · {PHASE[week.phase]}{week.lighter ? ' · lighter' : ''}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Button label="Previous" variant="secondary" testID="event-prev" disabled={index === 0} onPress={() => setIndex(index - 1)} />
        <Button label="Next" variant="secondary" testID="event-next" disabled={index >= weeks.length - 1} onPress={() => setIndex(index + 1)} />
      </View>
      {week.minutes ? <T testID="event-minutes" variant="muted">About {week.minutes} minutes this week{strength ? `, plus a ${strength.minutes}-minute strength circuit on a day of its own` : ''}</T> : null}
      {week.notes.map((n) => <Notice key={n} tone="info">{n}</Notice>)}
      {stage !== 'active' ? null : week.sessions.map(row)}
      </>}
      {stage === 'active' && easy.length && (over || index >= weeks.length - 1) ? (
        <View testID="event-after" style={{ gap: 8 }}>
          <T variant="title">{w.eventAfterRace}</T>
          <T variant="muted">{w.eventRecovery}</T>
          {easy.map(row)}
        </View>
      ) : null}
      {stage !== 'active' ? null : <RainyDays user={user} data={data} update={update} />}
      {plan.goalPaceSPerKm && !over ? <LinkRow label="Pacing calculator (race-day splits)" onPress={() => router.push('/pacing')} /> : null}
      <LinkRow label="Change the race or start again" danger onPress={() => Alert.alert('Start again?', 'This race plan is removed from this phone. Your Coach goal stays.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Start again', style: 'destructive', onPress: () => update(endEvent(data)) },
      ])} />
      <T variant="caption">Goal times are a guide{plan.goalPaceSPerKm ? ` (${hms(plan.input.goalTimeS!)})` : ''}. Listen to your body; stop and get help if anything hurts.</T>
    </View>
  );
}

/** A race was picked and there is a plan for another one: nothing is replaced without asking. */
function Replace({ data, pick, onKeep, onReplace }: { data: CoachData; pick: PickedRace; onKeep: () => void; onReplace: () => void }) {
  const { input, raceName } = data.event!;
  return (
    <View testID="event-replace" style={{ gap: 12 }}>
      <T variant="headline">Replace your race plan?</T>
      <T>{`You already have a plan for ${raceName ?? 'your race'}, ${e.distances[input.distance].label}, ${longDate(input.raceDate)}. A new plan for ${pick.name} replaces it. The sessions you did stay in your history.`}</T>
      <Button label="Keep my plan" testID="event-replace-keep" onPress={onKeep} />
      <Button label={`Make a plan for ${pick.name}`} testID="event-replace-new" variant="secondary" onPress={onReplace} />
    </View>
  );
}

export default function EventPlanScreen() {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const router = useRouter();
  const [data, setData] = useState<CoachData | null>(null);
  const [preset, setPreset] = useState<Extract<CataloguePlan, { kind: 'event' }>>();
  const [pick, setPick] = useState<PickedRace>();
  // The person said yes to replacing the plan they have; it goes only when the new one is made.
  const [replace, setReplace] = useState(false);
  const [moved, setMoved] = useState(0);
  const choose = (x?: PickedRace) => { setPick(x); setReplace(false); };
  // IR12-02: the plan could not be read; `check` reads it again.
  const [failed, setFailed] = useState<CoachFailure>();
  const [tries, setTries] = useState(0);
  const check = () => { setFailed(undefined); setData(null); setTries((n) => n + 1); };
  // A pause that this screen did not know of shows at once.
  const update: CoachUpdate = (next, act, done) => { setData(next); saveFrom(user, next, act, (saved) => setData((now) => (now === next ? saved : now)), done); };
  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    const picked = takePlan('event');
    if (picked) setPreset(picked);
    const chosen = takeRace();
    if (chosen) choose(chosen);
    void loadCoach(user).then(async (stored) => {
      // The calendar race moved or was cancelled (21-11 §5, B12-2). IR12-02: an answer that comes after the screen was left, or for
      // another account, does nothing. The next check asks again.
      if (stored.event?.raceId) await checkRaceDate(user, () => active);
      // Read again: the check at opening RunLime may have made the change meanwhile.
      const next = stored.event?.raceId ? await loadCoach(user) : stored;
      if (active) { setFailed(undefined); setData(next); }
    }).catch((e: unknown) => { if (active) setFailed(coachFailure(e)); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tries`: Try again
  }, [user, tries]));
  // The race check at opening RunLime changed the plan while this screen shows it, or something on it could not be saved.
  useEffect(() => watchCoach((u) => { if (u === user) void loadCoach(user).then(setData, (e: unknown) => setFailed(coachFailure(e))); }), [user]);
  const make = (input: Parameters<typeof beginEvent>[1], race?: { id: string; name: string }) => {
    // Only when the new plan is saved is the race off the list, and does the old plan for the same race go.
    const { oldKey: old, id } = pick ?? {};
    update(beginEvent(data!, input, race), undefined, (saved) => {
      if (old && race?.id === id && saved.event?.raceId === id) void writePlan(user, old).then(() => setMoved((n) => n + 1), () => undefined);
      choose(undefined);
    });
  };
  let body;
  // Each stage opens at its top (as Coach does): after "Make my plan" the screen stayed at the bottom of the form, below the plan.
  let stage = 'setup';
  if (!data || failed) body = <StartGate coach={{ data, failed, update, check }} />;
  else if (!caveatAccepted(data)) body = <CoachFirstOpen onAccept={() => update(acceptCaveat(data))} />;
  else {
    const other = !!data.event && !!pick && data.event.raceId !== pick.id;
    const notes = <><RaceNote data={data} update={update} />{pick?.oldKey ? null : <OldRacePlans key={moved} user={user} data={data} onMove={choose} />}</>;
    if (!data.event || (other && (replace || eventOver(data)))) body = <>{notes}{painPaused(data) ? <PainPause data={data} update={update} /> : null}{other ? <LinkRow label="Keep my plan" onPress={() => choose(undefined)} /> : null}<Setup key={pick?.id ?? preset?.id ?? 'own'} preset={preset} pick={pick} onDone={make} /><LinkRow label="Browse ready-made plans" onPress={() => router.push('/plans')} /></>;
    else if (other) { stage = 'replace'; body = <Replace data={data} pick={pick!} onKeep={() => choose(undefined)} onReplace={() => setReplace(true)} />; }
    else { stage = asksLevel(data) ? 'level' : 'plan'; body = <>{notes}<PlanView key={data.event.input.raceDate + data.event.input.today} data={data} update={update} /></>; }
  }
  return <Screen key={stage} testID="event-plan-screen"><Feature id="coach" title="Train for an event">{body}</Feature></Screen>;
}
