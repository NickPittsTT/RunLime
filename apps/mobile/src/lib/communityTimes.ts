import { z } from 'zod';
import { supabase } from './supabase';

/** Community times (Phase 6.2): the race's board and sharing a time. Everything goes through checked functions. */
const boardRow = z.object({
  id: z.string(),
  user_id: z.string(),
  name: z.string(),
  distance_km: z.coerce.number(),
  source: z.enum(['tracked', 'typed']),
  time_seconds: z.number(),
  pace_sec_per_km: z.number(),
  is_mine: z.boolean(),
  status: z.enum(['counted', 'review', 'approved', 'excluded', 'rejected']).nullable(),
});
export type BoardRow = z.infer<typeof boardRow>;

const options = z.object({
  checked_in: z.boolean(),
  open: z.boolean(),
  distances: z.array(z.object({ km: z.coerce.number(), label: z.string() })),
  runs: z.array(z.object({ id: z.string(), started_at: z.string(), distance_m: z.number(), moving_seconds: z.number() })),
});
export type ShareOptions = z.infer<typeof options>;

export async function loadBoard(eventId: string): Promise<{ rows: BoardRow[]; options: ShareOptions | null } | null> {
  const [board, opts] = await Promise.all([
    supabase.rpc('community_board', { p_event: eventId }),
    supabase.rpc('my_community_share_options', { p_event: eventId }),
  ]);
  if (board.error) return null;
  const rows = z.array(boardRow).safeParse(board.data);
  const o = options.safeParse(opts.data);
  return { rows: rows.success ? rows.data : [], options: o.success ? o.data : null };
}

export async function shareTime(eventId: string, distanceKm: number, share: { source: 'tracked'; runId: string } | { source: 'typed'; seconds: number }) {
  const { error } = await supabase.rpc('share_community_time', {
    p_event: eventId,
    p_distance_km: distanceKm,
    p_source: share.source,
    p_run: share.source === 'tracked' ? share.runId : null,
    p_time_seconds: share.source === 'typed' ? share.seconds : null,
  });
  return error;
}

export async function withdrawTime(id: string) {
  const { error } = await supabase.rpc('withdraw_community_time', { p_id: id });
  return error;
}
