/**
 * Profiles, reports and (later in Phase 3) RSVPs, followers and clubs: labels and rules shared by web and app.
 */
import { z } from 'zod';

export * from './appLinks';

/** Self-declared, optional, profile only. It never changes speed checks (CLAUDE.md guardrail). */
export const RUNNER_LEVELS = [
  { value: 'casual', label: 'Casual', help: 'I run for fun and fitness.' },
  { value: 'club_runner', label: 'Club runner', help: 'I train regularly, often with a club.' },
  { value: 'competitive', label: 'Competitive', help: 'I race for times and places.' },
] as const;
export type RunnerLevel = (typeof RUNNER_LEVELS)[number]['value'];
export const RUNNER_LEVEL_NOTE = 'Just for your profile. It never changes how runs or times are checked.';

export function runnerLevelLabel(v: string | null | undefined): string | null {
  return RUNNER_LEVELS.find((l) => l.value === v)?.label ?? null;
}

export const REPORT_CATEGORIES = [
  { value: 'child_safety', label: 'A child may be at risk' },
  { value: 'sexual_content', label: 'Nudity or sexual content' },
  { value: 'harassment', label: 'Bullying or harassment' },
  { value: 'hate_or_violence', label: 'Hate or violence' },
  { value: 'impersonation', label: 'Pretending to be someone else' },
  { value: 'spam', label: 'Spam or scam' },
  { value: 'other', label: 'Something else' },
  { value: 'photo_of_me', label: 'This is a photo of me' },
  { value: 'child_identifiable', label: 'A child can be identified' },
] as const;
/** Reasons that only apply to photos; they hide the photo at once until a moderator reviews it. */
export const PHOTO_ONLY_REPORT_CATEGORIES = ['photo_of_me', 'child_identifiable'] as const;
/** Urgent reasons (matches report_is_urgent in Postgres): red in the admin console and listed first. */
export const URGENT_REPORT_CATEGORIES = ['child_safety', 'child_identifiable', 'photo_of_me'] as const;

/** The report reasons to offer for a target kind (photo-only reasons appear on photos only). */
export function reportCategoriesFor(kind: ReportTarget) {
  // An official results line (6.21): wrong details, a name someone wants removed, or someone else's line claimed.
  if (kind === 'result') return REPORT_CATEGORIES.filter((c) => c.value === 'other' || c.value === 'impersonation');
  return REPORT_CATEGORIES.filter(
    (c) => kind === 'photo' || !(PHOTO_ONLY_REPORT_CATEGORIES as readonly string[]).includes(c.value),
  );
}
export type ReportCategory = (typeof REPORT_CATEGORIES)[number]['value'];
export type ReportTarget = 'profile_photo' | 'profile' | 'club' | 'event' | 'general' | 'photo' | 'comment' | 'result';

export const reportSchema = z
  .object({
    category: z.enum(REPORT_CATEGORIES.map((c) => c.value) as [ReportCategory, ...ReportCategory[]], { message: 'Choose what is wrong.' }),
    targetKind: z.enum(['profile_photo', 'profile', 'club', 'event', 'general', 'photo', 'comment', 'result']),
    targetUserId: z.string().uuid().nullable().default(null),
    targetRef: z.string().max(200).nullable().default(null),
    details: z.string().trim().max(1000, 'Please keep it under 1,000 characters.').default(''),
  })
  .refine((r) => r.targetKind === 'photo' || !(PHOTO_ONLY_REPORT_CATEGORIES as readonly string[]).includes(r.category), {
    path: ['category'],
    message: 'This reason is only for photos.',
  })
  .refine((r) => r.targetKind !== 'general' || r.details.length >= 10, {
    path: ['details'],
    message: 'Please describe the concern in at least 10 characters.',
  });
export type ReportInput = z.infer<typeof reportSchema>;


// ---------------------------------------------------------------------------
// RSVPs (slice 2). Children are a number only (18+ rule): never names or ages.
// ---------------------------------------------------------------------------
export const RSVP_OPTIONS = [
  { value: 'going', label: 'Going' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'not_going', label: 'Not going' },
] as const;
export type RsvpStatus = (typeof RSVP_OPTIONS)[number]['value'];
export const RSVP_CHILDREN_NOTE = 'Children under 18 must be with an adult. We only keep the number, never names or ages.';

export function goingLabel(going: number, maybe = 0): string | null {
  const parts = [going > 0 ? `${going} going` : null, maybe > 0 ? `${maybe} maybe` : null].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

export const rsvpSchema = (maxAdults: number, maxChildren: number) =>
  z
    .object({
      status: z.enum(['going', 'maybe', 'not_going']),
      adults: z.number().int(),
      children: z.number().int(),
    })
    .superRefine((r, ctx) => {
      if (r.status === 'not_going') return;
      if (r.adults < 1 || r.adults > maxAdults) ctx.addIssue({ code: 'custom', path: ['adults'], message: `Adults: 1 to ${maxAdults}, including you.` });
      if (r.children < 0 || r.children > maxChildren) ctx.addIssue({ code: 'custom', path: ['children'], message: `Children: 0 to ${maxChildren}.` });
    });

// ---------------------------------------------------------------------------
// Sharing (6.5, message -04): share-sheet text and "Follow RunLime" links.
// ---------------------------------------------------------------------------
/** Share text: race facts, hashtag and the race page link only. Never a route, map, location or someone else's data. */
export function raceShareText(p: { name: string; date: string; url: string; hashtag?: string | null }): string {
  const tag = p.hashtag && /^#[A-Za-z0-9_]{1,40}$/.test(p.hashtag.trim()) ? ` ${p.hashtag.trim()}` : '';
  return `${p.name}, ${p.date}${tag}\n${p.url}`;
}

export const FOLLOW_LINKS = [
  { key: 'social.link_instagram', label: 'Instagram' },
  { key: 'social.link_facebook', label: 'Facebook' },
  { key: 'social.link_x', label: 'X' },
  { key: 'social.link_tiktok', label: 'TikTok' },
] as const;

/** The follow links that are set (https only), in a fixed order. */
export function followLinks(settings: Record<string, unknown> | null | undefined): { label: string; url: string }[] {
  return FOLLOW_LINKS.flatMap((l) => {
    const v = settings?.[l.key];
    return typeof v === 'string' && /^https:\/\/[^\s]+$/.test(v.trim()) ? [{ label: l.label, url: v.trim() }] : [];
  });
}
