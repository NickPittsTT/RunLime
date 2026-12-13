import { Linking } from 'react-native';
import { LinkRow, Notice, Screen, T } from '@/components/ui';
import { MANAGE_SUBSCRIPTION_URL, usePremiumEnabled } from '@/lib/premium';

/** Slice 6.24: Premium screen behind `premium.enabled` (off for the pilot). No payments or prices in this version. */
export default function PremiumScreen() {
  const enabled = usePremiumEnabled();
  if (!enabled) {
    return (
      <Screen>
        <Notice tone="info">Every feature is free during the pilot. There is nothing to buy.</Notice>
      </Screen>
    );
  }
  return (
    <Screen>
      <T variant="headline">RunLime Premium</T>
      <T>Premium isn’t on sale in this version of the app. No payment is taken.</T>
      <LinkRow label="Manage or cancel subscription" onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTION_URL)} />
    </Screen>
  );
}
