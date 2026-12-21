import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { pickPhoto, postPhoto, type PickedPhoto } from '@/lib/photos';
import { settingNumber, settingText, usePublicSettings } from '@/lib/settings';
import { useTheme } from '@/lib/theme';

/**
 * Post a photo (6.7, post-moderation: it appears at once). The statement must be ticked on every upload; it is
 * never remembered. To a race gallery when opened from a race (check-in required), otherwise to the profile.
 */
export default function NewPhotoScreen() {
  const router = useRouter();
  const { c, minTouchTarget, radius } = useTheme();
  const params = useLocalSearchParams<{ eventId?: string; name?: string }>();
  const settings = usePublicSettings();
  const statement = settingText(settings, 'photos.disclaimer_text');
  const note = settingText(settings, 'photos.disclaimer_note');
  const version = settingText(settings, 'photos.disclaimer_version');
  const captionMax = settingNumber(settings, 'photos.caption_max', 300);
  const [picked, setPicked] = useState<PickedPhoto | null>(null);
  const [caption, setCaption] = useState('');
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const choose = async () => {
    setError(undefined);
    try {
      const p = await pickPhoto(settingNumber(settings, 'photos.max_px', 1280), settingNumber(settings, 'photos.quality', 0.7));
      if (p) setPicked(p);
    } catch {
      setError('That photo could not be opened. Try another one.');
    }
  };

  const post = async () => {
    if (!picked) return setError('Choose a photo first.');
    if (!ticked || !version) return setError('Tick the statement to post.');
    setBusy(true);
    setError(undefined);
    const r = await postPhoto(picked, { eventId: params.eventId ?? null, caption, disclaimerVersion: version });
    setBusy(false);
    if (!r.ok) return setError(r.message);
    router.replace({ pathname: '/photos/[id]', params: { id: r.data } });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Share a race photo' }} />
      <T variant="muted">{params.name ? `To the ${params.name} gallery and your profile.` : 'To your profile.'} People who can see your profile will see it.</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {picked ? (
        <Image
          accessibilityLabel="The photo you chose"
          source={{ uri: picked.photoUri }}
          style={{ width: '100%', aspectRatio: picked.width / picked.height, borderRadius: radius.md, backgroundColor: c.surface }}
          resizeMode="contain"
        />
      ) : null}
      <Button label={picked ? 'Choose a different photo' : 'Choose a photo'} variant="secondary" onPress={() => void choose()} />
      <TextField
        label="Caption (optional)"
        value={caption}
        onChangeText={setCaption}
        maxLength={captionMax}
        multiline
        hint={`${caption.length} of ${captionMax} characters`}
        style={{ minHeight: 80, textAlignVertical: 'top' }}
      />
      {statement ? (
        <Pressable
          testID="photo-statement"
          accessibilityRole="checkbox"
          accessibilityState={{ checked: ticked }}
          accessibilityLabel={statement}
          onPress={() => setTicked((v) => !v)}
          style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', minHeight: minTouchTarget }}
        >
          <View style={{ width: 24, height: 24, marginTop: 2, borderRadius: 4, borderWidth: 2, borderColor: c.leaf, backgroundColor: ticked ? c.leaf : 'transparent' }} />
          <T style={{ flex: 1, fontWeight: '700' }}>{statement}</T>
        </Pressable>
      ) : (
        <T variant="muted">Loading…</T>
      )}
      {note ? <T variant="caption">{note}</T> : null}
      <Button label="Share" busy={busy} disabled={!picked || !ticked || !version} onPress={() => void post()} />
    </Screen>
  );
}
