'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { callFunction } from '@/lib/functions';
import { createClient } from '@/lib/supabase/server';

const NO_MFA = 'You do not have permission to do that. Confirm your authenticator code and try again.';

/** Slice 6.11: approve a photo waiting under the approval switch (audit-logged). */
export async function approvePhotoAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_approve_photo', { p_photo: String(formData.get('photoId')) });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/photos');
  redirect('/admin/photos?done=approved');
}

/** Removes a waiting photo (row + both files) through the photos function. Audit-logged. */
export async function removeWaitingPhotoAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const note = String(formData.get('note') ?? '').trim();
  if (note.length < 3) return { error: 'Add a short note (kept in the audit log).' };
  const supabase = await createClient();
  const res = await callFunction(supabase, 'photos', {
    method: 'POST',
    body: JSON.stringify({ action: 'admin_remove', photoId: String(formData.get('photoId')), note }),
  }).catch(() => null);
  if (!res?.ok) return { error: res?.status === 403 ? NO_MFA : 'The photo could not be removed. Please try again.' };
  revalidatePath('/admin/photos');
  redirect('/admin/photos?done=removed');
}
