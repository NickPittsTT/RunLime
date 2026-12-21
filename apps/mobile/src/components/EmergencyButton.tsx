import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, Vibration, View } from 'react-native';
import { T } from '@/components/ui';
import { useTheme } from '@/lib/theme';

export const HOLD_MS = 1000;

/** 21-12: press AND HOLD to open the Emergency screen, so a tap in a pocket does nothing. Never calls anyone itself. */
export function EmergencyButton({ eventId }: { eventId?: string }) {
  const router = useRouter();
  const { c, radius, fontSize } = useTheme();
  const [hint, setHint] = useState(false);
  const open = () => {
    setHint(false);
    Vibration.vibrate(60);
    router.push(eventId ? { pathname: '/emergency', params: { id: eventId } } : '/emergency');
  };
  return (
    <View style={{ gap: 4 }}>
      <Pressable
        testID="emergency-button"
        accessibilityRole="button"
        accessibilityLabel="Emergency"
        accessibilityHint="Press and hold for one second to open emergency numbers and your location"
        // TalkBack and VoiceOver: a deliberate double tap opens it, because holding is hard with a screen reader.
        accessibilityActions={[{ name: 'activate', label: 'Open emergency numbers' }]}
        onAccessibilityAction={open}
        delayLongPress={HOLD_MS}
        onLongPress={open}
        onPress={() => setHint(true)}
        style={({ pressed }) => ({ minHeight: 52, borderRadius: radius.md, borderWidth: 2, borderColor: c.danger, backgroundColor: pressed ? c.danger : c.background, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 })}
      >
        {({ pressed }) => (
          <>
            <Ionicons name="medkit" size={22} color={pressed ? c.onDanger : c.danger} />
            <Text style={{ color: pressed ? c.onDanger : c.danger, fontSize: fontSize.body, fontWeight: '800' }}>{pressed ? 'Keep holding…' : 'Emergency (press and hold)'}</Text>
          </>
        )}
      </Pressable>
      {hint ? <T variant="caption" accessibilityLiveRegion="polite">Hold the button for one second to open it.</T> : null}
    </View>
  );
}
