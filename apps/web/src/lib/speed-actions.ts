'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

const Decision = z.object({ kind: z.enum(['run', 'time']).default('run'), run: z.string().uuid(), decision: z.enum(['approve', 'exclude']), note: z.string().trim().min(3).max(500) });
const Verify = z.object({ user: z.string().uuid(), verified: z.enum(['true', 'false']), note: z.string().trim().min(5).max(500) });

/** Phase 6.1/6.2: approve or exclude a run or community time in the speed review queue (note required, audit-logged). */
export async function reviewRunSpeedAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = Decision.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Add a short note (3 to 500 characters).' };
  const { kind, run, decision, note } = parsed.data;
  const supabase = await createClient();
  const { error } =
    kind === 'time'
      ? await supabase.rpc('review_time_speed', { p_time: run, p_approve: decision === 'approve', p_note: note })
      : await supabase.rpc('review_run_speed', { p_run: run, p_approve: decision === 'approve', p_note: note });
  if (error) return { error: friendlyError(error) };
  // No revalidate here: the confirmation stays on screen; the queue updates on the next page load.
  const what = kind === 'time' ? 'time' : 'run';
  return { ok: decision === 'approve' ? `Approved: this ${what} now counts.` : `Excluded: this ${what} does not count.` };
}

/** Verified runner on or off (admin judgement, D8). Verified runners skip the review tier only. */
export async function setVerifiedRunnerAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = Verify.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'Add a note saying why (5 to 500 characters).' };
  const { user, verified, note } = parsed.data;
  const supabase = await createClient();
  const { error } = await supabase.rpc('set_verified_runner', { p_user: user, p_verified: verified === 'true', p_note: note });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/users');
  revalidatePath('/admin/speed');
  return { ok: verified === 'true' ? 'Verified runner. Their runs between the two paces now count without review.' : 'No longer a verified runner.' };
}
