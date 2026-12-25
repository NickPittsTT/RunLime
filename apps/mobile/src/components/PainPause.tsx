import { useState } from 'react';
import { Alert, View } from 'react-native';
import { coachRules, type Feel } from '@runlime/shared/training';
import { Button, Chip, Notice, T } from '@/components/ui';
import { type CoachData, type CoachUpdate } from '@/lib/coachStore';

/** FA-01: one pause after "Pain or unwell", shown the same way on every plan. Only this button starts guidance again. */
const w = coachRules.wording;
export function PainPause({ data, update }: { data: CoachData; update: CoachUpdate }) {
  const back = data.state?.status === 'paused' ? ' Coach restarts one week back.' : '';
  return (
    <View testID="pain-pause" style={{ gap: 8 }}>
      <Notice tone="danger">{w.pain}</Notice>
      <T>{w.paused}</T>
      <Button label="Resume Coach" variant="secondary" onPress={() => Alert.alert('Resume Coach?', `Only resume when you feel well.${back}`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Resume', onPress: () => update(data, { resume: data.pain.n }) },
      ])} />
    </View>
  );
}

/** BR-4: beside every start button the pause holds; the notice itself may be out of view. */
export const PausedHere = ({ where }: { where: string }) => (
  <T variant="caption" testID="paused-here">{`Paused because you felt pain or unwell. To start again, press Resume Coach ${where}.`}</T>
);

const feels = Object.entries(w.feelOptions) as [Feel, string][];
/** "Mark as done" always asks how it felt, so pain can be reported from every plan. */
export function DoneAndFeel({ testID, onDone }: { testID: string; onDone: (f: Feel) => void }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button testID={testID} variant="secondary" label="Mark as done" onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontWeight: '700' }}>{w.feelQuestion}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {feels.map(([f, text]) => <Chip key={f} testID={`${testID}-${f}`} label={text} selected={false} onPress={() => { setAsking(false); onDone(f); }} />)}
      </View>
    </View>
  );
}
