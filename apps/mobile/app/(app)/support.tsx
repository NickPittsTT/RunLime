import Constants from 'expo-constants';
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { z } from 'zod';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { friendlyError } from '@/lib/errors';
import { settingNumber, usePublicSettings } from '@/lib/settings';
import { supabase } from '@/lib/supabase';
import { useTheme } from '@/lib/theme';

// Slice 6.0 (D12): pilot feedback, problems and questions go to the admins' Support page.
const TOPICS = [
  { value: 'problem', label: 'Something isn’t working' },
  { value: 'feedback', label: 'Feedback or an idea' },
  { value: 'question', label: 'A question' },
  { value: 'other', label: 'Something else' },
] as const;
type Topic = (typeof TOPICS)[number]['value'];

const supportSchema = z.object({
  topic: z.enum(['problem', 'feedback', 'question', 'other'], { message: 'Choose what your message is about.' }),
  message: z.string().trim().min(5, 'Please write a little more (at least 5 characters).').max(2000),
});

export default function SupportScreen() {
  const router = useRouter();
  const settings = usePublicSettings();
  const { c, radius, minTouchTarget } = useTheme();
  const [topic, setTopic] = useState<Topic | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const replyDays = settingNumber(settings, 'support.reply_days', 2);

  if (sent) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Contact support' }} />
        <Notice tone="success">Thank you. Your message was sent.</Notice>
        <T>{`We aim to reply within ${replyDays} working days. For a safety concern about a person or a photo, use Report instead.`}</T>
        <Button label="Done" onPress={() => router.back()} />
      </Screen>
    );
  }

  const send = async () => {
    const parsed = supportSchema.safeParse({ topic: topic ?? undefined, message });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    setError(undefined);
    setBusy(true);
    const { error: e } = await supabase.rpc('submit_support_request', {
      p_topic: parsed.data.topic,
      p_message: parsed.data.message,
      p_app_version: Constants.expoConfig?.version ?? null,
      p_platform: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    setBusy(false);
    if (e) return setError(friendlyError(e));
    setSent(true);
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Contact support' }} />
      <T variant="muted">Tell us what’s working, what isn’t, or ask a question. We see your name and app version, never your location.</T>
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <View accessibilityRole="radiogroup" accessibilityLabel="What is it about?" style={{ gap: 8 }}>
        <T style={{ fontWeight: '700' }}>What is it about?</T>
        {TOPICS.map((t) => (
          <Pressable
            key={t.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: topic === t.value }}
            onPress={() => setTopic(t.value)}
            style={{ minHeight: minTouchTarget, justifyContent: 'center', padding: 12, borderRadius: radius.md, borderWidth: topic === t.value ? 2 : 1, borderColor: topic === t.value ? c.leaf : c.border }}
          >
            <T style={{ fontWeight: topic === t.value ? '700' : '400' }}>{t.label}</T>
          </Pressable>
        ))}
      </View>
      <TextField
        label="Your message"
        hint={`${message.length} of 2000 characters`}
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={2000}
        style={{ minHeight: 130, textAlignVertical: 'top' }}
      />
      <Button label="Send" busy={busy} onPress={() => void send()} />
    </Screen>
  );
}
