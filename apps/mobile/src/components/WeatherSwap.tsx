import { indoorSwaps, rainSwaps, weatherAlert, weatherBanner, type Hourly, type SwapSession } from '@runlime/shared/training';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Notice, T } from '@/components/ui';
import { backgroundReadingOn, trainHourOf } from '@/lib/coachRain';
import type { CoachData } from '@/lib/coachStore';

/**
 * Today's session when rain or lightning is forecast (owner messages 2026-12-21-16 §2, 21-17; race-plan days too: 21-18
 * W-2): the message, the safety note and up to two indoor options. Without an alert, June to December: the manual
 * "Raining?" button. The person always chooses; nothing is swapped on its own.
 */
export function WeatherSwap({ date, session, hourly, data, coachDays, level, onPick }: {
  date: string; session: SwapSession; hourly: Hourly | null; data: CoachData; coachDays: number; level: 1 | 2 | 3;
  onPick: (module: string, level: number) => void;
}) {
  const alert = hourly ? weatherAlert(hourly, date, trainHourOf(data)) : null;
  const options = indoorSwaps(session, { coachDays, treadmill: data.weather.treadmill === true, thunder: alert?.kind === 'thunder', level });
  if (!alert) {
    const o = rainSwaps({ session: session.kind === 'walk_run' ? 'run' : session.kind }, date, { coachDays }).length ? options[0] : undefined;
    return o ? <Button testID="coach-rain-swap" variant="secondary" label={`Raining? Do this indoors: ${o.module.name}`} onPress={() => onPick(o.module.id, o.level)} /> : null;
  }
  const b = weatherBanner(alert);
  return (
    <View testID={alert.kind === 'thunder' ? 'coach-weather-thunder' : 'coach-weather-rain'} style={{ gap: 6 }}>
      <Notice tone={b.firm ? 'danger' : 'info'} testID="coach-weather-banner">{b.text}</Notice>
      {b.safety ? <T variant="caption" testID="coach-weather-safety">{b.safety}</T> : null}
      {options.slice(0, 2).map((o, k) => (
        <Button key={o.module.id} testID={`coach-weather-swap-${k}`} variant="secondary" label={`Indoors: ${o.module.name} (${o.minutes} min)`} onPress={() => onPick(o.module.id, o.level)} />
      ))}
    </View>
  );
}

function Choices<V extends string>({ label, options, value, onChange, testID }: { label: string; options: [V, string][]; value: V | undefined; onChange: (v: V) => void; testID: string }) {
  return (
    <View style={{ gap: 6 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <T style={{ fontWeight: '700' }}>{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, text]) => <Chip key={v} testID={`${testID}-${v}`} label={text} selected={value === v} onPress={() => onChange(v)} />)}
      </View>
    </View>
  );
}
const TRAIN_TIMES: [NonNullable<CoachData['weather']['trainTime']>, string][] = [['early', 'Early morning'], ['midday', 'Midday'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];

/** Rainy days (21-16 §2, 21-17 disposition 1): optional answers, changeable any time; on this phone only. */
export function RainyDays({ user, data, update }: { user: string; data: CoachData; update: (d: CoachData) => void }) {
  const wx = data.weather;
  const set = (next: Partial<CoachData['weather']>) => update({ ...data, weather: { ...wx, ...next } });
  // MR7-09: say how tomorrow's notice gets scheduled on this phone.
  const [background, setBackground] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void backgroundReadingOn(user).then((on) => { if (active) setBackground(on); });
    return () => { active = false; };
  }, [user]);
  return (
    <View testID="coach-rainy-days" style={{ gap: 8 }}>
      <T variant="title">Rainy days</T>
      <T variant="muted">When rain or lightning is forecast for a training day, Coach offers an indoor option. You choose; nothing changes on its own.</T>
      <Choices testID="coach-treadmill" label="Do you have a treadmill or gym access?" value={wx.treadmill === undefined ? undefined : wx.treadmill ? 'yes' : 'no'}
        onChange={(v) => set({ treadmill: v === 'yes' })} options={[['yes', 'Yes'], ['no', 'No']]} />
      <Choices testID="coach-train-time" label="When do you usually train? (optional)" value={wx.trainTime} onChange={(v) => set({ trainTime: v })} options={TRAIN_TIMES} />
      <Choices testID="coach-rain-alerts" label="Morning rain alert on training days" value={wx.alerts ? 'on' : 'off'}
        onChange={(v) => set({ alerts: v === 'on' })} options={[['on', 'On'], ['off', 'Off']]} />
      {wx.alerts && background !== undefined ? (
        <T variant="caption" testID="coach-rain-how">
          {background
            ? 'While daily steps are on, RunLime also checks the forecast in the background on training mornings.'
            : 'Opening the app schedules tomorrow’s rain notice.'}
        </T>
      ) : null}
      <T variant="caption">To check the forecast, RunLime sends the weather service a rough location (about 5 km): your phone&apos;s last known position if you already allow location, otherwise your home area. Nothing is stored on RunLime&apos;s servers.</T>
    </View>
  );
}
