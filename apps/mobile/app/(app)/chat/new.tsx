import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Avatar } from '@/components/Avatar';
import { Button, Notice, Screen, T, TextField } from '@/components/ui';
import { createGroup, loadChatSettings, searchPeople, startDirectChat, type ChatPerson } from '@/lib/chat';
import { useTheme } from '@/lib/theme';

/** Slice 6.27: start a 1-to-1 chat, or a group (you become its admin). */
export default function NewChatScreen() {
  const router = useRouter();
  const { c, spacing, minTouchTarget } = useTheme();
  const [query, setQuery] = useState('');
  const [people, setPeople] = useState<ChatPerson[]>([]);
  const [group, setGroup] = useState(false);
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<ChatPerson[]>([]);
  const [maxMembers, setMaxMembers] = useState(25);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void loadChatSettings().then((r) => r.ok && setMaxMembers(r.data.max_group_members));
  }, []);
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    const t = setTimeout(() => void searchPeople(q).then((r) => (r.ok ? setPeople(r.data) : setError(r.message))), 300);
    return () => clearTimeout(t);
  }, [query]);
  const shown = query.trim().length < 2 ? [] : people;

  async function open(p: ChatPerson) {
    setBusy(true);
    const r = await startDirectChat(p.user_id);
    setBusy(false);
    if (r.ok) router.replace({ pathname: '/chat/[id]', params: { id: r.data } });
    else setError(r.message);
  }

  async function create() {
    setBusy(true);
    const r = await createGroup(title, picked.map((p) => p.user_id));
    setBusy(false);
    if (r.ok) router.replace({ pathname: '/chat/[id]', params: { id: r.data } });
    else setError(r.message);
  }

  const toggle = (p: ChatPerson) =>
    setPicked((cur) => (cur.some((x) => x.user_id === p.user_id) ? cur.filter((x) => x.user_id !== p.user_id) : cur.length + 1 >= maxMembers ? cur : [...cur, p]));

  return (
    <Screen testID="chat-new">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: minTouchTarget }}>
        <T style={{ fontWeight: '600' }}>Group chat</T>
        <Switch value={group} onValueChange={setGroup} accessibilityLabel="Group chat" />
      </View>
      {group ? (
        <>
          <TextField label="Group name" value={title} onChangeText={setTitle} maxLength={60} />
          <T variant="muted">{`Up to ${maxMembers} people, including you. You will be the group admin.`}</T>
          {picked.length ? <T>{`Chosen: ${picked.map((p) => p.name).join(', ')}`}</T> : null}
        </>
      ) : null}
      <TextField label="Find someone by name" value={query} onChangeText={setQuery} autoCorrect={false} />
      {error ? <Notice tone="danger">{error}</Notice> : null}
      {shown.map((p) => {
        const chosen = picked.some((x) => x.user_id === p.user_id);
        return (
          <Pressable
            key={p.user_id}
            testID={`chat-person-${p.user_id}`}
            accessibilityRole={group ? 'checkbox' : 'button'}
            accessibilityState={group ? { checked: chosen } : undefined}
            disabled={busy}
            onPress={() => (group ? toggle(p) : void open(p))}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: minTouchTarget + 8, opacity: pressed ? 0.7 : 1 })}
          >
            <Avatar name={p.name} path={p.avatar_path} size={40} />
            <View style={{ flex: 1 }}>
              <T style={{ fontWeight: '600', color: chosen ? c.leaf : c.ink }}>{p.name + (chosen ? ' ✓' : '')}</T>
              {p.reach === 'request' ? <T variant="caption">Your message will arrive as a request</T> : null}
            </View>
          </Pressable>
        );
      })}
      {query.trim().length >= 2 && shown.length === 0 ? <T variant="muted">No one found. Some people only take messages from people they follow.</T> : null}
      {group ? <Button label="Create group" onPress={() => void create()} disabled={busy || !title.trim() || picked.length === 0} /> : null}
    </Screen>
  );
}
