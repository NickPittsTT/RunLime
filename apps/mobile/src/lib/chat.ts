import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useRef } from 'react';
import { Alert, Linking } from 'react-native';
import { z } from 'zod';
import { callFunction } from './edgeFunctions';
import { countUsage } from './usage';
import { friendlyError } from './errors';
import { supabase } from './supabase';

/**
 * In-app chat (slice 6.27, owner message 2026-12-13-05). Every read and write goes through database functions that
 * check chat.enabled, the person's chat settings, blocks, suspensions and limits; images go through the chat-images
 * Edge Function, which strips metadata before storing them. Chats are encrypted in transit and at rest, but they are
 * not end-to-end encrypted (said in the chat help and the Privacy Policy).
 */
/** Shown on the chat list and in chat settings (owner: say plainly that chat is not end-to-end encrypted). */
export const CHAT_HELP =
  'Chats are encrypted on the way and on our servers, but they are not end-to-end encrypted. RunLime staff never read chats routinely: they see messages only when someone reports them (the reported messages and the ones just before). Be kind, and report or block anyone who makes you uncomfortable.';

export type Result<T> = { ok: true; data: T } | { ok: false; message: string; hint?: string };

async function rpc<T>(fn: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<Result<T>> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, message: friendlyError(error), hint: error.hint ?? undefined };
  const parsed = schema.safeParse(data);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, message: 'Something went wrong loading your chats. Please try again.' };
}

export const WHO_CAN_MESSAGE = ['everyone', 'following', 'mutual', 'nobody'] as const;
export type WhoCanMessage = (typeof WHO_CAN_MESSAGE)[number];
export const WHO_LABELS: Record<WhoCanMessage, string> = {
  everyone: 'Everyone',
  following: 'People I follow',
  mutual: 'People who follow each other',
  nobody: 'Nobody',
};

const settingsSchema = z.object({
  enabled: z.boolean(),
  who_can_message: z.enum(WHO_CAN_MESSAGE),
  notifications: z.boolean(),
  suspended_until: z.string().nullable(),
  max_group_members: z.number(),
  delete_for_everyone_minutes: z.number(),
  max_chars: z.number(),
});
export type ChatSettings = z.infer<typeof settingsSchema>;

const inboxItemSchema = z.object({
  id: z.string(),
  kind: z.enum(['direct', 'group']),
  muted: z.boolean(),
  status: z.string(),
  role: z.string(),
  title: z.string(),
  other_user_id: z.string().nullable(),
  other_avatar_path: z.string().nullable(),
  member_count: z.number(),
  last_message_at: z.string(),
  last: z
    .object({ body: z.string().nullable(), image: z.boolean(), deleted: z.boolean(), mine: z.boolean(), sender: z.string(), at: z.string() })
    .nullable(),
  unread: z.number(),
});
export type InboxItem = z.infer<typeof inboxItemSchema>;

const messageSchema = z.object({
  id: z.string(),
  sender_id: z.string().nullable(),
  sender: z.string(),
  mine: z.boolean(),
  body: z.string().nullable(),
  image_path: z.string().nullable(),
  image_width: z.number().nullable(),
  image_height: z.number().nullable(),
  deleted: z.boolean(),
  removed: z.boolean(),
  at: z.string(),
  status: z.enum(['sent', 'delivered']).nullable(),
});
export type ChatMessage = z.infer<typeof messageSchema>;

const memberSchema = z.object({ user_id: z.string(), name: z.string(), role: z.string(), status: z.string(), blocked: z.boolean() });
const threadSchema = z.object({
  conversation: z.object({
    id: z.string(),
    kind: z.enum(['direct', 'group']),
    status: z.string(),
    role: z.string(),
    muted: z.boolean(),
    title: z.string().nullable(),
    other_user_id: z.string().nullable(),
    members: z.array(memberSchema).nullable(),
    can_send: z.boolean(),
  }),
  messages: z.array(messageSchema),
});
export type ChatThread = z.infer<typeof threadSchema>;

const personSchema = z.object({ user_id: z.string(), name: z.string(), avatar_path: z.string().nullable(), reach: z.enum(['allowed', 'request']) });
export type ChatPerson = z.infer<typeof personSchema>;

export const loadChatSettings = () => rpc('my_chat_settings', {}, settingsSchema);
export const setWhoCanMessage = (who: WhoCanMessage) => rpc('set_chat_privacy', { p_who: who }, z.unknown());
export const setChatNotifications = (on: boolean) => rpc('set_chat_notifications', { p_on: on }, z.unknown());
export const loadInbox = (requests = false) => rpc('chat_inbox', { p_requests: requests }, z.array(inboxItemSchema));
/** Badge counts; never throws (an old build or no connection just shows no badge). */
export async function loadUnread(): Promise<Result<{ chats: number; requests: number }>> {
  try {
    return await rpc('chat_unread_count', {}, z.object({ chats: z.number(), requests: z.number() }));
  } catch {
    return { ok: false, message: '' };
  }
}
export const loadThread = (conversationId: string, before?: string) =>
  rpc('chat_messages', { p_conversation: conversationId, p_before: before ?? null }, threadSchema);
export const searchPeople = (query: string) => rpc('chat_people', { p_query: query }, z.array(personSchema));
export const startDirectChat = (userId: string) => rpc('start_direct_chat', { p_user: userId }, z.string());
export const createGroup = (title: string, userIds: string[]) => rpc('create_group_chat', { p_title: title, p_users: userIds }, z.string());
export const addGroupMembers = (conversationId: string, userIds: string[]) =>
  rpc('add_group_members', { p_conversation: conversationId, p_users: userIds }, z.number());
export const removeGroupMember = (conversationId: string, userId: string) =>
  rpc('remove_group_member', { p_conversation: conversationId, p_user: userId }, z.unknown());
export const leaveGroup = (conversationId: string) => rpc('leave_group_chat', { p_conversation: conversationId }, z.unknown());
export const answerRequest = (conversationId: string, accept: boolean) =>
  rpc('answer_chat_request', { p_conversation: conversationId, p_accept: accept }, z.unknown());
export const setMuted = (conversationId: string, muted: boolean) => rpc('set_chat_muted', { p_conversation: conversationId, p_muted: muted }, z.unknown());
export const hideChat = (conversationId: string) => rpc('hide_chat', { p_conversation: conversationId }, z.unknown());
export async function sendMessage(conversationId: string, body: string): Promise<Result<string>> {
  const r = await rpc('send_chat_message', { p_conversation: conversationId, p_body: body }, z.string());
  if (r.ok) countUsage('chat.send');
  return r;
}

/** Report reasons for chat (the server accepts only these). */
export const CHAT_REPORT_REASONS = [
  { value: 'harassment', label: 'Harassment or bullying' },
  { value: 'spam', label: 'Spam or scam' },
  { value: 'chat_sexual_content', label: 'Sexual content' },
  { value: 'minor_involved', label: 'May involve a minor' },
  { value: 'hate_or_violence', label: 'Hate or violence' },
  { value: 'impersonation', label: 'Pretending to be someone else' },
  { value: 'other', label: 'Something else' },
] as const;
export type ChatReportReason = (typeof CHAT_REPORT_REASONS)[number]['value'];

export const reportChat = (reason: ChatReportReason, target: { messageId?: string; conversationId?: string }, details: string) =>
  rpc('report_chat', { p_category: reason, p_message: target.messageId ?? null, p_conversation: target.messageId ? null : (target.conversationId ?? null), p_details: details }, z.string());

/** Delete for me, or for everyone (own message, within the time limit; also removes an image file). */
export async function deleteMessage(messageId: string, forEveryone: boolean): Promise<Result<true>> {
  try {
    const res = await callFunction(`chat-images?message=${encodeURIComponent(messageId)}&for=${forEveryone ? 'everyone' : 'me'}`, { method: 'DELETE' });
    if (res.ok) return { ok: true, data: true };
    const body = (await res.json().catch(() => ({}))) as { message?: string };
    return { ok: false, message: body.message ?? 'We could not delete that message. Please try again.' };
  } catch {
    return { ok: false, message: 'We could not delete that message. Check your connection and try again.' };
  }
}

/** Account deletion: remove chat image files first (the rows go with the account). */
export async function deleteAllChatImages(): Promise<boolean> {
  try {
    return (await callFunction('chat-images', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) })).ok;
  } catch {
    return false;
  }
}

export interface PickedChatImage {
  uri: string;
  width: number;
  height: number;
}

/**
 * Pick one of your own photos with the system picker (no media permission needed) and re-encode it on the phone:
 * longest side and JPEG quality from settings chat.image_max_px / chat.image_quality (owner, 14 Dec: smaller files for
 * the free storage plan). Re-encoding drops location and other metadata; the server strips metadata again.
 */
export async function pickChatImage(maxPx = 1280, quality = 0.7): Promise<PickedChatImage | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const resize = asset.width >= asset.height ? { width: Math.min(asset.width, maxPx) } : { height: Math.min(asset.height, maxPx) };
  const out = await manipulateAsync(asset.uri, [{ resize }], { compress: quality, format: SaveFormat.JPEG });
  return { uri: out.uri, width: out.width, height: out.height };
}

const IMAGE_MESSAGES: Record<string, string> = {
  too_large: 'That photo is too large. Try another one.',
  not_a_photo: 'That file is not a photo we can use. Try another one.',
  bad_size: 'That photo is too small or too large. Try another one.',
};

export async function sendImage(conversationId: string, image: PickedChatImage, caption: string): Promise<Result<string>> {
  const form = new FormData();
  form.append('image', { uri: image.uri, name: 'image.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('conversation_id', conversationId);
  form.append('caption', caption.trim());
  try {
    const res = await callFunction('chat-images', { method: 'POST', body: form });
    const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; message?: string };
    if (res.ok && body.id) {
      countUsage('chat.send_photo');
      return { ok: true, data: body.id };
    }
    return { ok: false, message: IMAGE_MESSAGES[body.error ?? ''] ?? body.message ?? 'We could not send your photo. Please try again.' };
  } catch {
    return { ok: false, message: 'We could not send your photo. Check your connection and try again.' };
  }
}

/** Splits text into plain parts and web links, so links can open behind a "leaving RunLime" warning. */
export function linkParts(text: string): { text: string; url?: string }[] {
  const parts: { text: string; url?: string }[] = [];
  const re = /\b((?:https?:\/\/|www\.)[^\s<>"]+[^\s<>".,!?;:)\]'])/gi;
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start) });
    const raw = m[1] ?? '';
    parts.push({ text: raw, url: /^https?:\/\//i.test(raw) ? raw : `https://${raw}` });
    last = start + raw.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Links open only after a "leaving RunLime" warning (owner message 2026-12-13-05). */
export function openLinkWithWarning(url: string) {
  let host = url;
  try {
    host = new URL(url).host;
  } catch {
    // keep the raw text
  }
  Alert.alert('You are leaving RunLime', `This link opens ${host} in your browser. RunLime doesn't check links people send. Only open it if you trust it.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Open link', onPress: () => void Linking.openURL(url).catch(() => undefined) },
  ]);
}

/** "You: See you there", "Photo", "Message deleted". */
export function previewText(item: InboxItem): string {
  const last = item.last;
  if (!last) return item.kind === 'group' ? `${item.member_count} people` : '';
  const text = last.deleted ? 'Message deleted' : last.body ?? (last.image ? 'Photo' : '');
  const who = last.mine ? 'You' : item.kind === 'group' ? last.sender : '';
  return who ? `${who}: ${text}` : text;
}

/** Can this message still be deleted for everyone? */
export function canDeleteForEveryone(m: ChatMessage, minutes: number, now = Date.now()): boolean {
  return m.mine && !m.deleted && !m.removed && now - new Date(m.at).getTime() <= minutes * 60_000;
}

/**
 * Live updates for an open chat: Supabase Realtime (the database's own rules decide who receives a message), with a
 * slow poll as the fallback when Realtime is unavailable or over the free-tier limits.
 */
export function useChatLive(conversationId: string | null, onChange: () => void, pollMs = 15_000) {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  }, [onChange]);
  useEffect(() => {
    if (!conversationId) return;
    const timer = setInterval(() => cb.current(), pollMs);
    const channel = supabase
      .channel(`chat:${conversationId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${conversationId}` }, () => cb.current())
      .subscribe();
    return () => {
      clearInterval(timer);
      void supabase.removeChannel(channel);
    };
  }, [conversationId, pollMs]);
}
