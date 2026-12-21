import { useFocusEffect, useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import {
  ageBands, coachRules, dateOf, day, indoorSwaps, needsDoctorTick, rainSwaps, weatherAlert, weatherBanner, sessionWorkout, setupNotes, strengthFor, swapOptions, thirtyDays, weightTarget,
  type CoachGoal, type CoachSetup, type Feel, type Hourly, type SwapSession, type LevelAnswer, type Note, type Pace,
} from '@runlime/shared/training';
import { Feature } from '@/components/Feature';
import { SeasonCard } from '@/components/SeasonCard';
import { Stepper } from '@/components/Stepper';
import { Button, Chip, LinkRow, Notice, Screen, Segmented, T, TextField } from '@/components/ui';
import {
  actualDays, advance, answerOffer, beginPlan, eventStage, clearCoach, coachOff, cmFrom, emptyCoach, exportText, kgFrom, latestKg, loadCoach, plannedDays, ranOn, recordFeel,
  recordWeek, resumeCoach, saveCoach, sessionFor, swapToday, thisWeek, todayTT, weekOf, weightText, type CoachData,
} from '@/lib/coachStore';
import { loadForecast, scheduleWeatherNotices } from '@/lib/coachWeather';
import { chooseWorkout } from '@/lib/guided';
import { takePlan } from '@/lib/planPreset';
import { localRuns } from '@/lib/runDb';
import { raceTakesPriority } from '@/lib/planStore';
import { usePublicSettings } from '@/lib/settings';
import { useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';

/**
 * Personal Coach v1 (owner message 2026-12-21-06, map C-23). Everything on this screen stays on this phone
 * (lib/coachStore). Every number and sentence comes from coach_rules (shared package).
 */
const w = coachRules.wording;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (n: number) => {
  const iso = dateOf(n);
  return `${WEEKDAYS[((n + 3) % 7 + 7) % 7]} ${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
};
const LEVEL_TEXT: Record<LevelAnswer, string> = {
  cant_walk_30: 'I can’t walk for 30 minutes yet',
  walk_30: 'I can walk for 30 minutes',
  run_1: 'I can run for 1 minute',
  run_10: 'I can run for 10 minutes',
  run_30: 'I can run for 30 minutes',
};
const feels = Object.entries(w.feelOptions) as [Feel, string][];

function Tick({ label, checked, onPress, testID }: { label: string; checked: boolean; onPress: () => void; testID: string }) {
  const { c, minTouchTarget } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: minTouchTarget }}>
      <View style={{ width: 24, height: 24, marginTop: 2, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: checked ? c.leaf : 'transparent' }} />
      <T style={{ flex: 1, fontWeight: '700' }}>{label}</T>
    </Pressable>
  );
}
const Caveat = () => <T variant="caption" testID="coach-caveat-line">{w.everyScreen}</T>;

function FirstOpen({ onAccept }: { onAccept: () => void }) {
  const [ticked, setTicked] = useState(false);
  return (
    <View testID="coach-first-open" style={{ gap: 12 }}>
      <T variant="headline">{w.caveatTitle}</T>
      <T>{w.caveat}</T>
      <Tick testID="coach-caveat-tick" label={w.caveatTick} checked={ticked} onPress={() => setTicked(!ticked)} />
      <Button label="Continue" disabled={!ticked} onPress={onAccept} />
    </View>
  );
}

function Choices<V extends string | number>({ label, options, value, onChange, testID }: { label: string; options: [V, string][]; value: V | undefined; onChange: (v: V) => void; testID?: string }) {
  return (
    <View style={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <T style={{ fontWeight: '700' }}>{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, text]) => <Chip key={String(v)} testID={testID ? `${testID}-${v}` : undefined} label={text} selected={value === v} onPress={() => onChange(v)} />)}
      </View>
    </View>
  );
}
const num = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) && n > 0 ? n : undefined; };

/** Outings saved on this phone (never the server: Coach stays offline). */
function phoneOutings() {
  try { return localRuns(); } catch { return []; }
}
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const shortDate = (iso: string) => `${Number(iso.slice(8, 10))} ${SHORT_MONTHS[Number(iso.slice(5, 7)) - 1]}`;
/** 21-11 §4: planned against actual for the last 30 days, with the activity-only range and its disclaimer. */
function ThirtyDayView({ view }: { view: ReturnType<typeof thirtyDays> }) {
  const { c } = useTheme();
  const most = Math.max(1, ...view.weeks.flatMap((x) => [x.plannedKcal, x.actualKcal]));
  const bar = (v: number, color: string, label: string) => (
    <View accessible accessibilityLabel={label} style={{ height: 10, borderRadius: 5, backgroundColor: color, width: `${Math.max(2, Math.round(v / most * 100))}%` }} />
  );
  return (
    <View testID="coach-30-days" style={{ gap: 8 }}>
      <T variant="title">{w.viewTitle}</T>
      <T>{`Planned ${view.planned.minutes} min, about ${view.planned.kcal} kcal · Done ${view.actual.minutes} min, about ${view.actual.kcal} kcal (${w.caloriesLabel})`}</T>
      {view.weeks.map((x) => (
        <View key={x.from} style={{ gap: 3 }}>
          <T variant="caption">{`From ${shortDate(x.from)}: planned ${x.plannedKcal} kcal · done ${x.actualKcal} kcal`}</T>
          {bar(x.plannedKcal, c.border, `Planned ${x.plannedKcal} kcal`)}
          {bar(x.actualKcal, c.leaf, `Done ${x.actualKcal} kcal`)}
        </View>
      ))}
      <T testID="coach-30-range">{`Activity alone could account for about ${view.rangeKg[0]} to ${view.rangeKg[1]} kg over these 30 days.`}</T>
      <T variant="caption">{view.disclaimer}</T>
    </View>
  );
}

function Setup({ initial, units, restart, onDone }: {
  initial?: Partial<CoachSetup>; units: CoachData['units']; restart: boolean;
  onDone: (setup: CoachSetup, units: CoachData['units']) => void;
}) {
  const [goal, setGoal] = useState<CoachGoal | undefined>(initial?.goal);
  const [days, setDays] = useState(initial?.days ?? 3);
  const [minutes, setMinutes] = useState<CoachSetup['sessionMinutes']>(initial?.sessionMinutes ?? 30);
  const [length, setLength] = useState<NonNullable<CoachSetup['programmeDays']>>(initial?.programmeDays ?? coachRules.programme.defaultDays);
  const [level, setLevel] = useState<LevelAnswer | undefined>(restart ? undefined : initial?.level);
  const [age, setAge] = useState<CoachSetup['ageBand']>(initial?.ageBand);
  const [weightUnit, setWeightUnit] = useState(units.weight);
  const [heightUnit, setHeightUnit] = useState(units.height);
  const show = (kg?: number) => kg === undefined ? '' : String(Math.round((weightUnit === 'kg' ? kg : kg * 2.20462) * 10) / 10);
  const [weight, setWeight] = useState(show(initial?.weightKg));
  const [goalWeight, setGoalWeight] = useState(show(initial?.goalWeightKg));
  const [pace, setPace] = useState<Pace>(initial?.paceKg ?? coachRules.loseWeight.defaultPaceKg as Pace);
  const [height, setHeight] = useState(initial?.heightCm && units.height === 'cm' ? String(Math.round(initial.heightCm)) : '');
  const [feet, setFeet] = useState('');
  const [inches, setInches] = useState('');
  const [answers, setAnswers] = useState<Record<string, boolean>>(initial?.readiness ?? {});
  const [doctor, setDoctor] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string>();
  const range = (v: number | undefined, r: { min: number; max: number }) => v === undefined || (v >= r.min && v <= r.max);

  const build = (acceptedRisk: boolean): CoachSetup | string => {
    if (!goal) return 'Choose a goal.';
    if (!level) return 'Choose what you can do now.';
    if (coachRules.readiness.some(q => answers[q.id] === undefined)) return 'Answer every health question with yes or no.';
    const kg = num(weight) === undefined ? undefined : kgFrom(num(weight)!, weightUnit);
    const goalKg = num(goalWeight) === undefined ? undefined : kgFrom(num(goalWeight)!, weightUnit);
    const cm = heightUnit === 'cm' ? num(height) : num(feet) === undefined ? undefined : cmFrom(num(feet)!, 'ftin', num(inches) ?? 0);
    if (!range(kg, coachRules.setup.weightKg) || !range(goalKg, coachRules.setup.weightKg)) return 'Check the weight.';
    if (!range(cm, coachRules.setup.heightCm)) return 'Check the height.';
    return {
      goal, days, sessionMinutes: minutes, programmeDays: length, level, readiness: answers, acceptedRisk,
      ...(age ? { ageBand: age } : {}), ...(kg ? { weightKg: kg } : {}), ...(cm ? { heightCm: cm } : {}), ...(goalKg ? { goalWeightKg: goalKg } : {}),
      ...(goal === 'lose_weight' ? { paceKg: pace } : {}),
    };
  };
  const submit = () => {
    const s = build(false);
    if (typeof s === 'string') return setError(s);
    setError(undefined);
    if (needsDoctorTick(s)) return setDoctor(true);
    onDone(s, { weight: weightUnit, height: heightUnit });
  };

  if (doctor) return (
    <View testID="coach-doctor" style={{ gap: 12 }}>
      <T variant="headline">{w.doctorTitle}</T>
      <T>{w.doctor}</T>
      <Tick testID="coach-doctor-tick" label={w.doctorTick} checked={accepted} onPress={() => setAccepted(!accepted)} />
      <Button label="Continue" disabled={!accepted} onPress={() => { const s = build(true); if (typeof s !== 'string') onDone(s, { weight: weightUnit, height: heightUnit }); }} />
      <Button label="Back to my answers" variant="secondary" onPress={() => setDoctor(false)} />
    </View>
  );
  const weightLoss = goal === 'lose_weight';
  return (
    <View testID="coach-setup" style={{ gap: 14 }}>
      {restart ? <Notice tone="info">{w.restart}</Notice> : null}
      <T variant="headline">Your Coach plan</T>
      <T variant="muted">{w.privacy}</T>
      <Choices label="Your goal (required)" value={goal} onChange={setGoal}
        options={(Object.keys(coachRules.goals) as CoachGoal[]).map(g => [g, coachRules.goals[g].name])} />
      <Stepper label="Days a week (required)" value={days} min={coachRules.setup.daysMin} max={coachRules.setup.daysMax} onChange={setDays} unit={['day', 'days']} />
      <Choices label="Minutes per session (required)" value={minutes} onChange={setMinutes}
        options={coachRules.setup.sessionMinutes.map(m => [m, `${m} min`])} />
      <Choices testID="coach-length" label="Programme length" value={length} onChange={setLength}
        options={coachRules.programme.lengthsDays.map(d => [d, `${d} days`])} />
      <Choices label="What can you do now? (required)" value={level} onChange={setLevel}
        options={(Object.keys(LEVEL_TEXT) as LevelAnswer[]).map(l => [l, LEVEL_TEXT[l]])} />
      <Choices label="Age (optional)" value={age} onChange={setAge} options={ageBands.map(a => [a, a])} />
      <T style={{ fontWeight: '700' }}>{weightLoss ? 'Weight and height (used to plan; stays on this phone)' : 'Weight and height (optional; stays on this phone)'}</T>
      <Segmented label="Weight unit" value={weightUnit} onChange={setWeightUnit} options={[{ value: 'kg', label: 'kg' }, { value: 'lb', label: 'lb' }]} />
      <TextField testID="coach-weight" label={`Weight (${weightUnit})`} keyboardType="decimal-pad" value={weight} onChangeText={setWeight} />
      {weightLoss ? <TextField label={`Goal weight (${weightUnit}, optional)`} keyboardType="decimal-pad" value={goalWeight} onChangeText={setGoalWeight} /> : null}
      {weightLoss ? <Choices testID="coach-pace" label={w.paceQuestion} value={pace} onChange={setPace}
        options={coachRules.loseWeight.paces.map((p) => [p as Pace, w.paceOptions[String(p) as keyof typeof w.paceOptions]])} /> : null}
      <Segmented label="Height unit" value={heightUnit} onChange={setHeightUnit} options={[{ value: 'cm', label: 'cm' }, { value: 'ftin', label: 'ft and in' }]} />
      {heightUnit === 'cm'
        ? <TextField label="Height (cm)" keyboardType="number-pad" value={height} onChangeText={setHeight} />
        : <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><TextField label="Feet" keyboardType="number-pad" value={feet} onChangeText={setFeet} /></View>
            <View style={{ flex: 1 }}><TextField label="Inches" keyboardType="number-pad" value={inches} onChangeText={setInches} /></View>
          </View>}
      <T variant="title">{w.readinessTitle}</T>
      <T variant="muted">{w.readinessIntro}</T>
      {coachRules.readiness.map(q => (
        <Choices key={q.id} testID={`coach-ready-${q.id}`} label={q.text} value={answers[q.id] === undefined ? undefined : answers[q.id] ? 'yes' : 'no'}
          onChange={v => setAnswers({ ...answers, [q.id]: v === 'yes' })} options={[['yes', 'Yes'], ['no', 'No']]} />
      ))}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button label="Make my plan" onPress={submit} />
      <Caveat />
    </View>
  );
}

const TRAIN_TIMES: [NonNullable<CoachData['weather']['trainTime']>, string][] = [['early', 'Early morning'], ['midday', 'Midday'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
/** Is there a planned Coach session on this TT day? (rest days: no rain message, no notification) */
function trainingOn(data: CoachData, date: number) {
  const p = thisWeek(data, date);
  return !!p && p.sessions.some((x) => p.from + x.day === date);
}
/** Rainy days (21-16 §2, 21-17 disposition 1): optional answers, changeable any time; on this phone only. */
function RainyDays({ data, update }: { data: CoachData; update: (d: CoachData) => void }) {
  const wx = data.weather;
  const set = (next: Partial<CoachData['weather']>) => update({ ...data, weather: { ...wx, ...next } });
  return (
    <View testID="coach-rainy-days" style={{ gap: 8 }}>
      <T variant="title">Rainy days</T>
      <T variant="muted">When rain or lightning is forecast for a training day, Coach offers an indoor option. You choose; nothing changes on its own.</T>
      <Choices testID="coach-treadmill" label="Do you have a treadmill or gym access?" value={wx.treadmill === undefined ? undefined : wx.treadmill ? 'yes' : 'no'}
        onChange={(v) => set({ treadmill: v === 'yes' })} options={[['yes', 'Yes'], ['no', 'No']]} />
      <Choices testID="coach-train-time" label="When do you usually train? (optional)" value={wx.trainTime} onChange={(v) => set({ trainTime: v })} options={TRAIN_TIMES} />
      <Choices testID="coach-rain-alerts" label="Morning rain alert on training days" value={wx.alerts ? 'on' : 'off'}
        onChange={(v) => set({ alerts: v === 'on' })} options={[['on', 'On'], ['off', 'Off']]} />
      <T variant="caption">To check the forecast, RunLime sends the weather service a rough location (about 5 km): your phone&apos;s last known position if you already allow location, otherwise your home area. Nothing is stored.</T>
    </View>
  );
}

function Plan({ data, update, onEdit, onDelete }: { data: CoachData; update: (d: CoachData) => void; onEdit: () => void; onDelete: () => void }) {
  const router = useRouter();
  const { profile } = useSession();
  const today = todayTT();
  const plan = thisWeek(data, today)!;
  const setup = data.setup!;
  // 21-16 §2: the forecast for today and tomorrow (rough location only); offline → none, the manual button stays.
  const [hourly, setHourly] = useState<Hourly | null>(null);
  const homeRegion = profile?.home_region_id ?? null;
  const trainHour = data.weather.trainTime ? coachRules.weather.trainHours[data.weather.trainTime] : null;
  const alertsOn = data.weather.alerts;
  const todayTraining = trainingOn(data, today);
  const tomorrowTraining = trainingOn(data, today + 1);
  useEffect(() => {
    let active = true;
    void loadForecast(homeRegion).then((h) => {
      if (!active) return;
      setHourly(h);
      void scheduleWeatherNotices({ enabled: alertsOn, trainHour, hourly: h, days: [
        { date: dateOf(today), trainingDay: todayTraining }, { date: dateOf(today + 1), trainingDay: tomorrowTraining },
      ] });
    });
    return () => { active = false; };
  }, [homeRegion, alertsOn, trainHour, today, todayTraining, tomorrowTraining]);
  const alert = hourly ? weatherAlert(hourly, dateOf(today), trainHour) : null;
  const swapCtx = { coachDays: today - day.parse(data.start ?? dateOf(today)), treadmill: data.weather.treadmill === true, thunder: alert?.kind === 'thunder', level: Math.min(3, Math.max(1, plan.block)) as 1 | 2 | 3 };
  const swapFor = (x: { kind: SwapSession['kind']; minutes: number; hard?: string }) => indoorSwaps({ kind: x.kind, minutes: x.minutes, hard: !!x.hard }, swapCtx);
  const week = weekOf(data, today);
  const [asking, setAsking] = useState<string | null>(null);
  const [weekFeel, setWeekFeel] = useState<Feel | undefined>(data.weekFeel[String(week)]);
  const stored = data.weights[String(week)];
  const [weight, setWeight] = useState(stored === undefined ? '' : String(Math.round((data.units.weight === 'kg' ? stored : stored * 2.20462) * 10) / 10));
  const [saved, setSaved] = useState(false);
  const [exportError, setExportError] = useState(false);
  const notes = [...new Set<Note>([...(data.notes as Note[]), ...plan.notes, ...setupNotes(setup)])]
    .filter(n => !['linked', 'paused', 'restart', 'pain', 'runOffer'].includes(n));
  const offer = plan.notes.includes('runOffer');
  // "Start this session": the run screen opens with the session as a guided workout (message 2026-12-21-09 §1).
  const startSession = (x: NonNullable<ReturnType<typeof byDay.get>>, iso: string, date: number) => {
    chooseWorkout({
      title: `Coach · ${dayLabel(date)} · ${x.text}`, workout: sessionWorkout(x), coach: { date: iso },
      activity: x.kind === 'walk' ? 'walk' : 'run',
    });
    router.push('/run');
  };
  // Strength days open a library circuit on the timer; rainy days (June–December) offer an indoor session (21-11 §3).
  const strength = strengthFor(week, plan.block, setup.level === 'cant_walk_30');
  const openTimer = (module: string, level: number, iso: string, indoor = false) =>
    router.push({ pathname: '/session-timer', params: { module, level: String(level), coach: iso, seed: String(today), ...(indoor ? { indoor: '1' } : {}) } });
  const showKcal = setup.goal === 'lose_weight';
  // 21-11 §4: weekly target from the latest weight, and the last 30 days (outings saved on this phone only).
  const kgNow = latestKg(data);
  const target = showKcal && kgNow ? weightTarget(setup, kgNow) : undefined;
  const view = showKcal ? thirtyDays(today, plannedDays(data, today), actualDays(data, phoneOutings(), today), kgNow ?? coachRules.calories.defaultKg, dateOf, (d) => day.parse(d)) : undefined;
  const byDay = new Map(plan.sessions.map(s => [s.day, s]));
  // 21-11 §5: while a race plan runs, its sessions lead; the goal plan's week and weight target stay as information.
  const ev = eventStage(data, today);
  const raceLeads = ev === 'active' || ev === 'paused';
  const trend = Object.entries(data.weights).sort((a, b) => Number(a[0]) - Number(b[0])).slice(-8);

  const exportData = async () => {
    setExportError(false);
    try {
      // Cache folder: never part of the phone's backup. The person chooses where to save it.
      const file = new File(Paths.cache, 'runlime-coach.json');
      if (file.exists) file.delete();
      file.create();
      file.write(exportText(data));
      await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Save your Coach data' });
      file.delete();
    } catch {
      setExportError(true);
    }
  };

  return (
    <View testID="coach-plan" style={{ gap: 12 }}>
      <Caveat />
      {plan.status === 'paused' ? (
        <>
          <Notice tone="danger">{w.pain}</Notice>
          <T>{w.paused}</T>
          <Button label="Resume Coach" variant="secondary" onPress={() => Alert.alert('Resume Coach?', 'Only resume when you feel well. Coach restarts one week back.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Resume', onPress: () => update(resumeCoach(data, today)) },
          ])} />
        </>
      ) : plan.status === 'complete' ? (
        <View testID="coach-complete" style={{ gap: 8 }}>
          <T variant="headline">{coachRules.goals[setup.goal].name}</T>
          <Notice tone="success">{w.programmeEnd}</Notice>
          <Button label="Start a new programme" onPress={onEdit} />
        </View>
      ) : plan.status === 'linked' ? (
        <>
          <T variant="headline">{coachRules.goals.train_for_event.name}</T>
          <T>{w.linked}</T>
          <Button label="Train for an event" testID="coach-event" onPress={() => router.push('/event-plan')} />
          <LinkRow label="First 5K and training" onPress={() => router.push('/training')} />
          <LinkRow label="My races (race plans)" onPress={() => router.push('/my-races')} />
        </>
      ) : (
        <>
          <T variant="headline">Week {week} of {plan.weeks} · {coachRules.goals[setup.goal].name}</T>
          <T testID="coach-block" variant="muted">Block {plan.block} of {plan.blocks}{plan.lighter ? ' · lighter week' : ''}</T>
          <T>{plan.weeklyMinutes} minutes this week · {plan.stage ? plan.stageLabel : 'Brisk walking'}{plan.strengthMinutes ? ` · strength ${plan.strengthMinutes} min` : ''}</T>
          {showKcal ? <T variant="muted">About {plan.kcal} kcal this week ({w.caloriesLabel}{plan.kcalBasis === 'general' ? ', standard weight' : ''})</T> : null}
          {showKcal && target ? <T testID="coach-target">{target.text}</T> : null}
          {showKcal && Object.keys(data.weights).length ? <T variant="caption">{w.replanned}</T> : null}
          {offer ? (
            <View testID="coach-run-offer" style={{ gap: 8 }}>
              <T variant="title">{w.runOffer}</T>
              <T>{w.runOfferDetail}</T>
              <Button label={w.runOfferYes} onPress={() => update(answerOffer(data, true))} />
              <Button label={w.runOfferNo} variant="secondary" onPress={() => update(answerOffer(data, false))} />
            </View>
          ) : null}
          {notes.map(n => <Notice key={n} tone="info">{w[n]}</Notice>)}
          {raceLeads ? (
            <View testID="coach-event-leads" style={{ gap: 8 }}>
              <Notice tone="info">{w.eventLeads}</Notice>
              <Button label="Open my race plan" testID="coach-open-event" onPress={() => router.push('/event-plan')} />
            </View>
          ) : null}
          {raceLeads ? null : Array.from({ length: 7 }, (_, i) => {
            const date = plan.from + i;
            const iso = dateOf(date);
            const planned = byDay.get(i);
            const s = planned && sessionFor(data, planned, iso);
            const answer = data.sessions[iso];
            const done = !!answer || iso in data.linked;
            const swapped = data.swaps[iso];
            const swaps = planned && date === today && !done && !swapped ? swapOptions(planned, data.state!, ranOn(data, plan, date - 1)) : [];
            return (
              <View key={i} testID={`coach-day-${i}`} style={{ gap: 6, paddingVertical: 6 }}>
                <T style={{ fontWeight: '800' }}>{dayLabel(date)}{s?.long ? ' · longer session' : ''}{s?.hard ? ' · harder run' : ''}</T>
                {s ? <T>{s.easyDay ? `${w.walkDay}: ${s.minutes} min` : s.text}</T> : answer ? null : <T variant="muted">{w.rest}</T>}
                {swapped ? <T variant="caption">{w.swapped}</T> : null}
                {s && showKcal ? <T variant="caption">About {s.kcal} kcal ({w.caloriesLabel})</T> : null}
                {data.indoor[iso] ? <T variant="caption">Done indoors (rainy day)</T> : null}
                {answer ? <T variant="caption">Done · {w.feelOptions[answer]}</T> : done ? <T variant="caption">Done · coached session saved</T> : null}
                {s && !done && s.kind !== 'strength' ? <Button testID={`coach-start-${i}`} label={w.startSession} onPress={() => startSession(s, iso, date)} /> : null}
                {s && !done && s.kind === 'strength' ? <Button testID={`coach-circuit-${i}`} label={`Start ${strength.module.name.toLowerCase()} circuit`} onPress={() => openTimer(strength.module.id, strength.level, iso)} /> : null}
                {s && !done && date === today && !swapped && alert ? (() => {
                  // 21-16 §2: forecast rain (60 %+ at the training time) or any thunderstorm risk: offer, never swap.
                  const b = weatherBanner(alert);
                  return (
                    <View testID={alert.kind === 'thunder' ? 'coach-weather-thunder' : 'coach-weather-rain'} style={{ gap: 6 }}>
                      <Notice tone={b.firm ? 'danger' : 'info'} testID="coach-weather-banner">{b.text}</Notice>
                      {b.safety ? <T variant="caption" testID="coach-weather-safety">{b.safety}</T> : null}
                      {swapFor(s).slice(0, 2).map((o, k) => (
                        <Button key={o.module.id} testID={`coach-weather-swap-${k}`} variant="secondary" label={`Indoors: ${o.module.name} (${o.minutes} min)`} onPress={() => openTimer(o.module.id, o.level, iso, true)} />
                      ))}
                    </View>
                  );
                })() : null}
                {s && !done && date === today && !swapped && !alert && rainSwaps({ session: s.kind === 'strength' ? 'strength' : s.kind === 'walk' ? 'walk' : 'run' }, iso, { coachDays: today - day.parse(data.start ?? iso) }).length
                  ? swapFor(s).slice(0, 1).map((o) => (
                    <Button key={o.module.id} testID="coach-rain-swap" variant="secondary" label={`Raining? Do this indoors: ${o.module.name}`} onPress={() => openTimer(o.module.id, o.level, iso, true)} />
                  )) : null}
                {swaps.map(to => (
                  <Button key={to} testID={`coach-swap-${to}`} variant="secondary" label={to === 'walk' ? w.swapWalk : w.swapWalkRun} onPress={() => update(swapToday(data, iso, to))} />
                ))}
                {swapped && !done ? <Button testID="coach-swap-undo" variant="secondary" label="Undo swap" onPress={() => update(swapToday(data, iso, null))} /> : null}
                {s && !done && date <= today && asking !== iso ? <Button label="I did this" variant="secondary" onPress={() => setAsking(iso)} /> : null}
                {asking === iso ? (
                  <View style={{ gap: 6 }}>
                    <T testID="coach-feel-question" style={{ fontWeight: '700' }}>{w.feelQuestion}</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {feels.map(([f, text]) => <Chip key={f} label={text} selected={false} onPress={() => { setAsking(null); update(recordFeel(data, iso, f)); }} />)}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
          {view ? <ThirtyDayView view={view} /> : null}
          <T variant="title">Weekly check-in</T>
          <Choices label={w.weekQuestion} value={weekFeel} onChange={setWeekFeel} options={feels} />
          <TextField label={`${w.weightPrompt} (${data.units.weight})`} keyboardType="decimal-pad" value={weight} onChangeText={v => { setWeight(v); setSaved(false); }} />
          <Button label="Save check-in" variant="secondary" onPress={() => {
            const n = num(weight);
            const kg = n === undefined ? undefined : kgFrom(n, data.units.weight);
            if (kg !== undefined && (kg < coachRules.setup.weightKg.min || kg > coachRules.setup.weightKg.max)) return;
            update(recordWeek(data, week, weekFeel, kg));
            setSaved(true);
          }} />
          {saved ? <T variant="caption">Saved on this phone.</T> : null}
          {trend.length ? (
            <View testID="coach-trend" style={{ gap: 2 }}>
              <T style={{ fontWeight: '700' }}>Your weekly weight (only you see this)</T>
              {trend.map(([wk, kg]) => <T key={wk} variant="caption">Week {wk}: {weightText(kg, data.units.weight)}</T>)}
            </View>
          ) : null}
        </>
      )}
      <RainyDays data={data} update={update} />
      <LinkRow label="Workout library" onPress={() => router.push('/library')} />
      <LinkRow label="Plans (ready-made starting points)" onPress={() => router.push('/plans')} />
      {setup.goal !== 'train_for_event' ? <LinkRow label="Train for an event" onPress={() => router.push('/event-plan')} /> : null}
      <LinkRow label="Change my answers" onPress={onEdit} />
      <LinkRow label="Export my Coach data (file on this phone)" onPress={() => void exportData()} />
      {exportError ? <Notice tone="danger">Could not prepare the file. Please try again.</Notice> : null}
      <LinkRow label="Delete my Coach data" danger onPress={() => Alert.alert('Delete your Coach data?', 'Your answers, weights and check-ins are removed from this phone. This cannot be undone.', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: onDelete },
      ])} />
      <T variant="caption">{w.privacy}</T>
    </View>
  );
}

export default function CoachScreen() {
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const settings = usePublicSettings(true);
  const [data, setData] = useState<CoachData | null>(null);
  const [race, setRace] = useState(false);
  const [editing, setEditing] = useState(false);
  // A goal picked on the Plans screen (21-11 §6) opens the set-up with the goal and length filled in.
  const [preset, setPreset] = useState<ReturnType<typeof takePlan<'goal'>>>();

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    const picked = takePlan('goal');
    if (picked) setPreset(picked);
    void Promise.all([loadCoach(user), raceTakesPriority(user, dateOf(todayTT())).catch(() => false)]).then(([stored, r]) => {
      if (!active) return;
      const next = advance(stored);
      setData(next);
      setRace(r);
      if (next !== stored) void saveCoach(user, next);
    });
    return () => { active = false; };
  }, [user]));
  const update = (next: CoachData) => { setData(next); void saveCoach(user, next); };

  let body;
  // Each stage opens at the top: the plan used to keep the set-up form's scroll position and open at its bottom
  // (emulator run 50824541482), hiding the week and today's session.
  let stage = 'plan';
  if (coachOff(settings)) body = <Notice tone="info">Coach is switched off at the moment.</Notice>;
  else if (!data) body = <T variant="muted">Loading…</T>;
  else if (data.caveat?.version !== w.caveatVersion) {
    stage = 'first';
    body = <FirstOpen onAccept={() => update({ ...data, caveat: { version: w.caveatVersion, at: new Date().toISOString() } })} />;
  }
  else if (race) body = <><Caveat /><Notice tone="info">{w.racePriority}</Notice></>;
  else if (!data.setup || editing || preset || data.state?.status === 'restart') {
    stage = 'setup';
    const initial = preset ? { ...data.setup, goal: preset.goal, programmeDays: preset.programmeDays, days: data.setup?.days ?? preset.days } : data.setup;
    const keep = preset && data.setup ? <LinkRow label="Keep my current plan" onPress={() => setPreset(undefined)} /> : null;
    body = <>{keep}<Setup key={preset?.id ?? 'answers'} initial={initial} units={data.units} restart={data.state?.status === 'restart'} onDone={(setup, units) => {
      setEditing(false);
      setPreset(undefined);
      update(beginPlan({ ...data, units }, setup));
    }} /></>;
  } else {
    stage = data.state?.status === 'paused' ? 'paused' : 'plan';
    body = <><SeasonCard data={data} update={update} overrides={settings?.['coach.season_overrides']} /><Plan data={data} update={update} onEdit={() => setEditing(true)} onDelete={() => {
      void clearCoach(user);
      setData(emptyCoach());
    }} /></>;
  }
  return <Screen key={stage} testID="coach"><Feature id="coach" title="Coach">{body}</Feature></Screen>;
}
