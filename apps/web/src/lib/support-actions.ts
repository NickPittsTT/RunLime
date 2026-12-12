'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

const Close = z.object({ id: z.string().uuid(), note: z.string().trim().max(1000).optional() });

/** Slice 6.0 (D12): close a support message, with an optional note (the sender sees it in their data download). */
export async function closeSupportRequestAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = Close.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: 'The note can be up to 1,000 characters.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_close_support_request', { p_id: parsed.data.id, p_note: parsed.data.note ?? null });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/support');
  return { ok: 'Closed.' };
}
