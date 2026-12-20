import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { PhotoGrid } from '@/components/PhotoGrid';
import { Button, T } from '@/components/ui';
import { loadRaceGallery, type PhotoCard } from '@/lib/photos';

/** Race page (6.7): the race's photo gallery. Runners who checked in can post; everyone signed in sees what privacy allows. */
export function RaceGallery({ eventId, name }: { eventId: string; name: string }) {
  const router = useRouter();
  const [state, setState] = useState<{ canPost: boolean; photos: PhotoCard[] } | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadRaceGallery(eventId).then((r) => active && r.ok && setState({ canPost: r.data.can_post, photos: r.data.photos }));
      return () => {
        active = false;
      };
    }, [eventId]),
  );
  if (!state) return null;
  return (
    <View testID="race-gallery" style={{ gap: 8 }}>
      <T variant="title">Race photos</T>
      {state.photos.length === 0 ? <T variant="muted">No photos from this race yet.</T> : <PhotoGrid photos={state.photos} />}
      {state.canPost ? (
        <Button label="Share your photo from this race" variant="secondary" onPress={() => router.push({ pathname: '/photos/new', params: { eventId, name } })} />
      ) : (
        <T variant="caption">Runners who checked in at this race can share photos here.</T>
      )}
    </View>
  );
}
