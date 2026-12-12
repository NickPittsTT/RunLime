import { z } from 'zod';
import { supabase } from './supabase';

// Slice 6.3: activity leaderboards (read only through the RPC; opt-in, D7).
export type Metric = 'km' | 'races';
export type Period = 'week' | 'month' | 'year';
export type Scope = 'everyone' | 'following';

const rowSchema = z.object({ rank: z.number(), user_id: z.string(), name: z.string(), value: z.coerce.number(), is_me: z.boolean() });
export type BoardRow = z.infer<typeof rowSchema>;
const choiceSchema = z.object({ opted_in: z.boolean(), prompted: z.boolean() });
export type LeaderboardChoice = z.infer<typeof choiceSchema>;

export async function loadBoard(metric: Metric, period: Period, scope: Scope): Promise<BoardRow[] | null> {
  const { data, error } = await supabase.rpc('activity_leaderboard', { p_metric: metric, p_period: period, p_scope: scope });
  const parsed = z.array(rowSchema).safeParse(data);
  return error || !parsed.success ? null : parsed.data;
}

export async function loadChoice(): Promise<LeaderboardChoice | null> {
  try {
    const { data, error } = await supabase.rpc('my_leaderboard_choice');
    const parsed = choiceSchema.safeParse(data);
    return error || !parsed.success ? null : parsed.data;
  } catch {
    return null;
  }
}

export async function setOptIn(on: boolean): Promise<void> {
  const { error } = await supabase.rpc('set_leaderboard_opt_in', { p_on: on });
  if (error) throw new Error(error.message);
}

export async function dismissPrompt(): Promise<void> {
  await supabase.rpc('dismiss_leaderboard_prompt');
}

export const formatValue = (metric: Metric, v: number) => (metric === 'km' ? `${v.toFixed(1)} km` : `${v} ${v === 1 ? 'race' : 'races'}`);

// Slice 6.4: club leaderboards (primary club, approved, opted-in members; hidden below the minimum size).
export type ClubMetric = 'km' | 'races' | 'turnout';
export type Basis = 'total' | 'per_member';
const clubRowSchema = z.object({ rank: z.number(), club_id: z.string(), club_name: z.string(), value: z.coerce.number(), members: z.number(), is_mine: z.boolean() });
export type ClubRow = z.infer<typeof clubRowSchema>;

export async function loadClubBoard(metric: ClubMetric, period: Period, basis: Basis): Promise<ClubRow[] | null> {
  const { data, error } = await supabase.rpc('club_leaderboard', { p_metric: metric, p_period: period, p_basis: basis });
  const parsed = z.array(clubRowSchema).safeParse(data);
  return error || !parsed.success ? null : parsed.data;
}

export const formatClubValue = (metric: ClubMetric, basis: Basis, v: number) =>
  metric === 'km' ? `${v.toFixed(1)} km` : metric === 'races' ? `${basis === 'per_member' ? v.toFixed(1) : v} races` : `${v.toFixed(1)} per race`;
