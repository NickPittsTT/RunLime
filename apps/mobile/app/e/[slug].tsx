import { raceSlug } from '@runlime/shared/community';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button, Notice, Screen, T } from '@/components/ui';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/state/session';

async function findRace(slug: string): Promise<string | null> {
  const { data, error } = await supabase.from('events').select('id').eq('slug', slug).in('status', ['published', 'postponed', 'cancelled']).maybeSingle();
  if (error) throw error;
  return (data as { id: string } | null)?.id ?? null;
}

/**
 * 21-12: a shared race link (https://<site>/e/<slug>, Android App Links, or runlime://e/<slug> from the website's
 * "Open app" button) opens the app on that race. Without an account it opens the visitors' race page.
 */
export default function SharedRaceLink() {
  const slug = raceSlug(useLocalSearchParams<{ slug: string }>().slug);
  const router = useRouter();
  const { status } = useSession();
  const [failed, setFailed] = useState<'gone' | 'offline' | null>(null);
  const problem = !slug && status !== 'loading' && status !== 'needsProfile' && status !== 'unreachable' ? 'gone' : failed;
  const [tries, setTries] = useState(0);
  useEffect(() => {
    if (status === 'loading') return;
    if (status === 'needsProfile') return router.replace('/complete-profile');
    if (status === 'unreachable') return router.replace('/no-connection');
    if (!slug) return;
    let left = false;
    findRace(slug).then(
      (id) => {
        if (left) return;
        if (!id) return setFailed('gone');
        router.replace('/'); // so Back goes to the race calendar (or the welcome screen), not out of the app
        router.push(status === 'ready' ? { pathname: '/race/[id]', params: { id } } : { pathname: '/browse-race', params: { id } });
      },
      () => {
        if (!left) setFailed('offline');
      },
    );
    return () => {
      left = true;
    };
  }, [router, slug, status, tries]);
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Race' }} />
      {problem ? (
        <>
          <Notice tone="danger">{problem === 'gone' ? 'This race is no longer listed.' : 'Could not open this race. Check your connection.'}</Notice>
          {problem === 'offline' ? <Button label="Try again" variant="secondary" onPress={() => (setFailed(null), setTries(tries + 1))} /> : null}
          <Button label="See all races" onPress={() => router.replace('/')} />
        </>
      ) : (
        <T variant="muted">Opening the race…</T>
      )}
    </Screen>
  );
}
