import { coachRules } from '@runlime/shared/training';
import { Linking, Pressable, Text } from 'react-native';
import { useTheme } from '@/lib/theme';

const NUMBERS = coachRules.emergency;

/** One number to call. Opens the phone's dialler with it filled in; RunLime never calls. */
export function EmergencyCall({ label, number }: { label: string; number: string }) {
  const { c, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${number}`}
      accessibilityHint="Opens your phone's dialler with this number. You press call."
      onPress={() => void Linking.openURL(`tel:${number.replace(/[^\d+]/g, '')}`).catch(() => undefined)}
      style={({ pressed }) => ({ minHeight: 64, borderRadius: radius.md, backgroundColor: c.danger, opacity: pressed ? 0.85 : 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, gap: 12 })}
    >
      <Text style={{ color: c.onDanger, fontSize: 18, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: c.onDanger, fontSize: 26, fontWeight: '800' }}>{number}</Text>
    </Pressable>
  );
}

/** Ambulance, police, and fire or backup ambulance (D-9). */
export function EmergencyNumbers() {
  return (
    <>
      <EmergencyCall label="Ambulance" number={NUMBERS.ambulance} />
      <EmergencyCall label="Police" number={NUMBERS.police} />
      <EmergencyCall label="Fire, or backup ambulance" number={NUMBERS.fire} />
    </>
  );
}
