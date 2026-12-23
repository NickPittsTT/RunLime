import { MANAGE_SUBSCRIPTION_URL, usePremiumEnabled } from '@/lib/premium';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Switch, View } from 'react-native';
import { LinkRow, Screen, T } from '@/components/ui';
import { useOpenSurvey } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';
import { setUsageCountsOn, usageCountsOn } from '@/lib/usage';

/** Slice 6.14: every setting on one screen in sections, instead of separate side-menu entries. */
export default function SettingsScreen() {
  const router = useRouter();
  const premium = usePremiumEnabled();
  const { minTouchTarget } = useTheme();
  const surveyOpen = useOpenSurvey();
  const [usageOn, setUsageOn] = useState<boolean | null>(null);
  useEffect(() => {
    void usageCountsOn().then(setUsageOn);
  }, []);
  return (
    <Screen testID="settings">
      <T variant="title">Account</T>
      <LinkRow label="Edit profile & privacy" onPress={() => router.push('/edit-profile')} />
      <LinkRow label="Your areas and distances" onPress={() => router.push({ pathname: '/onboarding', params: { edit: '1' } })} />
      <LinkRow label="Emergency contacts" onPress={() => router.push('/emergency-contact')} />
      <T variant="title">Notifications</T>
      <LinkRow label="Notification settings" onPress={() => router.push('/notification-settings')} />
      <T variant="title">Your data</T>
      {premium && <LinkRow label="Manage or cancel subscription" onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTION_URL)} />}
      <LinkRow label="Download your data" onPress={() => router.push('/your-data')} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: minTouchTarget }}>
        <T style={{ flex: 1, fontWeight: '700' }}>Share usage counts</T>
        <Switch
          accessibilityLabel="Share usage counts"
          value={usageOn ?? true}
          disabled={usageOn === null}
          onValueChange={(v) => {
            setUsageOn(v);
            void setUsageCountsOn(v);
          }}
        />
      </View>
      <T variant="caption">
        Daily totals of which screens and features are used, to help us improve RunLime. Nothing says who you are: no name, account, phone id or location is sent with them.
      </T>
      <LinkRow label="Delete account" danger onPress={() => router.push('/delete-account')} />
      <T variant="title">Help</T>
      <LinkRow label="Send feedback" onPress={() => router.push('/feedback')} />
      {surveyOpen ? <LinkRow label="Pilot survey" onPress={() => router.push('/survey')} /> : null}
      <LinkRow label="Contact support" onPress={() => router.push('/support')} />
      <LinkRow label="Pilot notice" onPress={() => router.push('/pilot-notice-view')} />
      <LinkRow label="Help & legal" onPress={() => router.push('/legal')} />
      <LinkRow label="Report a safety concern" onPress={() => router.push({ pathname: '/report', params: { kind: 'general' } })} />
    </Screen>
  );
}
