import { z } from 'zod';
import { supabase } from './supabase';

// Slice 6.9: achievement badges, bragging rights only. Plain text labels until approved artwork exists.
// Owner rule 2026-12-13-06: badges count race activity only (a tracked run at a race you checked in to, or your official result).
// Everyday runs and walks never count. counted_runs / counted_km in the progress mean race activity.
export const BADGES = {
  first_stride: { name: 'First Stride', how: 'Your first race: a tracked run at a race you checked in to, or your official result' },
  road_regular: { name: 'Road Regular', how: (p: Progress) => `${p.road_regular_runs} races run` },
  century_club: { name: 'Century Club', how: (p: Progress) => `${p.century_km} km run at races` },
  race_regular: { name: 'Race Regular', how: (p: Progress) => `${p.race_regular_checkins} race check-ins` },
  long_run_21k: { name: 'Long Run 21K', how: (p: Progress) => `One race of ${p.long_run_km} km or more` },
} as const;
export type BadgeKey = keyof typeof BADGES;
export const BADGE_ORDER: BadgeKey[] = ['first_stride', 'road_regular', 'century_club', 'race_regular', 'long_run_21k'];

const progressSchema = z.object({
  counted_runs: z.coerce.number(),
  counted_km: z.coerce.number(),
  check_ins: z.coerce.number(),
  admin_confirmed_check_ins: z.coerce.number(),
  road_regular_runs: z.coerce.number(),
  century_km: z.coerce.number(),
  race_regular_checkins: z.coerce.number(),
  long_run_km: z.coerce.number(),
});
export type Progress = z.infer<typeof progressSchema>;
const resultSchema = z.object({
  visible: z.boolean(),
  hidden: z.boolean().nullable().optional(),
  badges: z.array(z.object({ badge: z.enum(['first_stride', 'road_regular', 'century_club', 'race_regular', 'long_run_21k']), awarded_at: z.string() })),
  progress: progressSchema.nullable().optional(),
});
export type BadgesResult = z.infer<typeof resultSchema>;

export async function loadBadges(userId: string): Promise<BadgesResult | null> {
  try {
    const { data, error } = await supabase.rpc('user_badges_for', { p_user: userId });
    const parsed = resultSchema.safeParse(data);
    return error || !parsed.success ? null : parsed.data;
  } catch {
    return null;
  }
}

export async function setBadgesHidden(hidden: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_badges_hidden', { p_hidden: hidden });
  if (error) throw new Error(error.message);
}

export function howToEarn(key: BadgeKey, p: Progress): string {
  const h = BADGES[key].how;
  return typeof h === 'string' ? h : h(p);
}
