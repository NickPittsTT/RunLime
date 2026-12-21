import { z } from 'zod';
import { supabase } from './supabase';

/**
 * Monthly challenge, friends part (message 2026-12-21-11 §9). Separate from the Coach store on purpose: the only thing
 * sent is "this account joined, this month", and only after the person turns it on. Never progress, never Coach data.
 */
const friend = z.object({ id: z.string(), display_name: z.string(), nickname: z.string().nullable().optional().transform((v) => v ?? null), avatar_path: z.string().nullable().optional().transform((v) => v ?? null) });
const reply = z.object({ sharing: z.boolean(), friends: z.array(friend) });
export type ChallengeFriends = z.infer<typeof reply>;

export async function challengeFriends(): Promise<ChallengeFriends> {
  const { data, error } = await supabase.rpc('challenge_friends');
  if (error) throw error;
  return reply.parse(data);
}
export async function shareChallenge(on: boolean): Promise<void> {
  const { error } = await supabase.rpc('share_challenge', { p_on: on });
  if (error) throw error;
}
