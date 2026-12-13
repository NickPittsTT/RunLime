import { Ionicons } from '@expo/vector-icons';
import { colors } from '@runlime/ui-tokens';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button, Notice, Screen, T, TextButton, TextField } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { raceDay } from '@/lib/photoGroups';
import { addComment, deleteComment, deletePhoto, likePhoto, loadPhoto, reactionStyle, reactionSummary, setCommentsEnabled, shareOwnPhoto, type PhotoDetail, type ReactionStyle } from '@/lib/photos';
import { useSignedUri } from '@/lib/profilePhoto';
import { settingNumber, usePublicSettings } from '@/lib/settings';
import { blockUser } from '@/lib/social';
import { useTheme } from '@/lib/theme';

const when = (iso: string) => new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/** The one photo reaction (owner 2026-12-13-06): a lime icon with a count; tap again to undo. Text on lime is always dark ink. */
function CheerButton({ style, mine, count, onPress }: { style: ReactionStyle; mine: boolean; count: number; onPress: () => void }) {
  const { c, minTouchTarget } = useTheme();
  const summary = reactionSummary(style, count, mine);
  return (
    <Pressable
      testID="reaction-button"
      accessibilityRole="button"
      accessibilityState={{ selected: mine }}
      accessibilityLabel={`${mine ? style.done : style.label}. ${summary}.`}
      accessibilityHint={mine ? 'Double tap to undo' : undefined}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: minTouchTarget, paddingLeft: 6, paddingRight: 14, borderRadius: 999, borderWidth: 1.5, borderColor: mine ? colors.lime : c.border, backgroundColor: mine ? colors.lime : 'transparent' }}
    >
      <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={mine ? style.icon : `${style.icon}-outline`} size={18} color={colors.ink} />
      </View>
      <T style={{ fontWeight: '700', color: mine ? colors.ink : c.ink }}>{`${mine ? style.done : style.label} · ${count}`}</T>
    </Pressable>
  );
}

/** One photo (6.7): the Cheer reaction, comments, report and block; the owner can delete it or turn comments off. */
export default function PhotoScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c, radius } = useTheme();
  const settings = usePublicSettings();
  const commentMax = settingNumber(settings, 'comments.max_length', 500);
  const [photo, setPhoto] = useState<PhotoDetail | null>(null);
  const [gone, setGone] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string }>();
  const uri = useSignedUri('photos', photo?.path);

  const apply = useCallback((r: Awaited<ReturnType<typeof loadPhoto>>) => {
    if (r.ok) setPhoto(r.data);
    else setGone(true);
  }, []);
  const reload = useCallback(async () => apply(await loadPhoto(id)), [apply, id]);
  useEffect(() => {
    let active = true;
    void loadPhoto(id).then((r) => active && apply(r));
    return () => {
      active = false;
    };
  }, [apply, id]);

  if (gone) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Photo' }} />
        <Notice>This photo is not available. It may have been deleted or hidden, or the account is private.</Notice>
      </Screen>
    );
  }
  if (!photo) return null;

  const onLike = async () => {
    const r = await likePhoto(photo.id, !photo.liked);
    if (r.ok) setPhoto({ ...photo, liked: !photo.liked, like_count: r.data });
    else setMessage({ tone: 'danger', text: r.message });
  };
  const onComment = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    const r = await addComment(photo.id, draft);
    setBusy(false);
    if (!r.ok) return setMessage({ tone: 'danger', text: r.message });
    setDraft('');
    setMessage(undefined);
    await reload();
  };
  const onDeleteComment = (commentId: string) =>
    Alert.alert('Delete this comment?', undefined, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => void deleteComment(commentId).then(() => reload()) },
    ]);
  const onDelete = () =>
    Alert.alert('Delete this photo?', 'It is removed for everyone. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          void deletePhoto(photo.id).then((ok) => (ok ? router.back() : setMessage({ tone: 'danger', text: 'The photo could not be deleted. Please try again.' }))),
      },
    ]);
  const onBlock = () =>
    Alert.alert(`Block ${photo.name}?`, 'You will stop seeing each other’s photos, comments and profiles. They are not told.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: () => void blockUser(photo.user_id).then((err) => (err ? setMessage({ tone: 'danger', text: friendlyError(err) }) : router.back())),
      },
    ]);
  const report = (kind: 'photo' | 'comment', ref: string, name: string) => router.push({ pathname: '/report', params: { kind, ref, name } });

  return (
    <Screen>
      <Stack.Screen options={{ title: photo.event_name ?? 'Photo' }} />
      <Pressable accessibilityRole="link" onPress={() => router.push({ pathname: '/person/[id]', params: { id: photo.user_id } })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Avatar name={photo.name} path={photo.avatar_path} size={40} />
        <View style={{ flex: 1 }}>
          <T style={{ fontWeight: '700' }}>{photo.name}</T>
          <T variant="caption">{`Posted ${when(photo.created_at)}`}</T>
        </View>
      </Pressable>
      {photo.event_id ? (
        <Pressable
          testID="photo-race-card"
          accessibilityRole="link"
          accessibilityLabel={`Race: ${photo.event_name ?? 'race'}, ${raceDay(photo)}. View race`}
          onPress={() => router.push({ pathname: '/race/[id]', params: { id: photo.event_id! } })}
          style={{ backgroundColor: colors.forest, borderRadius: radius.md, borderTopWidth: 4, borderTopColor: colors.lime, padding: 12, gap: 2 }}
        >
          <Text style={{ color: colors.lime, fontSize: 12, fontWeight: '700' }}>RACE</Text>
          <Text style={{ color: colors.white, fontSize: 18, fontWeight: '800' }}>{photo.event_name}</Text>
          <Text style={{ color: colors.white }}>{`${raceDay(photo)} · View race ›`}</Text>
        </Pressable>
      ) : null}
      {photo.awaiting_approval ? (
        <Notice tone="info">Waiting for approval: others will see it once a RunLime admin approves it. You can still see it.</Notice>
      ) : photo.hidden ? (
        <Notice tone="danger">Hidden from everyone while a moderator reviews a report about it. You and RunLime admins can still see it.</Notice>
      ) : null}
      {message ? <Notice tone={message.tone}>{message.text}</Notice> : null}
      <Image
        accessibilityLabel={photo.caption ? `Photo: ${photo.caption}` : `Photo by ${photo.name}`}
        source={uri ? { uri } : undefined}
        style={{ width: '100%', aspectRatio: photo.width / photo.height, borderRadius: radius.md, backgroundColor: c.surface }}
        resizeMode="contain"
      />
      {photo.caption ? <T>{photo.caption}</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
        {settings?.['photos.reactions_enabled'] !== false ? (
          <CheerButton style={reactionStyle(settings?.['photos.reaction_style'])} mine={photo.liked} count={photo.like_count} onPress={() => void onLike()} />
        ) : null}
      </View>
      <T variant="title">Comments</T>
      {photo.comments.length === 0 ? <T variant="muted">{photo.comments_enabled ? 'No comments yet.' : 'Comments are off.'}</T> : null}
      {photo.comments.map((cm) => (
        <View key={cm.id} style={{ gap: 2, paddingVertical: 6, borderBottomWidth: 1, borderColor: c.border }}>
          <T>
            <T style={{ fontWeight: '700' }}>{cm.name}</T> {cm.body}
          </T>
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <T variant="caption">{when(cm.created_at)}</T>
            {cm.is_mine || photo.is_mine ? <TextButton label="Delete" onPress={() => onDeleteComment(cm.id)} /> : null}
            {!cm.is_mine ? <TextButton label="Report" onPress={() => report('comment', cm.id, cm.name)} /> : null}
          </View>
        </View>
      ))}
      {photo.comments_enabled ? (
        <>
          <TextField label="Add a comment" value={draft} onChangeText={setDraft} maxLength={commentMax} multiline />
          <Button label="Post comment" busy={busy} disabled={!draft.trim()} onPress={() => void onComment()} />
        </>
      ) : null}
      {photo.is_mine ? (
        <View style={{ gap: 8, marginTop: 8 }}>
          {uri ? (
            <Button
              label="Share photo"
              variant="secondary"
              onPress={() => void shareOwnPhoto(photo.id, uri).then((ok) => (ok ? undefined : setMessage({ tone: 'danger', text: 'The photo could not be shared. Please try again.' })))}
            />
          ) : null}
          <Button
            label={photo.comments_enabled ? 'Turn comments off' : 'Turn comments on'}
            variant="secondary"
            onPress={() => void setCommentsEnabled(photo.id, !photo.comments_enabled).then(() => reload())}
          />
          <Button label="Delete photo" variant="danger" onPress={onDelete} />
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 8 }}>
          <Button label="Report photo" variant="secondary" onPress={() => report('photo', photo.id, photo.name)} />
          <Button label="Block" variant="secondary" onPress={onBlock} />
        </View>
      )}
    </Screen>
  );
}
