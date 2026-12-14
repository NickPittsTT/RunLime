import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { ActionSheet, type SheetAction } from '@/components/ActionSheet';
import { Button, Notice, T, TextButton } from '@/components/ui';
import {
  answerRequest,
  canDeleteForEveryone,
  deleteMessage,
  hideChat,
  leaveGroup,
  linkParts,
  openLinkWithWarning,
  loadChatSettings,
  loadThread,
  pickChatImage,
  removeGroupMember,
  sendImage,
  sendMessage,
  setMuted,
  useChatLive,
  type ChatMessage,
  type ChatThread,
  type PickedChatImage,
} from '@/lib/chat';
import { friendlyError } from '@/lib/errors';
import { useSignedUri } from '@/lib/profilePhoto';
import { settingNumber, usePublicSettings } from '@/lib/settings';
import { blockUser } from '@/lib/social';
import { useTheme } from '@/lib/theme';

const timeOf = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { weekday: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

function ChatImage({ m }: { m: ChatMessage }) {
  const uri = useSignedUri('chat-images', m.image_path);
  const w = 220;
  const h = m.image_width && m.image_height ? Math.round((w * m.image_height) / m.image_width) : w;
  if (!uri) return <View style={{ width: w, height: Math.min(h, 300), borderRadius: 8, backgroundColor: '#8884' }} />;
  return <Image source={{ uri }} accessibilityLabel={`Photo from ${m.sender}`} style={{ width: w, height: Math.min(h, 300), borderRadius: 8 }} resizeMode="cover" />;
}

/** Slice 6.27: one chat (1-to-1 or group). */
export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { c, spacing, radius, minTouchTarget } = useTheme();
  const settings = usePublicSettings();
  const [thread, setThread] = useState<ChatThread | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [image, setImage] = useState<PickedChatImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteMinutes, setDeleteMinutes] = useState(15);
  const [maxChars, setMaxChars] = useState(2000);
  const [sheet, setSheet] = useState<{ title: string; message?: string; actions: SheetAction[] } | null>(null);

  const refresh = useCallback(() => {
    if (!id) return;
    void loadThread(id).then((r) => {
      if (r.ok) {
        setThread(r.data);
        setError(null);
      } else setError(r.message);
    });
  }, [id]);
  useEffect(() => {
    refresh();
    void loadChatSettings().then((r) => {
      if (r.ok) {
        setDeleteMinutes(r.data.delete_for_everyone_minutes);
        setMaxChars(r.data.max_chars);
      }
    });
  }, [refresh]);
  useChatLive(id ?? null, refresh);

  const conv = thread?.conversation;
  const otherId = conv?.other_user_id ?? null;

  async function act<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; message: string }>, after?: () => void) {
    setBusy(true);
    const r = await fn();
    setBusy(false);
    if (!r.ok) {
      setError(r.message);
      return false;
    }
    setError(null);
    after?.();
    refresh();
    return true;
  }

  async function send() {
    if (!id || busy) return;
    const body = text.trim();
    if (!body && !image) return;
    const ok = await act(() => (image ? sendImage(id, image, body) : sendMessage(id, body)));
    if (ok) {
      setText('');
      setImage(null);
    }
  }

  function block() {
    if (!otherId || !conv) return;
    Alert.alert(`Block ${conv.title}?`, 'You will stop seeing each other’s messages, and neither of you can message the other. They aren’t told. You can unblock them later from Followers.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Block',
        style: 'destructive',
        onPress: () =>
          void blockUser(otherId).then((err) => {
            if (!err) router.back();
            else setError(friendlyError(err));
          }),
      },
    ]);
  }

  function report(target: { messageId?: string }) {
    if (!id) return;
    router.push({ pathname: '/chat/report', params: { conversationId: id, messageId: target.messageId ?? '' } });
  }

  function messageMenu(m: ChatMessage) {
    if (m.deleted || m.removed) return;
    const actions: SheetAction[] = [];
    if (canDeleteForEveryone(m, deleteMinutes)) {
      actions.push({ text: 'Delete for everyone', destructive: true, onPress: () => void act(() => deleteMessage(m.id, true)) });
    }
    actions.push({ text: 'Delete for me', onPress: () => void act(() => deleteMessage(m.id, false)) });
    if (!m.mine) actions.push({ text: 'Report this message', onPress: () => report({ messageId: m.id }) });
    setSheet({ title: 'Message', message: m.mine ? `You can delete a message for everyone for ${deleteMinutes} minutes after sending it.` : undefined, actions });
  }

  function chatMenu() {
    if (!conv || !id) return;
    const actions: SheetAction[] = [
      { text: conv.muted ? 'Unmute' : 'Mute', onPress: () => void act(() => setMuted(id, !conv.muted)) },
      { text: 'Report this chat', onPress: () => report({}) },
    ];
    if (conv.kind === 'direct' && otherId) actions.push({ text: 'Block', destructive: true, onPress: block });
    if (conv.kind === 'group') {
      actions.push({ text: 'Leave group', destructive: true, onPress: () => void act(() => leaveGroup(id), () => router.back()) });
    } else {
      actions.push({ text: 'Delete chat', destructive: true, onPress: () => void act(() => hideChat(id), () => router.back()) });
    }
    setSheet({ title: conv.title ?? 'Chat', message: conv.muted ? 'Muted: no notifications from this chat.' : undefined, actions });
  }

  function memberMenu(userId: string, name: string) {
    if (!id || conv?.role !== 'admin') return;
    setSheet({ title: name, actions: [{ text: 'Remove from group', destructive: true, onPress: () => void act(() => removeGroupMember(id, userId)) }] });
  }

  const bubble = (m: ChatMessage) => {
    const mine = m.mine;
    const gone = m.deleted || m.removed;
    return (
      <Pressable
        key={m.id}
        testID={`chat-message-${m.id}`}
        onLongPress={() => messageMenu(m)}
        accessibilityHint="Long press for options"
        style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', gap: 2 }}
      >
        {conv?.kind === 'group' && !mine ? <T variant="caption">{m.sender}</T> : null}
        <View
          style={{
            backgroundColor: mine ? c.leaf : c.surface,
            borderWidth: mine ? 0 : 1,
            borderColor: c.border,
            borderRadius: radius.md,
            paddingHorizontal: 12,
            paddingVertical: 8,
            gap: 6,
          }}
        >
          {gone ? (
            <T style={{ fontStyle: 'italic', color: mine ? c.onLeaf : c.inkMuted }}>{m.removed ? 'Removed by RunLime moderators' : 'Message deleted'}</T>
          ) : (
            <>
              {m.image_path ? <ChatImage m={m} /> : null}
              {m.body ? (
                <T style={{ color: mine ? c.onLeaf : c.ink }}>
                  {linkParts(m.body).map((p, i) => {
                    const url = p.url;
                    return url ? (
                      <T key={i} accessibilityRole="link" onPress={() => openLinkWithWarning(url)} style={{ color: mine ? c.onLeaf : c.leaf, textDecorationLine: 'underline' }}>
                        {p.text}
                      </T>
                    ) : (
                      p.text
                    );
                  })}
                </T>
              ) : null}
            </>
          )}
        </View>
        <T variant="caption" style={{ textAlign: mine ? 'right' : 'left' }}>
          {timeOf(m.at) + (m.status ? ` · ${m.status === 'delivered' ? 'Delivered' : 'Sent'}` : '')}
        </T>
      </Pressable>
    );
  };

  if (!thread) {
    return (
      <View style={{ flex: 1, backgroundColor: c.background, padding: spacing.lg, gap: spacing.md }}>
        <Stack.Screen options={{ title: 'Chat' }} />
        {error ? <Notice tone="danger">{error}</Notice> : <ActivityIndicator />}
      </View>
    );
  }

  const isRequest = conv?.status === 'request';
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.background }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: conv?.title ?? 'Chat',
          headerRight: () => <TextButton label="Options" onPress={chatMenu} accessibilityHint="Mute, report, block or leave" />,
        }}
      />
      <ScrollView testID="chat-thread" contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
        {conv?.kind === 'group' && conv.members ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {conv.members.map((p) => (
              <Pressable key={p.user_id} onPress={() => memberMenu(p.user_id, p.name)} disabled={conv.role !== 'admin'} accessibilityRole="button">
                <T variant="caption">{p.name + (p.role === 'admin' ? ' (admin)' : '') + (p.status === 'request' ? ' (invited)' : '')}</T>
              </Pressable>
            ))}
          </View>
        ) : null}
        {thread.messages.length === 0 ? <T variant="muted">No messages yet. Say hello.</T> : null}
        {thread.messages.map(bubble)}
      </ScrollView>
      {error ? (
        <View style={{ paddingHorizontal: spacing.lg }}>
          <Notice tone="danger">{error}</Notice>
        </View>
      ) : null}
      {isRequest ? (
        <View testID="chat-request-actions" style={{ padding: spacing.lg, gap: spacing.sm, borderTopWidth: 1, borderColor: c.border }}>
          <T>{conv?.kind === 'group' ? 'You were added to this group by someone outside your chat setting.' : `${conv?.title} wants to message you.`}</T>
          <Button label="Accept" onPress={() => void act(() => answerRequest(id!, true))} />
          <Button label="Delete request" variant="secondary" onPress={() => void act(() => answerRequest(id!, false), () => router.back())} />
          {otherId ? <Button label="Block" variant="secondary" onPress={block} /> : null}
          <TextButton label="Report" onPress={() => report({})} />
        </View>
      ) : conv?.can_send ? (
        <View style={{ padding: spacing.md, gap: spacing.sm, borderTopWidth: 1, borderColor: c.border }}>
          {image ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
              <Image source={{ uri: image.uri }} style={{ width: 56, height: 56, borderRadius: 6 }} accessibilityLabel="Photo to send" />
              <TextButton label="Remove photo" onPress={() => setImage(null)} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm }}>
            <TextButton
              label="Photo"
              accessibilityHint="Send one of your own photos. Location and other details are removed."
              onPress={() => void pickChatImage(settingNumber(settings, 'chat.image_max_px', 1280), settingNumber(settings, 'chat.image_quality', 0.7)).then((p) => p && setImage(p))}
            />
            <TextInput
              testID="chat-input"
              value={text}
              onChangeText={setText}
              maxLength={maxChars}
              multiline
              placeholder={image ? 'Add a caption (optional)' : 'Message'}
              placeholderTextColor={c.inkMuted}
              accessibilityLabel="Message"
              style={{ flex: 1, minHeight: minTouchTarget, maxHeight: 140, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, paddingHorizontal: 12, color: c.ink }}
            />
            <Button label="Send" onPress={() => void send()} disabled={busy || (!text.trim() && !image)} />
          </View>
        </View>
      ) : (
        <View style={{ padding: spacing.lg }}>
          <T variant="muted">{'You can\'t send messages in this chat right now.'}</T>
        </View>
      )}
      <ActionSheet open={sheet !== null} title={sheet?.title ?? ''} message={sheet?.message} actions={sheet?.actions ?? []} onClose={() => setSheet(null)} />
    </KeyboardAvoidingView>
  );
}
