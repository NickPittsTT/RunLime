import { colors } from '@runlime/ui-tokens';
import { useRouter } from 'expo-router';
import { Image, Pressable, Text, View } from 'react-native';
import { T, TextButton } from '@/components/ui';
import { groupPhotosByRace, raceDay } from '@/lib/photoGroups';
import { type PhotoCard } from '@/lib/photos';
import { useSignedUri } from '@/lib/profilePhoto';
import { useTheme } from '@/lib/theme';

/**
 * Race photo tile (owner message 2026-12-12-01 §2): the photo with a RunLime race strip under it (race name and race
 * day, brand colours). Two across, 4:3, so it reads as a race album rather than a square profile grid.
 */
function RacePhotoTile({ p }: { p: PhotoCard }) {
  const router = useRouter();
  const { c, radius } = useTheme();
  const uri = useSignedUri('photos', p.thumb_path);
  const race = p.event_name ?? 'No race';
  return (
    <Pressable
      accessibilityRole="imagebutton"
      accessibilityLabel={`Photo by ${p.name}, ${race}, ${raceDay(p)}${p.caption ? `: ${p.caption}` : ''}${p.hidden ? ', hidden until reviewed' : ''}`}
      onPress={() => router.push({ pathname: '/photos/[id]', params: { id: p.id } })}
      style={{ width: '48.5%', borderRadius: radius.md, overflow: 'hidden', backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}
    >
      <View style={{ width: '100%', aspectRatio: 4 / 3 }}>
        {uri ? <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" /> : null}
        {p.hidden ? (
          <View style={{ position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: c.danger, padding: 2 }}>
            <T variant="caption" style={{ color: '#fff', textAlign: 'center' }}>
              Hidden
            </T>
          </View>
        ) : null}
      </View>
      <View style={{ backgroundColor: colors.forest, paddingHorizontal: 8, paddingVertical: 5, borderTopWidth: 3, borderTopColor: colors.lime }}>
        <Text numberOfLines={1} style={{ color: colors.white, fontWeight: '700', fontSize: 13 }}>
          {race}
        </Text>
        <Text numberOfLines={1} style={{ color: colors.lime, fontSize: 12 }}>
          {raceDay(p)}
        </Text>
      </View>
    </Pressable>
  );
}

/** Race photo tiles, two across; tapping opens the photo. */
export function PhotoGrid({ photos }: { photos: PhotoCard[] }) {
  return (
    <View testID="photo-grid" style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: '3%', rowGap: 10 }}>
      {photos.map((p) => (
        <RacePhotoTile key={p.id} p={p} />
      ))}
    </View>
  );
}

/** Photos grouped by race and race day, each group headed by the race, with a link to its race page. */
export function RacePhotoGroups({ photos }: { photos: PhotoCard[] }) {
  const router = useRouter();
  const { c } = useTheme();
  return (
    <View testID="race-photo-groups" style={{ gap: 18 }}>
      {groupPhotosByRace(photos).map((g) => (
        <View key={g.key} style={{ gap: 8 }} accessibilityRole="summary" accessibilityLabel={`${g.title}, ${g.date}, ${g.photos.length} ${g.photos.length === 1 ? 'photo' : 'photos'}`}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderLeftWidth: 4, borderLeftColor: colors.lime, paddingLeft: 8 }}>
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '800' }}>{g.title}</T>
              <T variant="caption" style={{ color: c.inkMuted }}>{`${g.date} · ${g.photos.length} ${g.photos.length === 1 ? 'photo' : 'photos'}`}</T>
            </View>
            {g.eventId ? <TextButton label="View race" onPress={() => router.push({ pathname: '/race/[id]', params: { id: g.eventId! } })} /> : null}
          </View>
          <PhotoGrid photos={g.photos} />
        </View>
      ))}
    </View>
  );
}
