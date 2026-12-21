import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { RacePhotoGroups } from '@/components/PhotoGrid';
import { Button, T } from '@/components/ui';
import { loadProfilePhotos, type PhotoCard } from '@/lib/photos';

/** Profile (6.7): a person's race photos, grouped by race; shown only when their account privacy allows. */
export function ProfilePhotos({ userId, isMe }: { userId: string; isMe: boolean }) {
  const router = useRouter();
  const [photos, setPhotos] = useState<PhotoCard[] | null>(null);
  useFocusEffect(
    useCallback(() => {
      let active = true;
      void loadProfilePhotos(userId).then((r) => active && r.ok && setPhotos(r.data.visible ? r.data.photos : null));
      return () => {
        active = false;
      };
    }, [userId]),
  );
  if (photos === null) return null;
  return (
    <View testID="profile-photos" style={{ gap: 8 }}>
      <T variant="title">Race photos</T>
      {photos.length === 0 ? <T variant="muted">{isMe ? 'You have not posted any photos yet.' : 'No photos yet.'}</T> : <RacePhotoGroups photos={photos} />}
      {isMe ? <Button label="Share a race photo" variant="secondary" onPress={() => router.push('/photos/new')} /> : null}
    </View>
  );
}
