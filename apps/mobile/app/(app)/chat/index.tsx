import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button, Notice, Screen, Segmented, T, TextButton } from '@/components/ui';
import { CHAT_HELP, loadInbox, loadUnread, previewText, type InboxItem } from '@/lib/chat';
import { useTheme } from '@/lib/theme';

/** Slice 6.27: chats and message requests. */
export default function ChatListScreen() {
  const router = useRouter();
  const { c, spacing, minTouchTarget } = useTheme();
  const [tab, setTab] = useState<'chats' | 'requests'>('chats');
  const [items, setItems] = useState<InboxItem[] | null>(null);
  const [requests, setRequests] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(() => {
    setRefreshing(true);
    void Promise.all([loadInbox(tab === 'requests'), loadUnread()]).then(([inbox, unread]) => {
      setRefreshing(false);
      if (inbox.ok) {
        setItems(inbox.data);
        setError(null);
      } else setError(inbox.message);
      if (unread.ok) setRequests(unread.data.requests);
    });
  }, [tab]);
  useFocusEffect(refresh);

  const row = (it: InboxItem) => (
    <Pressable
      key={it.id}
      testID={`chat-row-${it.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${it.title}${it.unread ? `, ${it.unread} unread` : ''}${it.muted ? ', muted' : ''}`}
      onPress={() => router.push({ pathname: '/chat/[id]', params: { id: it.id } })}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouchTarget + 16, paddingVertical: 6, opacity: pressed ? 0.7 : 1 })}
    >
      <Avatar name={it.title} path={it.other_avatar_path} size={44} />
      <View style={{ flex: 1 }}>
        <T style={{ fontWeight: it.unread ? '800' : '600' }} numberOfLines={1}>
          {it.title + (it.kind === 'group' ? ` (${it.member_count})` : '') + (it.muted ? ' · muted' : '')}
        </T>
        <T variant="muted" numberOfLines={1}>
          {previewText(it)}
        </T>
      </View>
      {it.unread ? (
        <View style={{ minWidth: 24, height: 24, paddingHorizontal: 6, borderRadius: 12, backgroundColor: c.leaf, alignItems: 'center', justifyContent: 'center' }}>
          <T style={{ color: c.onLeaf, fontWeight: '800', fontSize: 13 }}>{it.unread > 99 ? '99+' : String(it.unread)}</T>
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <Screen testID="chat-list" refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}>
      <Button label="New chat" onPress={() => router.push('/chat/new')} />
      <Segmented
        label="Show"
        stretch
        value={tab}
        onChange={(v) => {
          setItems(null);
          setTab(v);
        }}
        options={[
          { value: 'chats', label: 'Chats' },
          { value: 'requests', label: requests ? `Requests (${requests})` : 'Requests' },
        ]}
      />
      {tab === 'requests' ? (
        <T variant="muted">{'Messages from people outside your chat setting wait here. They can\'t see whether you have read them, and you get no notification.'}</T>
      ) : null}
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {items && items.length === 0 ? (
        <T variant="muted">{tab === 'chats' ? 'No chats yet. Start one with someone you run with.' : 'No message requests.'}</T>
      ) : null}
      <View>{(items ?? []).map(row)}</View>
      <TextButton label="Chat settings" onPress={() => router.push('/chat/settings')} />
      <T variant="caption">{CHAT_HELP}</T>
    </Screen>
  );
}
