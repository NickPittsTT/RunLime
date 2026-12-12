import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { RefreshControl } from 'react-native';
import { PhotoGrid } from '@/components/PhotoGrid';
import { Button, Notice, Screen, T } from '@/components/ui';
import { loadFeed, type PhotoCard } from '@/lib/photos';

/** Following feed (6.7): your photos and photos from people you follow, newest first. */
export default function PhotoFeedScreen() {
  const router = useRouter();
  const [photos, setPhotos] = useState<PhotoCard[] | null>(null);
  const [error, setError] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    const r = await loadFeed();
    if (r.ok) {
      setPhotos(r.data);
      setError(undefined);
    } else setError(r.message);
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );
  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            void load().finally(() => setRefreshing(false));
          }}
        />
      }
    >
      <T variant="muted">Your photos and photos from people you follow.</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {photos === null && !error ? <T variant="muted">Loading…</T> : null}
      {photos?.length === 0 ? <T variant="muted">Nothing here yet. Follow runners, or post a photo from a race you checked in at.</T> : null}
      {photos?.length ? <PhotoGrid photos={photos} /> : null}
      <Button label="Post a photo" variant="secondary" onPress={() => router.push('/photos/new')} />
    </Screen>
  );
}
