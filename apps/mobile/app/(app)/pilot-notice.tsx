import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button, Notice, Screen, T } from '@/components/ui';
import { acceptPilotNotice, loadPilotStatus, type PilotNotice } from '@/lib/pilot';
import { useTheme } from '@/lib/theme';
import { useSession } from '@/state/session';
import { confirmSignOut } from '@/lib/signOutFlow';

/** Slice 6.0 (D11): shown before the app while the pilot is on. Ticked every time a new version is shown. */
export default function PilotNoticeScreen() {
  const router = useRouter();
  const { signOut, session } = useSession();
  const user = session?.user.id;
  const { c, minTouchTarget } = useTheme();
  const [notice, setNotice] = useState<{
    version: string;
    text: PilotNotice;
  } | null>(null);
  const [ticked, setTicked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void loadPilotStatus(user).then((s) => {
      if (!s.required) router.replace('/');
      else setNotice({ version: s.version, text: s.notice });
    });
  }, [router, user]);

  const accept = async () => {
    if (!notice) return;
    setBusy(true);
    setError(null);
    try {
      await acceptPilotNotice(notice.version, user);
      router.replace('/');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
      setBusy(false);
      // FA-07: the text changed while it was on the screen: show the new one, to be ticked again.
      const s = await loadPilotStatus(user);
      if (s.required && s.version !== notice.version) {
        setNotice({ version: s.version, text: s.notice });
        setTicked(false);
      }
    }
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: 'Before you start',
          headerBackVisible: false,
          gestureEnabled: false,
        }}
      />
      {!notice ? (
        <T variant="muted">Loading…</T>
      ) : (
        <>
          <T variant="title">{notice.text.title}</T>
          <T>{notice.text.intro}</T>
          {notice.text.points.map((p) => (
            <View key={p} style={{ flexDirection: 'row', gap: 8 }}>
              <T>•</T>
              <T style={{ flex: 1 }}>{p}</T>
            </View>
          ))}
          <Pressable
            testID="pilot-tick"
            accessibilityRole="checkbox"
            accessibilityState={{ checked: ticked }}
            accessibilityLabel={notice.text.tick}
            onPress={() => setTicked((v) => !v)}
            style={{
              flexDirection: 'row',
              gap: 12,
              alignItems: 'flex-start',
              minHeight: minTouchTarget,
            }}
          >
            <View
              style={{
                width: 24,
                height: 24,
                marginTop: 2,
                borderRadius: 4,
                borderWidth: 2,
                borderColor: c.leaf,
                backgroundColor: ticked ? c.leaf : 'transparent',
              }}
            />
            <T style={{ flex: 1, fontWeight: '700' }}>{notice.text.tick}</T>
          </Pressable>
          {error ? <Notice tone="danger">{error}</Notice> : null}
          <Button label="Continue" busy={busy} disabled={!ticked} onPress={() => void accept()} />
          <Button label="Sign out" variant="secondary" onPress={() => void confirmSignOut(signOut)} />
        </>
      )}
    </Screen>
  );
}
