import { localDateKey, todayKey } from '@runlime/shared/events';
import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { EmergencyButton } from '@/components/EmergencyButton';
import { LinkRow, T } from '@/components/ui';
import { loadRaceEmergency, type RaceEmergency as Details } from '@/lib/emergency';
import { useTheme } from '@/lib/theme';

/** 21-12: on race day the race page shows the medical tent and emergency contact (if the organiser added them) and the
 *  Emergency button. Visitors without an account see the details; the button is for signed-in runners. */
export function RaceEmergency({ event, guest }: { event: { id: string; status: string; starts_at: string; timezone: string }; guest: boolean }) {
  const { c, radius, spacing } = useTheme();
  const [now] = useState(Date.now);
  const start = Date.parse(event.starts_at);
  const today = event.status !== 'cancelled' && (todayKey(event.timezone, new Date(now)) === localDateKey(event.starts_at, event.timezone) || (now >= start && now < start + 12 * 3600_000));
  const [details, setDetails] = useState<Details | null>(null);
  useEffect(() => {
    if (!today) return;
    let on = true;
    void loadRaceEmergency(event.id).then((d) => {
      if (on) setDetails(d);
    });
    return () => {
      on = false;
    };
  }, [event.id, today]);
  if (!today) return null;
  return (
    <>
      {details ? (
        <View testID="race-day-emergency" style={{ borderWidth: 2, borderColor: c.danger, borderRadius: radius.lg, padding: spacing.md, gap: 6 }}>
          <T variant="title">Race-day emergency</T>
          {details.medical_tent ? <T>{`Medical tent: ${details.medical_tent}`}</T> : null}
          {details.contact_phone ? (
            <LinkRow label={`${details.contact_name ?? 'Race emergency contact'}: ${details.contact_phone}`} onPress={() => void Linking.openURL(`tel:${details.contact_phone!.replace(/[^\d+]/g, '')}`)} />
          ) : null}
        </View>
      ) : null}
      {guest ? null : <EmergencyButton eventId={event.id} />}
    </>
  );
}
