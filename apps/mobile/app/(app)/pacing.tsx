import { formatDuration, formatPace, paceCalc, parseClock, PACE_PRESETS_KM } from '@runlime/shared/runs';
import { useState } from 'react';
import { View } from 'react-native';
import { Chip, Notice, Screen, Segmented, T, TextField } from '@/components/ui';

type Solve = 'pace' | 'time' | 'distance';
const PRESET_LABEL: Record<number, string> = { 5: '5K', 10: '10K', 15: '15K', 21.0975: 'Half', 42.195: 'Marathon' };

/** Slice 6.19: pacing calculator. Any two of distance, finish time and pace give the third, with km splits. Offline. */
export default function PacingScreen() {
  const [solve, setSolve] = useState<Solve>('pace');
  const [distance, setDistance] = useState('5');
  const [time, setTime] = useState('30:00');
  const [pace, setPace] = useState('6:00');

  const d = Number(distance.replace(',', '.'));
  const input = {
    distanceKm: solve === 'distance' ? null : Number.isFinite(d) && d > 0 ? d : null,
    timeS: solve === 'time' ? null : parseClock(time),
    paceS: solve === 'pace' ? null : parseClock(pace),
  };
  const r = paceCalc(input);

  return (
    <Screen testID="pacing">
      <Segmented
        label="Work out"
        options={[
          { value: 'pace', label: 'Pace' },
          { value: 'time', label: 'Finish time' },
          { value: 'distance', label: 'Distance' },
        ]}
        value={solve}
        onChange={setSolve}
        stretch
      />
      {solve !== 'distance' ? (
        <>
          <TextField label="Distance (km)" keyboardType="decimal-pad" value={distance} onChangeText={setDistance} testID="pace-distance" />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {PACE_PRESETS_KM.map((k) => (
              <Chip key={k} label={PRESET_LABEL[k] ?? `${k} km`} selected={d === k} onPress={() => setDistance(String(k))} />
            ))}
          </View>
        </>
      ) : null}
      {solve !== 'time' ? <TextField label="Finish time (h:mm:ss or mm:ss)" value={time} onChangeText={setTime} testID="pace-time" /> : null}
      {solve !== 'pace' ? <TextField label="Pace per km (m:ss)" value={pace} onChangeText={setPace} testID="pace-pace" /> : null}

      {r ? (
        <View testID="pace-result" style={{ gap: 4 }}>
          <T variant="title">
            {solve === 'pace' ? `${formatPace(r.paceS)} /km` : solve === 'time' ? formatDuration(r.timeS) : `${r.distanceKm.toFixed(2)} km`}
          </T>
          <T variant="muted">{`${r.distanceKm.toFixed(2)} km in ${formatDuration(r.timeS)} at ${formatPace(r.paceS)} /km`}</T>
          <T variant="title">Km splits</T>
          {r.splits.map((s) => (
            <View key={s.km} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T>{s.finish ? `Finish (${s.km} km)` : `Km ${s.km}`}</T>
              <T style={{ fontWeight: '700' }}>{formatDuration(s.atS)}</T>
            </View>
          ))}
          {r.shownKm ? <T variant="caption" testID="pace-rows-note">{`Showing the first ${r.shownKm} km`}</T> : null}
        </View>
      ) : (
        <Notice tone="info">Enter two of the three: distance, finish time and pace.</Notice>
      )}
      <T variant="caption">Even pace the whole way. Works without a connection. Heat and hills slow everyone down.</T>
    </Screen>
  );
}
