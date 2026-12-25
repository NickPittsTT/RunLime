import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Feature } from '@/components/Feature';
import { NewRaceAlerts } from '@/components/NewRaceAlerts';
import { Button, Notice, Screen, T } from '@/components/ui';
import { NOTIFICATION_TYPES, fetchNotificationSettings, saveNotificationSettings, type NotificationSettings } from '@/lib/notifications';
import { openRaceNoticeSettings, openSystemSettings, syncPushRegistration, type PushStatus } from '@/lib/push';
import { useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';

/** Turn each notification type on or off (in-app inbox and, once allowed, push). */
export default function NotificationSettingsScreen() {
  const { c, radius, minTouchTarget } = useTheme();
  const { profile } = useSession();
  const [s, setS] = useState<NotificationSettings | null>(); // null = could not be loaded
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'danger' | 'success'; text: string }>();
  const router = useRouter();
  const [push, setPush] = useState<PushStatus | null>(null);
  // "On" means allowed AND this phone is registered to the account (registering it now if needed), not just allowed.
  const refreshPush = useCallback(() => {
    setPush(null);
    void syncPushRegistration().then(setPush);
  }, []);
  useFocusEffect(refreshPush);
  const load = useCallback(() => void fetchNotificationSettings().then(setS), []);
  useEffect(load, [load]);
  if (s === undefined || !profile) {
    return (
      <Screen>
        <T variant="muted">Loading…</T>
      </Screen>
    );
  }
  return (
    <Screen>
      <View style={{ gap: 6, padding: 12, borderRadius: radius.md, backgroundColor: c.surface }}>
        <T style={{ fontWeight: '700' }}>Phone notifications: {push === 'on' ? 'On' : push === null ? '…' : 'Off'}</T>
        {push === 'off' ? <Button label="Turn on phone notifications" variant="secondary" onPress={() => router.push('/notifications-explainer')} /> : null}
        {push === 'unavailable' ? (
          <>
            <T variant="caption">This phone couldn&apos;t be connected for phone notifications. Check your internet connection and try again.</T>
            <Button label="Try again" variant="secondary" onPress={refreshPush} />
          </>
        ) : null}
        {push === 'denied' ? (
          <>
            <T variant="caption">They&apos;re turned off for RunLime in your phone&apos;s settings.</T>
            <Button label="Open phone settings" variant="secondary" onPress={openSystemSettings} />
          </>
        ) : null}
        {push === 'on' && Platform.OS === 'android' ? (
          <>
            <T variant="caption">Not on your lock screen? Your phone keeps its own switches for RunLime&apos;s “Race updates”. Open them, and allow the lock screen there.</T>
            <Button testID="lock-screen-settings" label="Lock screen, banner and sound" variant="secondary" onPress={() => void openRaceNoticeSettings()} />
          </>
        ) : null}
        <T variant="caption">The bell inbox always shows everything, whether phone notifications are on or not.</T>
      </View>
      <Feature id="smart_alerts" title="New-race alerts"><NewRaceAlerts /></Feature>
      <T variant="title">Other notifications</T>
      {s === null ? (
        <Notice tone="danger" testID="settings-failed">
          <T>Could not load your notification choices. They have not changed.</T>
          <Button label="Try again" variant="secondary" onPress={() => { setS(undefined); load(); }} />
        </Notice>
      ) : <>
      <T variant="muted">Choose what RunLime tells you about, then press Save. Notices that we removed your photo are always sent.</T>
      {NOTIFICATION_TYPES.map((t) => (
        <Pressable
          key={t.key}
          accessibilityRole="switch"
          accessibilityState={{ checked: s[t.key] }}
          accessibilityLabel={t.label}
          accessibilityHint={t.help}
          onPress={() => setS({ ...s, [t.key]: !s[t.key] })}
          style={{ minHeight: minTouchTarget, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, borderWidth: 1, borderColor: c.border }}
        >
          <View style={{ flex: 1 }}>
            <T style={{ fontWeight: '700' }}>{t.label}</T>
            <T variant="caption">{t.help}</T>
          </View>
          <T style={{ fontWeight: '800', color: s[t.key] ? c.leaf : c.inkMuted }}>{s[t.key] ? 'On' : 'Off'}</T>
        </Pressable>
      ))}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      <Button
        label="Save"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          const err = await saveNotificationSettings(profile.id, s);
          setBusy(false);
          setMessage(err ? { tone: 'danger', text: 'Could not save. Please try again.' } : { tone: 'success', text: 'Saved.' });
        }}
      />
      </>}
    </Screen>
  );
}
