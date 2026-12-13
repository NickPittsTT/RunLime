import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { Chip, Notice, Screen, T } from '@/components/ui';
import { CHAT_HELP, loadChatSettings, setChatNotifications, setWhoCanMessage, WHO_CAN_MESSAGE, WHO_LABELS, type ChatSettings, type WhoCanMessage } from '@/lib/chat';
import { useTheme } from '@/lib/theme';

/** Slice 6.27: who can message you, and chat notifications. */
export default function ChatSettingsScreen() {
  const { minTouchTarget } = useTheme();
  const [s, setS] = useState<ChatSettings | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    void loadChatSettings().then((r) => (r.ok ? setS(r.data) : setError(r.message)));
  }, []);

  async function pick(who: WhoCanMessage) {
    if (!s) return;
    const r = await setWhoCanMessage(who);
    if (r.ok) setS({ ...s, who_can_message: who });
    else setError(r.message);
  }
  async function notify(on: boolean) {
    if (!s) return;
    const r = await setChatNotifications(on);
    if (r.ok) setS({ ...s, notifications: on });
    else setError(r.message);
  }

  return (
    <Screen testID="chat-settings">
      <T variant="title">Who can message you</T>
      <T variant="muted">Messages from anyone else arrive as message requests, with no notification. You can accept, delete or block.</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {WHO_CAN_MESSAGE.map((w) => (
          <Chip key={w} label={WHO_LABELS[w] + (w === 'mutual' ? ' (default)' : '')} selected={s?.who_can_message === w} onPress={() => void pick(w)} />
        ))}
      </View>
      {s?.who_can_message === 'nobody' ? <T variant="muted">No one can start a new chat with you. Chats you already have stay open.</T> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: minTouchTarget }}>
        <T style={{ fontWeight: '600', flex: 1 }}>Chat notifications</T>
        <Switch value={s?.notifications ?? true} onValueChange={(v) => void notify(v)} disabled={!s} accessibilityLabel="Chat notifications" />
      </View>
      {s?.suspended_until ? <Notice tone="danger">{'Your chat is suspended by RunLime moderators, so you can\'t send messages for now.'}</Notice> : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      <T variant="caption">{CHAT_HELP}</T>
    </Screen>
  );
}
