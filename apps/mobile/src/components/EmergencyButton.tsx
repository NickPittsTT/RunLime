import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useRef } from 'react';
import { Pressable, Text, Vibration } from 'react-native';
import { useTheme } from '@/lib/theme';

/** Two quick taps open the screen once, not twice. */
export const SAME_TAP_MS = 1000;

/**
 * Opens the Emergency screen with one tap, no holding (owner, 23 Dec 2026). Opening it calls nobody and shares nothing,
 * so a tap in a pocket does no harm; calling and sending each need their own tap there.
 */
export function EmergencyButton({ eventId }: { eventId?: string }) {
  const router = useRouter();
  const { c, radius, fontSize } = useTheme();
  const opened = useRef(-Infinity);
  const open = () => {
    const now = Date.now();
    if (Math.abs(now - opened.current) < SAME_TAP_MS) return;
    opened.current = now;
    Vibration.vibrate(60);
    router.push(eventId ? { pathname: '/emergency', params: { id: eventId } } : '/emergency');
  };
  return (
    <Pressable
      testID="emergency-button"
      accessibilityRole="button"
      accessibilityLabel="Emergency"
      accessibilityHint="Opens emergency numbers and your location. It calls nobody."
      onPress={open}
      style={({ pressed }) => ({ minHeight: 52, borderRadius: radius.md, borderWidth: 2, borderColor: c.danger, backgroundColor: pressed ? c.danger : c.background, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 })}
    >
      {({ pressed }) => (
        <>
          <Ionicons name="medkit" size={22} color={pressed ? c.onDanger : c.danger} />
          <Text style={{ color: pressed ? c.onDanger : c.danger, fontSize: fontSize.body, fontWeight: '800' }}>Emergency</Text>
        </>
      )}
    </Pressable>
  );
}
