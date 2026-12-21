import { liveId } from '@runlime/shared/community';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Button, Notice, Screen, T } from '@/components/ui';
import { useSession } from '@/state/session';

/**
 * MR7-12: a live-position link (https://<site>/live/<id>, Android App Links, or runlime://live/<id> from the website's
 * "Open app" button). The live screen asks the server, which answers only the followers the runner chose.
 */
export default function LiveLink() {
  const id = liveId(useLocalSearchParams<{ id: string }>().id);
  const router = useRouter();
  const { status } = useSession();
  useEffect(() => {
    if (status === 'needsProfile') return router.replace('/complete-profile');
    if (status !== 'ready' || !id) return;
    router.replace('/'); // so Back goes to the race calendar, not out of the app
    router.push({ pathname: '/live', params: { id } });
  }, [router, id, status]);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Live position' }} />
      {!id ? <Notice tone="danger">This link is not complete. Ask for it to be sent again.</Notice>
        : status === 'signedOut' ? <Notice>Sign in, then tap the link again. Only the followers the runner chose can see the position.</Notice>
        : <T variant="muted">Opening the live position…</T>}
      {!id || status === 'signedOut' ? <Button label={status === 'signedOut' ? 'Sign in' : 'Go to RunLime'} onPress={() => router.replace('/')} /> : null}
    </Screen>
  );
}
