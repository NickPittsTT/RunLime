import { useCallback, useRef, useState } from 'react';
import { z } from 'zod';
import { useKeepFresh } from './keepFresh';
import { supabase } from './supabase';

const row = z.object({
  id: z.string(),
  kind: z.string(),
  title: z.string(),
  body: z.string(),
  data: z.record(z.string(), z.unknown()).default({}),
  created_at: z.string(),
  read_at: z.string().nullable(),
});
export type AppNotification = z.infer<typeof row>;

/** The inbox shows the newest ones; older ones are only counted (IR12-04). */
export const INBOX_SIZE = 100;
export async function fetchNotifications(): Promise<AppNotification[]> {
  const { data, error } = await supabase.from('notifications').select('id, kind, title, body, data, created_at, read_at').neq('kind', 'chat_message').order('created_at', { ascending: false }).limit(INBOX_SIZE);
  if (error) throw error;
  return z.array(row).parse(data ?? []);
}

/** null = could not be checked (never shown as "nothing new", IR-N03). */
export async function fetchUnreadCount(): Promise<number | null> {
  try {
    const { count, error } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null).neq('kind', 'chat_message');
    return error ? null : (count ?? null);
  } catch {
    return null;
  }
}

/**
 * The bell. `unread`: undefined until the first answer, null when it was never counted; a number stays until a newer one.
 * `stale`: the last check failed, so there may be more (PC-2: also when nothing was new before).
 */
export function useUnreadCount(): { unread: number | null | undefined; stale: boolean } {
  const [n, setN] = useState<{ unread: number | null | undefined; stale: boolean }>({ unread: undefined, stale: false });
  const latest = useRef(0);
  useKeepFresh(useCallback(() => {
    const mine = ++latest.current;
    void fetchUnreadCount().then((c) => {
      if (mine === latest.current) setN((before) => ({ unread: c ?? before.unread ?? null, stale: c === null }));
    });
  }, []));
  return n;
}

/** false = the server does not have it yet. */
export async function markRead(ids?: string[]): Promise<boolean> {
  try {
    const { error } = await supabase.rpc('mark_notifications_read', { p_ids: ids ?? null });
    return !error;
  } catch {
    return false;
  }
}

/**
 * Q27 (owner, 25 Dec 2026): new-race alerts. All races, only races that match my areas and distances, or off. Registration
 * deadline reminders have their own switch and cover the same races. Both are on for all races unless the person says otherwise.
 */
export type NewRaceChoice = 'all' | 'preferences' | 'off';
const raceAlerts = z.object({ smart_races: z.boolean(), smart_deadlines: z.boolean(), smart_races_scope: z.enum(['all', 'preferences']) });
export type RaceAlerts = z.infer<typeof raceAlerts>;
const RACE_ALERTS_DEFAULT: RaceAlerts = { smart_races: true, smart_deadlines: true, smart_races_scope: 'all' };
export const newRaceChoice = (s: RaceAlerts): NewRaceChoice => (s.smart_races ? s.smart_races_scope : 'off');
/** Off keeps the scope, so the reminders go on covering the races they did. */
export const withNewRaceChoice = (s: RaceAlerts, c: NewRaceChoice): RaceAlerts => (c === 'off' ? { ...s, smart_races: false } : { ...s, smart_races: true, smart_races_scope: c });

/** null = could not be loaded (never shown as a choice the person made). */
export async function fetchRaceAlerts(): Promise<RaceAlerts | null> {
  try {
    const { data, error } = await supabase.from('notification_settings').select('smart_races, smart_deadlines, smart_races_scope').maybeSingle();
    const r = raceAlerts.safeParse(data ?? RACE_ALERTS_DEFAULT);
    return error || !r.success ? null : r.data;
  } catch {
    return null;
  }
}
export async function saveRaceAlerts(userId: string, s: RaceAlerts): Promise<boolean> {
  try {
    const { error } = await supabase.from('notification_settings').upsert({ user_id: userId, ...s }, { onConflict: 'user_id' });
    return !error;
  } catch {
    return false;
  }
}

export const NOTIFICATION_TYPES = [
  { key: 'race_changes', label: 'Changes to races you’re going to', help: 'Postponed (with the new date), cancelled, back on.' },
  { key: 'reminders', label: 'Day-before reminders', help: 'For races you said Going or Maybe to.' },
  { key: 'organiser_messages', label: 'Updates from race organisers', help: 'Race updates for races you’re going to (at most 2 per race per week).' },
  { key: 'follows', label: 'Followers', help: 'Follow requests and approvals.' },
  { key: 'clubs', label: 'Clubs', help: 'Join requests (for leaders) and approvals.' },
  { key: 'photo_comments', label: 'Comments on your photos', help: 'When someone comments on a photo you posted.' },
  { key: 'photo_likes', label: 'Likes on your photos', help: 'One summary a day, never one per like.' },
] as const;
export type NotificationTypeKey = (typeof NOTIFICATION_TYPES)[number]['key'];
export type NotificationSettings = Record<NotificationTypeKey, boolean>;
export const DEFAULT_SETTINGS: NotificationSettings = { race_changes: true, reminders: true, organiser_messages: true, follows: true, clubs: true, photo_comments: true, photo_likes: true };

const settingsRow = z.object({ race_changes: z.boolean(), reminders: z.boolean(), organiser_messages: z.boolean(), follows: z.boolean(), clubs: z.boolean(), photo_comments: z.boolean(), photo_likes: z.boolean() });

/** The defaults when nothing was ever saved. null = could not be loaded (IR12-03: never shown or saved as the person's choices). */
export async function fetchNotificationSettings(): Promise<NotificationSettings | null> {
  try {
    const { data, error } = await supabase.from('notification_settings').select('race_changes, reminders, organiser_messages, follows, clubs, photo_comments, photo_likes').maybeSingle();
    const r = settingsRow.safeParse(data ?? DEFAULT_SETTINGS);
    return error || !r.success ? null : r.data;
  } catch {
    return null;
  }
}

export async function saveNotificationSettings(userId: string, s: NotificationSettings): Promise<{ message?: string } | null> {
  try {
    const { error } = await supabase.from('notification_settings').upsert({ user_id: userId, ...s }, { onConflict: 'user_id' });
    return error;
  } catch {
    return {};
  }
}

/** Where tapping a notification goes. */
export function notificationTarget(n: AppNotification): { pathname: string; params?: Record<string, string> } | null {
  const d = n.data as { event_id?: string; person_id?: string; club_id?: string; conversation_id?: string };
  if (n.kind === 'follow_request') return { pathname: '/people' };
  // Chat (6.27): chat messages have their own unread badge (side menu), so they stay out of the bell list.
  if (n.kind === 'chat_message' && d.conversation_id) return { pathname: '/chat/[id]', params: { id: d.conversation_id } };
  if (d.event_id) return { pathname: '/race/[id]', params: { id: d.event_id } };
  if (d.club_id) return { pathname: '/club/[id]', params: { id: d.club_id } };
  if (d.person_id) return { pathname: '/person/[id]', params: { id: d.person_id } };
  if (n.kind === 'photo_removed') return { pathname: '/edit-profile' };
  return null;
}

/** Report alerts for admins open the admin console on the website (the app has no admin screens). */
export function notificationUrl(n: Pick<AppNotification, 'kind' | 'data'>): string | null {
  const url = (n.data as { url?: unknown }).url;
  return (n.kind === 'report_received' || n.kind === 'support_request') && typeof url === 'string' && /^https:\/\//.test(url) ? url : null;
}

const unreadIn = (list: AppNotification[]) => list.filter((x) => !x.read_at).length;
/** `unread`: all unread notices of the account, not only those listed (IR12-04); null = could not be counted. */
type Inbox = { items: AppNotification[]; unread: number | null };
export function useInbox() {
  const [inbox, setInbox] = useState<Inbox | null>(null);
  const [failed, setFailed] = useState(false);
  const [refreshing, setRefreshing] = useState(true);
  const latest = useRef(0);
  /** The newest request wins. A request that fails keeps the list, and says that it may be out of date. */
  const load = useCallback(async () => {
    const mine = ++latest.current;
    const list = await fetchNotifications().catch(() => null);
    // A list that is not full is everything; a full one may have older unread notices behind it.
    const all = list && list.length >= INBOX_SIZE ? await fetchUnreadCount() : list && unreadIn(list);
    if (mine !== latest.current) return;
    if (list) setInbox({ items: list, unread: all === null ? null : Math.max(all, unreadIn(list)) });
    setFailed(list === null || all === null);
    setRefreshing(false);
  }, []);
  useKeepFresh(useCallback(() => void load(), [load]));
  const reload = useCallback(async () => {
    setRefreshing(true);
    await load();
  }, [load]);
  /** Marks these (or all) as read here and on the server. If the server did not get it, the list is loaded again. */
  const read = useCallback(async (ids?: string[]) => {
    ++latest.current; // an answer still on its way does not know about this
    setRefreshing(false);
    setInbox((was) => {
      if (!was) return was;
      const items = was.items.map((x) => (x.read_at || (ids && !ids.includes(x.id)) ? x : { ...x, read_at: new Date().toISOString() }));
      return { items, unread: !ids ? 0 : was.unread === null ? null : was.unread - (unreadIn(was.items) - unreadIn(items)) };
    });
    if (!(await markRead(ids))) await load();
  }, [load]);
  return { items: inbox?.items ?? null, unread: inbox?.unread ?? null, failed, refreshing, reload, read };
}
