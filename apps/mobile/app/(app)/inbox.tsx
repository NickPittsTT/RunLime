import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, View } from 'react-native';
import { Button, LinkRow, Notice, Screen, T, TextButton } from '@/components/ui';
import { notificationTarget, notificationUrl, useInbox, type AppNotification } from '@/lib/notifications';
import { useTheme } from '@/lib/theme';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));
};

/** M21: notification inbox. Works without push. */
export default function InboxScreen() {
  const router = useRouter();
  const { c, spacing, minTouchTarget } = useTheme();
  const { items, unread, failed, refreshing, reload, read } = useInbox();

  const open = async (n: AppNotification) => {
    if (!n.read_at) void read([n.id]);
    const url = notificationUrl(n);
    if (url) return void Linking.openURL(url).catch(() => undefined);
    const target = notificationTarget(n);
    if (target) router.push(target as never);
  };

  return (
    <Screen testID="inbox-scroll" refreshControl={<RefreshControl refreshing={refreshing && items !== null} onRefresh={() => void reload()} />}>
      {failed ? (
        <Notice tone="danger" testID="inbox-failed">
          <T>{items ? 'Could not check for new notifications. This list may be out of date.' : 'Could not load notifications. Check your connection.'}</T>
          <Button label="Try again" variant="secondary" onPress={() => void reload()} />
        </Notice>
      ) : null}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T variant="muted">{!items ? (failed ? '' : 'Loading…') : unread === null ? 'Could not count your unread notifications' : unread ? `${unread} unread` : failed ? 'No unread in this list' : 'All caught up'}</T>
        {items && (unread === null || unread) ? (
          <TextButton
            label="Mark all as read"
            onPress={() => void read()}
          />
        ) : null}
      </View>
      {items && items.length === 0 ? <T variant="muted">No notifications yet. You&apos;ll see race changes, reminders, follow requests and club news here.</T> : null}
      {(items ?? []).map((n) => (
        <Pressable
          key={n.id}
          accessibilityRole="button"
          accessibilityLabel={`${n.read_at ? '' : 'Unread. '}${n.title}. ${n.body} ${ago(n.created_at)}`}
          onPress={() => void open(n)}
          style={{ flexDirection: 'row', gap: spacing.md, minHeight: minTouchTarget, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.border }}
        >
          <View style={{ width: 10, alignItems: 'center', paddingTop: 6 }}>{n.read_at ? null : <View testID="unread-dot" style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: c.leaf }} />}</View>
          <View style={{ flex: 1, gap: 2 }}>
            <T style={{ fontWeight: n.read_at ? '600' : '800' }}>{n.title}</T>
            {n.body ? <T variant="muted">{n.body}</T> : null}
            <T variant="caption">{ago(n.created_at)}</T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={c.inkMuted} />
        </Pressable>
      ))}
      <LinkRow label="Notification settings" onPress={() => router.push('/notification-settings')} />
    </Screen>
  );
}
