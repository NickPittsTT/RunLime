import { z } from 'zod';
import { askedOnce } from './askedOnce';
import type { PublicSettings } from './settings';
import { supabase } from './supabase';

// Phase 7 Coach v1 (owner message 2026-12-21-06 §5, map C-22). Every account ticks the activity notice once per
// version: at sign-up, and existing accounts on their next app open. Recorded server-side as consent activity_terms.
export const activityNoticeSchema = z.object({ title: z.string(), body: z.string(), tick: z.string() });
export type ActivityNotice = z.infer<typeof activityNoticeSchema>;
const statusSchema = z.union([
  z.object({ required: z.literal(false) }).passthrough(),
  z.object({ required: z.literal(true), version: z.string(), notice: activityNoticeSchema }),
]);
export type ActivityStatus = z.infer<typeof statusSchema>;

const asked = askedOnce();

/** Whether the signed-in person must still tick the notice. Offline or on error: not blocked (asked next time). */
export async function loadActivityStatus(user: string | undefined): Promise<ActivityStatus> {
  if (asked.settled(user)) return { required: false };
  try {
    const { data, error } = await supabase.rpc('activity_notice');
    const parsed = statusSchema.safeParse(error ? null : data);
    if (!parsed.success) return { required: false };
    if (!parsed.data.required) asked.settle(user);
    return parsed.data;
  } catch {
    return { required: false };
  }
}

export async function acceptActivityNotice(version: string, user: string | undefined): Promise<void> {
  const { error } = await supabase.rpc('accept_activity_notice', { p_version: version });
  if (error) throw new Error(error.message);
  asked.settle(user);
}

/** The notice from public settings, for the sign-up screen (before the account exists). */
export function signupActivityNotice(settings: PublicSettings | null): { version: string; notice: ActivityNotice } | null {
  const version = settings?.['activity.notice_version'];
  const notice = activityNoticeSchema.safeParse(settings?.['activity.notice']);
  return typeof version === 'string' && notice.success ? { version, notice: notice.data } : null;
}

/** Tests only. */
export function resetActivityCache(): void {
  asked.reset();
}
