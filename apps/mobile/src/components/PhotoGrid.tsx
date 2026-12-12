import { useRouter } from 'expo-router';
import { Image, Pressable, View } from 'react-native';
import { T } from '@/components/ui';
import { type PhotoCard } from '@/lib/photos';
import { useSignedUri } from '@/lib/profilePhoto';
import { useTheme } from '@/lib/theme';

function Thumb({ p }: { p: PhotoCard }) {
  const router = useRouter();
  const { c, radius } = useTheme();
  const uri = useSignedUri('photos', p.thumb_path);
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo by ${p.name}${p.caption ? `: ${p.caption}` : ''}${p.hidden ? ', hidden until reviewed' : ''}`}
      onPress={() => router.push({ pathname: '/photos/[id]', params: { id: p.id } })}
      style={{ width: '32%', aspectRatio: 1, borderRadius: radius.sm, overflow: 'hidden', backgroundColor: c.surface }}
    >
      {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : null}
      {p.hidden ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: c.danger, padding: 2 }}>
          <T variant="caption" style={{ color: '#fff', textAlign: 'center' }}>
            Hidden
          </T>
        </View>
      ) : null}
    </Pressable>
  );
}

/** Three-across grid of photo thumbnails; tapping opens the photo. */
export function PhotoGrid({ photos }: { photos: PhotoCard[] }) {
  return (
    <View testID="photo-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 6 }}>
      {photos.map((p) => (
        <Thumb key={p.id} p={p} />
      ))}
    </View>
  );
}
