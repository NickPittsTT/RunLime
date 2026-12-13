import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Button, Chip, Notice, Screen, T, TextField } from '@/components/ui';
import { CHAT_REPORT_REASONS, reportChat, type ChatReportReason } from '@/lib/chat';

/**
 * Slice 6.27: report one message or a whole chat. Admins then see only the reported messages and the ones just
 * before them (every view is logged). "May involve a minor" and sexual content alert the moderators at once.
 */
export default function ChatReportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ conversationId?: string; messageId?: string }>();
  const messageId = params.messageId || undefined;
  const [reason, setReason] = useState<ChatReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = messageId ? 'Report a message' : 'Report a chat';

  if (sent) {
    return (
      <Screen>
        <Stack.Screen options={{ title }} />
        <Notice tone="success">
          {reason === 'minor_involved'
            ? 'Thank you. Reports that may involve a child are reviewed first. If a child is in danger now, call the police on 999.'
            : 'Thank you. We review reports within 48 hours. You can also block this person from the chat options.'}
        </Notice>
        <Button label="Back to the chat" onPress={() => router.back()} />
      </Screen>
    );
  }

  async function send() {
    if (!reason) {
      setError('Choose a reason.');
      return;
    }
    setBusy(true);
    const r = await reportChat(reason, { messageId, conversationId: params.conversationId }, details);
    setBusy(false);
    if (r.ok) setSent(true);
    else setError(r.message);
  }

  return (
    <Screen testID="chat-report">
      <Stack.Screen options={{ title }} />
      <T variant="muted">
        {messageId
          ? 'Moderators will see this message and up to 20 messages before it, nothing else from your chats.'
          : 'Moderators will see the latest messages in this chat (up to 21), nothing else from your chats.'}
      </T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {CHAT_REPORT_REASONS.map((r) => (
          <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(r.value)} />
        ))}
      </View>
      <TextField label="Anything else we should know? (optional)" value={details} onChangeText={setDetails} multiline maxLength={1000} />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <Button label="Send report" onPress={() => void send()} busy={busy} />
    </Screen>
  );
}
