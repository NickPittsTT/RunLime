import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, Switch, View } from 'react-native';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { FEEDBACK_CATEGORIES, deviceModel, feedbackSchema, pickScreenshot, sendFeedback, type FeedbackCategory, type Screenshot } from '@/lib/feedback';
import { useTheme } from '@/lib/theme';
import { screenBefore } from '@/lib/usage';

/**
 * Slice 6.29 (owner message 2026-12-13-07): pilot feedback. What it's about, a message, an optional screenshot, and
 * (shown before sending) the screen it was sent from, the app version and the phone model. Never a location.
 */
export default function FeedbackScreen() {
  const router = useRouter();
  const { c, radius, minTouchTarget, spacing } = useTheme();
  const [screen] = useState(() => screenBefore());
  const [includeScreen, setIncludeScreen] = useState(screen !== null);
  const [category, setCategory] = useState<FeedbackCategory | null>(null);
  const [message, setMessage] = useState('');
  const [shot, setShot] = useState<Screenshot | null>(null);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ screenshotSaved: boolean } | null>(null);
  const model = deviceModel();

  if (sent) {
    return (
      <Screen testID="feedback-sent">
        <Stack.Screen options={{ title: 'Send feedback' }} />
        <Notice tone="success">Thank you. Your feedback was sent.</Notice>
        {shot && !sent.screenshotSaved ? <T variant="muted">Your screenshot couldn’t be saved, but your message was sent.</T> : null}
        <T>We read every message. If you need a reply, use Contact support instead.</T>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const send = async () => {
    const parsed = feedbackSchema.safeParse({ category: category ?? undefined, message });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setError(undefined);
    setBusy(true);
    const res = await sendFeedback({ category: parsed.data.category, message: parsed.data.message, screen: includeScreen ? screen : null, screenshot: shot });
    setBusy(false);
    if (!res.ok) return setError(res.message);
    setSent(res.data);
  };

  const attach = async () => {
    setError(undefined);
    try {
      const picked = await pickScreenshot();
      if (picked) setShot(picked);
    } catch {
      setError('We could not open that image. Try another one.');
    }
  };

  return (
    <Screen testID="feedback">
      <Stack.Screen options={{ title: 'Send feedback' }} />
      <T variant="muted">Tell us what works, what doesn’t, and what you’d change. It goes to the RunLime team.</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <View accessibilityRole="radiogroup" accessibilityLabel="What is it about?" style={{ gap: 8 }}>
        <T style={{ fontWeight: '700' }}>What is it about?</T>
        {FEEDBACK_CATEGORIES.map((t) => (
          <Pressable
            key={t.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: category === t.value }}
            onPress={() => setCategory(t.value)}
            style={{ minHeight: minTouchTarget, justifyContent: 'center', padding: 12, borderRadius: radius.md, borderWidth: category === t.value ? 2 : 1, borderColor: category === t.value ? c.leaf : c.border }}
          >
            <T style={{ fontWeight: category === t.value ? '700' : '400' }}>{t.label}</T>
          </Pressable>
        ))}
      </View>
      <TextField
        label="Your feedback"
        hint={`${message.length} of 2000 characters`}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        style={{ minHeight: 130, textAlignVertical: 'top' }}
      />
      <View style={{ gap: spacing.sm }}>
        <T style={{ fontWeight: '700' }}>Screenshot (optional)</T>
        {shot ? (
          <>
            <Image
              source={{ uri: shot.uri }}
              accessibilityLabel="Your screenshot"
              resizeMode="contain"
              style={{ width: '100%', height: 220, borderRadius: radius.md, backgroundColor: c.surface }}
            />
            <Button label="Remove screenshot" variant="secondary" onPress={() => setShot(null)} />
          </>
        ) : (
          <Button label="Add a screenshot" variant="secondary" onPress={() => void attach()} />
        )}
        <T variant="caption">Check it first: a screenshot may show other people’s names or photos. Location details are removed from the image.</T>
      </View>
      <View style={{ gap: spacing.xs }}>
        <T style={{ fontWeight: '700' }}>Sent with your feedback</T>
        {screen ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: minTouchTarget }}>
            <T style={{ flex: 1 }}>{`Screen: ${screen}`}</T>
            <Switch accessibilityLabel="Include the screen name" value={includeScreen} onValueChange={setIncludeScreen} />
          </View>
        ) : null}
        <T variant="caption">{`Your name, the app version${model ? `, your phone model (${model})` : ''} and the date. Never your location.`}</T>
      </View>
      <Button label="Send feedback" busy={busy} onPress={() => void send()} />
    </Screen>
  );
}
