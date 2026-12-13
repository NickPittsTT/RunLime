import { useRouter } from 'expo-router';
import { LinkRow, Screen, T } from '@/components/ui';

/** Slice 6.14: every setting on one screen in sections, instead of separate side-menu entries. */
export default function SettingsScreen() {
  const router = useRouter();
  return (
    <Screen testID="settings">
      <T variant="title">Account</T>
      <LinkRow label="Edit profile & privacy" onPress={() => router.push('/edit-profile')} />
      <LinkRow label="Your areas and distances" onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} />
      <LinkRow label="Emergency contact" onPress={() => router.push('/emergency-contact')} />
      <T variant="title">Notifications</T>
      <LinkRow label="Notification settings" onPress={() => router.push('/notification-settings')} />
      <T variant="title">Your data</T>
      <LinkRow label="Download your data" onPress={() => router.push('/your-data')} />
      <LinkRow label="Delete account" danger onPress={() => router.push('/delete-account')} />
      <T variant="title">Help</T>
      <LinkRow label="Contact support" onPress={() => router.push('/support')} />
      <LinkRow label="Pilot notice" onPress={() => router.push('/pilot-notice-view')} />
      <LinkRow label="Help & legal" onPress={() => router.push('/legal')} />
      <LinkRow label="Report a safety concern" onPress={() => router.push({ pathname: '/report', params: { kind: 'general' } })} />
    </Screen>
  );
}
