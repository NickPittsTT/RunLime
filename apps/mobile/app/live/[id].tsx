import { Stack, useRouter } from 'expo-router';
import { Button, Notice, Screen } from '@/components/ui';

/** A live-position link from build 11 or before. Q26 (owner, 25 Dec 2026): followers can no longer see a live position. */
export default function LiveLink() {
  const router = useRouter();
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Live position' }} />
      <Notice tone="info">RunLime no longer shares a live position with followers. In an emergency, the runner can send you an emergency link, which opens in your web browser.</Notice>
      <Button label="Go to RunLime" onPress={() => router.replace('/')} />
    </Screen>
  );
}
