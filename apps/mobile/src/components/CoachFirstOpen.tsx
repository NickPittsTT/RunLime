import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { coachRules } from '@runlime/shared/training';
import { useTheme } from '@/lib/theme';
import { Button, T } from './ui';

const w = coachRules.wording;

export function Tick({ label, checked, onPress, testID }: { label: string; checked: boolean; onPress: () => void; testID: string }) {
  const { c, minTouchTarget } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} onPress={onPress}
      style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: minTouchTarget }}>
      <View style={{ width: 24, height: 24, marginTop: 2, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: checked ? c.leaf : 'transparent' }} />
      <T style={{ flex: 1, fontWeight: '700' }}>{label}</T>
    </Pressable>
  );
}

/**
 * The Coach safety notice. Since build 12 the menu opens the library, Plans and Train for an event directly (Q17), so each
 * of them shows this first to someone who has not accepted it.
 */
export function CoachFirstOpen({ onAccept }: { onAccept: () => void }) {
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
