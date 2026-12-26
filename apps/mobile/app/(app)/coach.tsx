import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import {
  ageBands, coachRules, dateOf, day, needsDoctorTick, sessionWorkout, setupNotes, strengthFor, swapOptions, thirtyDays, weightTarget,
  blockStarts, parseSeasonOverrides, type CoachGoal, type CoachSetup, type Feel, type LevelAnswer, type Note, type Pace,
} from '@runlime/shared/training';
import { CoachFirstOpen, Tick } from '@/components/CoachFirstOpen';
import { Feature } from '@/components/Feature';
import { PainPause } from '@/components/PainPause';
import { FocusWeek, JourneyLinks, MilestoneOffer } from '@/components/Journey';
import { OldRacePlans, RaceNote } from '@/components/RacePlanNotes';
import { SeasonCard } from '@/components/SeasonCard';
import { RainyDays, WeatherSwap } from '@/components/WeatherSwap';
import { Stepper } from '@/components/Stepper';
import { StartGate } from '@/components/StartGate';
import { coachFailure, type CoachFailure } from '@/lib/workoutStart';
import { Button, Chip, LinkRow, Notice, Screen, Segmented, T, TextField } from '@/components/ui';
import {
  acceptCaveat, actualDays, advance, allOutings, answerOffer, asksLevel, beginPlan, caveatAccepted, coachDays, eventStage, clearCoach, coachOff, cmFrom, emptyCoach, exportText, kgFrom, latestKg, loadCoach, plannedDays, raceDone, ranOn, recordFeel,
  recordWeek, painPaused, saveCoach, saveFrom, sessionFor, swapToday, thisWeek, todayTT, watchCoach, weekOf, weightText, type CoachData, type CoachUpdate,
} from '@/lib/coachStore';
import { useRainForecast } from '@/lib/useRainForecast';
import { forgetRain } from '@/lib/coachWeather';
import { exportFile, shareAndDrop } from '@/lib/exportFile';
import { chooseWorkout } from '@/lib/guided';
import { checkJourney, nudgeDue } from '@/lib/coachJourney';
import { chooseRace, takeNext, takePlan, type NextStart } from '@/lib/planPreset';
import { phoneRuns } from '@/lib/useCoach';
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

const Caveat = () => <T variant="caption" testID="coach-caveat-line">{w.everyScreen}</T>;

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

function Plan({ data, update, onEdit, onDelete }: { data: CoachData; update: CoachUpdate; onEdit: () => void; onDelete: () => void }) {
  const router = useRouter();
  const user = useSession().session?.user.id ?? '';
  const today = todayTT();
  const plan = thisWeek(data, today)!;
  const setup = data.setup!;
  // 21-16 §2: today's forecast (rough location only); offline → none, the manual button stays.
  const hourly = useRainForecast(data);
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
  // Every goal: what was done this week, with circuits and cross-training (21-11 §7).
  const runs = phoneRuns();
  const done = actualDays(data, runs, today);
  const doneMinutes = Math.round(done.filter((x) => { const d = day.parse(x.date); return d >= plan.from && d < plan.from + 7; }).reduce((t, x) => t + x.minutes, 0));
  // Keep it going: one light check-in a month (with the block review), and the 3-week nudge.
  const monthly = setup.goal === 'maintenance';
  const checkIn = !monthly || week === 1 || blockStarts(week);
  const nudge = monthly && nudgeDue(data, allOutings(data, runs, today), today);
  const view = showKcal ? thirtyDays(today, plannedDays(data, today), done, kgNow ?? coachRules.calories.defaultKg, dateOf, (d) => day.parse(d)) : undefined;
  const byDay = new Map(plan.sessions.map(s => [s.day, s]));
  // 21-11 §5: while a race plan runs, its sessions lead; the goal plan's week and weight target stay as information. While it
  // waits for a new race date, the goal plan goes on (owner, 26 Dec 2026).
  const ev = eventStage(data, today);
  // After 14 days off the race plan asks its level question first: until then nothing guided starts here either.
  const asks = asksLevel(data, today);
  const raceLeads = ev === 'active' || asks;
  const trend = Object.entries(data.weights).sort((a, b) => Number(a[0]) - Number(b[0])).slice(-8);

  const exportData = async () => {
    setExportError(false);
    try {
      // Cache folder: never part of the phone's backup. The person chooses where to save it.
      const file = exportFile('runlime-coach.json');
      file.write(exportText(data));
      await shareAndDrop(file, { mimeType: 'application/json', dialogTitle: 'Save your Coach data' });
    } catch {
      setExportError(true);
    }
  };

  return (
    <View testID="coach-plan" style={{ gap: 12 }}>
      <Caveat />
      {painPaused(data) ? (
        <PainPause data={data} update={update} />
      ) : plan.status === 'complete' ? (
        <View testID="coach-complete" style={{ gap: 8 }}>
          <T variant="headline">{coachRules.goals[setup.goal].name}</T>
          <Notice tone="success">{w.programmeEnd}</Notice>
          <Button testID="coach-look-back" label="Look back" onPress={() => router.push({ pathname: '/coach-review', params: { kind: 'six-month' } })} />
          <Button testID="coach-whats-next" label={w.whatsNext} onPress={() => router.push('/whats-next')} />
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
          <T testID="coach-done-week" variant="muted">{doneMinutes} minutes done so far this week</T>
          {nudge ? <Notice tone="info" testID="coach-nudge">{w.nudge}</Notice> : null}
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
              <Notice tone="info">{asks ? w.restart : raceDone(data) ? w.eventAfterLeads : w.eventLeads}</Notice>
              <Button label={raceDone(data) ? w.eventAfterRace : 'Open my race plan'} testID="coach-open-event" onPress={() => router.push('/event-plan')} />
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
                {s && !done && date === today && !swapped ? (
                  <WeatherSwap date={iso} session={{ kind: s.kind, minutes: s.minutes, hard: !!s.hard }} hourly={hourly} data={data}
                    coachDays={coachDays(data, today)} level={Math.min(3, Math.max(1, plan.block)) as 1 | 2 | 3}
                    onPick={(module, level) => openTimer(module, level, iso, true)} />
                ) : null}
                {swaps.map(to => (
                  <Button key={to} testID={`coach-swap-${to}`} variant="secondary" label={to === 'walk' ? w.swapWalk : w.swapWalkRun} onPress={() => update(swapToday(data, iso, to))} />
                ))}
                {swapped && !done ? <Button testID="coach-swap-undo" variant="secondary" label="Undo swap" onPress={() => update(swapToday(data, iso, null))} /> : null}
                {s && !done && date <= today && asking !== iso ? <Button label="I did this" variant="secondary" onPress={() => setAsking(iso)} /> : null}
                {asking === iso ? (
                  <View style={{ gap: 6 }}>
                    <T testID="coach-feel-question" style={{ fontWeight: '700' }}>{w.feelQuestion}</T>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                      {feels.map(([f, text]) => <Chip key={f} label={text} selected={false} onPress={() => { setAsking(null); update(recordFeel(data, iso, f), f); }} />)}
                    </View>
                  </View>
                ) : null}
              </View>
            );
          })}
          {view ? <ThirtyDayView view={view} /> : null}
          {checkIn ? <>
          <T variant="title">{monthly ? 'Light check-in' : 'Weekly check-in'}</T>
          <Choices label={w.weekQuestion} value={weekFeel} onChange={setWeekFeel} options={feels} />
          <TextField label={`${w.weightPrompt} (${data.units.weight})`} keyboardType="decimal-pad" value={weight} onChangeText={v => { setWeight(v); setSaved(false); }} />
          <Button label="Save check-in" variant="secondary" onPress={() => {
            const n = num(weight);
            const kg = n === undefined ? undefined : kgFrom(n, data.units.weight);
            if (kg !== undefined && (kg < coachRules.setup.weightKg.min || kg > coachRules.setup.weightKg.max)) return;
            update(recordWeek(data, week, weekFeel, kg), weekFeel, () => setSaved(true));
          }} />
          {saved ? <T variant="caption">Saved on this phone.</T> : null}
          </> : <T testID="coach-monthly" variant="caption">{w.maintenanceMonthly}</T>}
          {trend.length ? (
            <View testID="coach-trend" style={{ gap: 2 }}>
              <T style={{ fontWeight: '700' }}>Your weekly weight (only you see this)</T>
              {trend.map(([wk, kg]) => <T key={wk} variant="caption">Week {wk}: {weightText(kg, data.units.weight)}</T>)}
            </View>
          ) : null}
        </>
      )}
      <RainyDays user={user} data={data} update={update} />
      <JourneyLinks data={data} />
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
  const router = useRouter();
  const { session } = useSession();
  const user = session?.user.id ?? '';
  const settings = usePublicSettings(true);
  const [data, setData] = useState<CoachData | null>(null);
  // IR12-02: the plan could not be read; `check` reads it again.
  const [failed, setFailed] = useState<CoachFailure>();
  const [tries, setTries] = useState(0);
  const check = () => { setFailed(undefined); setData(null); setTries((n) => n + 1); };
  const [notDeleted, setNotDeleted] = useState(false);
  const [editing, setEditing] = useState(false);
  const overrides = settings?.['coach.season_overrides'];
  // A goal picked on the Plans screen (21-11 §6) opens the set-up with the goal and length filled in.
  const [preset, setPreset] = useState<ReturnType<typeof takePlan<'goal'>>>();
  // "What's next?" (21-11 §7): a new programme, with the health questions asked again.
  const [next, setNext] = useState<NextStart>();

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!user) return;
    const picked = takePlan('goal');
    if (picked) setPreset(picked);
    const start = takeNext();
    if (start) setNext(start);
    void loadCoach(user).then((stored) => {
      if (!active) return;
      const next = checkJourney(advance(stored), phoneRuns(), undefined, parseSeasonOverrides(overrides));
      setFailed(undefined);
      setData(next);
      if (next !== stored) void saveCoach(user, next).catch(() => undefined);
    }).catch((e: unknown) => { if (active) setFailed(coachFailure(e)); });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `tries`: Try again
  }, [user, overrides, tries]));
  // The race check moved or ended the race plan while this screen is open.
  useEffect(() => watchCoach((u) => { if (u === user) setTries((n) => n + 1); }), [user]);
  // A pause that this screen did not know of shows at once.
  const update: CoachUpdate = (next, act, done) => { setData(next); saveFrom(user, next, act, (saved) => setData((now) => (now === next ? saved : now)), done); };

  let body;
  // Each stage opens at the top: the plan used to keep the set-up form's scroll position and open at its bottom
  // (emulator run 50824541482), hiding the week and today's session.
  let stage = 'plan';
  if (coachOff(settings)) body = <Notice tone="info">Coach is switched off at the moment.</Notice>;
  else if (!data || failed) body = <StartGate coach={{ data, failed, update, check }} />;
  else if (!caveatAccepted(data)) {
    stage = 'first';
    body = <CoachFirstOpen onAccept={() => update(acceptCaveat(data))} />;
  }
  else if (data.themed && !editing && !preset && !next) {
    stage = 'focus';
    body = <><Caveat /><MilestoneOffer data={data} update={update} /><FocusWeek data={data} update={update} /><JourneyLinks data={data} /><LinkRow label="Workout library" onPress={() => router.push('/library')} /></>;
  }
  else if (data.setup && !data.start && !editing && !preset && !next) {
    // A focus programme has ended: no plan is running.
    stage = 'next';
    body = <><Caveat />{painPaused(data) ? <PainPause data={data} update={update} /> : null}<MilestoneOffer data={data} update={update} /><Notice tone="success">{w.programmeEnd}</Notice><Button testID="coach-whats-next" label={w.whatsNext} onPress={() => router.push('/whats-next')} /><JourneyLinks data={data} /></>;
  }
  else if (!data.setup || editing || preset || next || data.state?.status === 'restart') {
    stage = 'setup';
    // The latest weight, not the one from months ago, fills in the form.
    const kg = latestKg(data);
    const known = data.setup && { ...data.setup, ...(kg ? { weightKg: kg } : {}) };
    const initial = next ? { ...known, goal: next.goal, readiness: {}, level: next.level }
      : preset ? { ...known, goal: preset.goal, programmeDays: preset.programmeDays, days: data.setup?.days ?? preset.days } : known;
    const keep = (preset || next) && data.setup && data.start ? <LinkRow label="Keep my current plan" onPress={() => { setPreset(undefined); setNext(undefined); }} /> : null;
    body = <>{keep}{next?.carry ? <Notice tone="info">{w.carryNote}</Notice> : null}<Setup key={preset?.id ?? (next ? `next-${next.goal ?? 'new'}` : 'answers')} initial={initial} units={data.units} restart={data.state?.status === 'restart'} onDone={(setup, units) => {
      setEditing(false);
      setPreset(undefined);
      setNext(undefined);
      update(checkJourney(beginPlan({ ...data, units }, setup, undefined, !!next?.carry && setup.level === next.level), phoneRuns()));
    }} /></>;
  } else {
    stage = painPaused(data) ? 'paused' : 'plan';
    body = <><MilestoneOffer data={data} update={update} /><SeasonCard data={data} update={update} overrides={settings?.['coach.season_overrides']} /><Plan data={data} update={update} onEdit={() => setEditing(true)} onDelete={() => {
      // FA-09: "deleted" is shown only once it is true.
      setNotDeleted(false);
      void clearCoach(user).then(() => {
        void forgetRain().catch(() => undefined);
        setData(emptyCoach());
      }, () => setNotDeleted(true));
    }} />{notDeleted ? <Notice tone="danger">Your Coach data could not be deleted. It is still on this phone. Please try again.</Notice> : null}</>;
  }
  if (data && !failed && stage !== 'first' && !coachOff(settings)) body = <><RaceNote data={data} update={update} /><OldRacePlans user={user} data={data} onMove={(x) => { chooseRace(x); router.push('/event-plan'); }} />{body}</>;
  return <Screen key={stage} testID="coach"><Feature id="coach" title="Coach">{body}</Feature></Screen>;
}
