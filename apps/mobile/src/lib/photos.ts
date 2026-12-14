import { File, Paths } from 'expo-file-system';
import { SaveFormat, manipulateAsync } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import * as Sharing from 'expo-sharing';
import { z } from 'zod';
import { callFunction } from './edgeFunctions';
import { countUsage } from './usage';
import { friendlyError } from './errors';
import { supabase } from './supabase';

/**
 * Shared photos (slice 6.7, post-moderation). Everything goes through RPCs that apply account privacy, blocks and
 * hidden photos on the server; files are read through short-lived signed links (`useSignedUri('photos', path)`).
 */
const cardSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  name: z.string(),
  avatar_path: z.string().nullable(),
  event_id: z.string().nullable(),
  event_name: z.string().nullable(),
  event_starts_at: z.string().nullable().optional(),
  event_timezone: z.string().nullable().optional(),
  path: z.string(),
  thumb_path: z.string(),
  width: z.number(),
  height: z.number(),
  caption: z.string().nullable(),
  comments_enabled: z.boolean(),
  created_at: z.string(),
  like_count: z.number(),
  liked: z.boolean(),
  comment_count: z.number(),
  is_mine: z.boolean(),
  hidden: z.boolean().nullable(),
  awaiting_approval: z.boolean().nullish(),
});
export type PhotoCard = z.infer<typeof cardSchema>;

const commentSchema = z.object({ id: z.string(), user_id: z.string(), name: z.string(), body: z.string(), created_at: z.string(), is_mine: z.boolean() });
export type PhotoComment = z.infer<typeof commentSchema>;
const detailSchema = cardSchema.extend({ comments: z.array(commentSchema) });
export type PhotoDetail = z.infer<typeof detailSchema>;

type Result<T> = { ok: true; data: T } | { ok: false; message: string };

async function rpc<T>(fn: string, args: Record<string, unknown>, schema: z.ZodType<T>): Promise<Result<T>> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) return { ok: false, message: friendlyError(error) };
  const parsed = schema.safeParse(data);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, message: 'Something went wrong loading photos. Please try again.' };
}

export const loadFeed = (before?: string) => rpc('photo_feed', { p_before: before ?? null }, z.array(cardSchema));
export const loadProfilePhotos = (userId: string) =>
  rpc('profile_photos', { p_user: userId }, z.object({ visible: z.boolean(), photos: z.array(cardSchema) }));
export const loadRaceGallery = (eventId: string) =>
  rpc('race_gallery', { p_event: eventId }, z.object({ can_post: z.boolean(), photos: z.array(cardSchema) }));
export const loadPhoto = (photoId: string) => rpc('photo_detail', { p_photo: photoId }, detailSchema);
export async function likePhoto(photoId: string, like: boolean): Promise<Result<number>> {
  const r = await rpc('like_photo', { p_photo: photoId, p_like: like }, z.number());
  if (r.ok && like) countUsage('photo.cheer');
  return r;
}
export const addComment = (photoId: string, body: string) => rpc('add_photo_comment', { p_photo: photoId, p_body: body }, z.string());
export const deleteComment = (commentId: string) => rpc('delete_photo_comment', { p_comment: commentId }, z.unknown());
export const setCommentsEnabled = (photoId: string, enabled: boolean) => rpc('set_photo_comments', { p_photo: photoId, p_enabled: enabled }, z.unknown());

/** Deletes one of your photos (row and both files). */
export async function deletePhoto(photoId: string): Promise<boolean> {
  try {
    return (await callFunction(`photos?id=${encodeURIComponent(photoId)}`, { method: 'DELETE' })).ok;
  } catch {
    return false;
  }
}

/** Account deletion: removes every photo file first (the rows go with the account). */
export async function deleteAllPhotos(): Promise<boolean> {
  try {
    return (await callFunction('photos', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) })).ok;
  } catch {
    return false;
  }
}

export interface PickedPhoto {
  photoUri: string;
  thumbUri: string;
  width: number;
  height: number;
}

/**
 * Pick one photo with the system picker (no media permission needed) and re-encode it on the phone: longest side
 * `maxPx` plus a 400 px thumbnail, JPEG at `quality`. Re-encoding drops location and other metadata; the server
 * strips metadata again before storing.
 */
export async function pickPhoto(maxPx: number, quality: number): Promise<PickedPhoto | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1, exif: false });
  const asset = picked.canceled ? null : picked.assets[0];
  if (!asset) return null;
  const longest = (w: number, h: number, max: number) => (w >= h ? { width: Math.min(w, max) } : { height: Math.min(h, max) });
  const full = await manipulateAsync(asset.uri, [{ resize: longest(asset.width, asset.height, maxPx) }], { compress: quality, format: SaveFormat.JPEG });
  const thumb = await manipulateAsync(asset.uri, [{ resize: longest(asset.width, asset.height, 400) }], { compress: quality, format: SaveFormat.JPEG });
  return { photoUri: full.uri, thumbUri: thumb.uri, width: full.width, height: full.height };
}

const UPLOAD_MESSAGES: Record<string, string> = {
  too_large: 'That photo is too large. Try another one.',
  not_a_photo: 'That file is not a photo we can use. Try another one.',
  bad_size: 'That photo is too small or too large. Try another one.',
};

/** Posts a picked photo. `disclaimerVersion` is sent only because the runner ticked the statement for this upload. */
export async function postPhoto(p: PickedPhoto, opts: { eventId: string | null; caption: string; disclaimerVersion: string }): Promise<Result<string>> {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files.
  form.append('photo', { uri: p.photoUri, name: 'photo.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('thumb', { uri: p.thumbUri, name: 'thumb.jpg', type: 'image/jpeg' } as unknown as Blob);
  form.append('disclaimer', 'accepted');
  form.append('disclaimer_version', opts.disclaimerVersion);
  form.append('caption', opts.caption.trim());
  if (opts.eventId) form.append('event_id', opts.eventId);
  try {
    const res = await callFunction('photos', { method: 'POST', body: form });
    const body = (await res.json().catch(() => ({}))) as { id?: string; error?: string; message?: string };
    if (res.ok && body.id) {
      countUsage('photo.post');
      return { ok: true, data: body.id };
    }
    return { ok: false, message: UPLOAD_MESSAGES[body.error ?? ''] ?? body.message ?? 'We could not post your photo. Please try again.' };
  } catch {
    return { ok: false, message: 'We could not post your photo. Check your connection and try again.' };
  }
}

/**
 * Share one of your OWN photos through the phone's share sheet (6.5). The stored file has no metadata (the server strips it),
 * so no location leaves with it. The screen offers this only for the owner's photos.
 */
export async function shareOwnPhoto(photoId: string, signedUrl: string): Promise<boolean> {
  try {
    const file = new File(Paths.cache, `runlime-photo-${photoId.slice(0, 8)}.jpg`);
    if (file.exists) file.delete();
    const saved = await File.downloadFileAsync(signedUrl, file);
    await Sharing.shareAsync(saved.uri, { mimeType: 'image/jpeg', dialogTitle: 'Share photo', UTI: 'public.jpeg' });
    return true;
  } catch {
    return false;
  }
}

// Owner message 2026-12-13-06: one photo reaction, default "Cheer" (lime icon + count, one per person, tap again to undo).
// The style is a setting (photos.reaction_style) so the owner can change it after trying it. Never "Like" wording.
export const REACTION_STYLES = {
  cheer: { label: 'Cheer', done: 'Cheered', one: 'cheer', many: 'cheers', icon: 'sparkles' as const },
} as const;
export type ReactionStyle = (typeof REACTION_STYLES)[keyof typeof REACTION_STYLES];
export function reactionStyle(setting: unknown): ReactionStyle {
  return typeof setting === 'string' && setting in REACTION_STYLES ? REACTION_STYLES[setting as keyof typeof REACTION_STYLES] : REACTION_STYLES.cheer;
}
/** What the count means: only the number and "you", never who else. */
export function reactionSummary(style: ReactionStyle, count: number, mine: boolean): string {
  if (count <= 0) return `No ${style.many} yet`;
  if (mine) return count === 1 ? `You ${style.done.toLowerCase()}` : `You and ${count - 1} ${count - 1 === 1 ? 'other' : 'others'}`;
  return `${count} ${count === 1 ? style.one : style.many}`;
}
