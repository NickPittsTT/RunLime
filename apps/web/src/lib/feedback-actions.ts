'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { callFunction } from '@/lib/functions';
import { createClient } from '@/lib/supabase/server';

const Close = z.object({ id: z.string().uuid(), note: z.string().trim().max(1000).optional() });

/** Slice 6.29: close pilot feedback, with an optional note (the sender sees it in their data download). */
export async function closeFeedbackAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = Close.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'The note can be up to 1,000 characters.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_close_feedback', { p_id: parsed.data.id, p_note: parsed.data.note ?? null });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/feedback');
  return { ok: 'Closed.' };
}

/** Retention: closed feedback with a screenshot, past feedback.retention_months. The Edge Function deletes files first. */
export async function purgeExpiredFeedbackAction(_prev: ActionResult): Promise<ActionResult> {
  const supabase = await createClient();
  const res = await callFunction(supabase, 'feedback', { method: 'POST', body: JSON.stringify({ action: 'purge_expired' }) }).catch(() => null);
  if (!res?.ok) return { error: 'We could not delete them. Please try again.' };
  const body = (await res.json().catch(() => ({}))) as { deleted?: number };
  revalidatePath('/admin/feedback');
  return { ok: body.deleted ? `Deleted ${body.deleted} expired feedback item${body.deleted === 1 ? '' : 's'} and their screenshots.` : 'Nothing to delete.' };
}

const Question = z.object({
  id: z.string().regex(/^[a-z0-9_]{1,20}$/),
  kind: z.enum(['single', 'multi', 'text']),
  text: z.string().trim().min(3).max(300),
  options: z.array(z.string().trim().min(1).max(120)).min(2).max(12).optional(),
});
const SaveSurvey = z.object({
  id: z.string().uuid().optional().or(z.literal('')),
  title: z.string().trim().min(3, 'Give the survey a title (3–120 characters).').max(120),
  intro: z.string().trim().max(1000).optional(),
  questions: z.string().min(2),
  opens_at: z.string().optional(),
  closes_at: z.string().optional(),
});

/** "2027-01-20T06:00" typed in the console is Port of Spain time (UTC−4, no daylight saving). */
function portOfSpain(local: string | undefined): string | null {
  if (!local) return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw new Error('date');
  return new Date(`${local}:00-04:00`).toISOString();
}

/** Create or change a survey (questions as JSON); dates in Port of Spain time. Empty "opens" keeps it a draft. */
export async function saveSurveyAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = SaveSurvey.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the survey details.' };
  let questions: unknown;
  try {
    questions = JSON.parse(parsed.data.questions);
  } catch {
    return { error: 'The questions are not valid JSON.' };
  }
  const q = z.array(Question).min(1).max(12).safeParse(questions);
  if (!q.success) return { error: 'Check the questions: 1 to 12, each with an id (a–z, 0–9, _), a kind (single, multi or text), text, and 2 to 12 options for single or multi.' };
  let opens: string | null;
  let closes: string | null;
  try {
    opens = portOfSpain(parsed.data.opens_at || undefined);
    closes = portOfSpain(parsed.data.closes_at || undefined);
  } catch {
    return { error: 'Check the dates.' };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_save_survey', {
    p_id: parsed.data.id || null,
    p_title: parsed.data.title,
    p_intro: parsed.data.intro ?? null,
    p_questions: q.data,
    p_opens_at: opens,
    p_closes_at: closes,
  });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/surveys');
  return { ok: opens ? 'Saved and scheduled.' : 'Saved as a draft (no opening date, so nobody sees it).' };
}

/** After the pilot review: unlink every answer from its account. The survey closes for good. */
export async function anonymiseSurveyAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const id = z.string().uuid().safeParse(formData.get('id'));
  if (!id.success || formData.get('confirm') !== 'on') return { error: 'Tick the box to confirm.' };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('admin_anonymise_survey', { p_survey: id.data });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/surveys');
  return { ok: `Done: ${Number(data ?? 0)} answers are no longer linked to accounts.` };
}
