'use server';
import { redirect } from 'next/navigation';
import { callFunction } from '@/lib/functions';
import { createClient } from '@/lib/supabase/server';

export async function deleteMyAccount(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  if (formData.get('confirm') !== 'DELETE') return { error: 'Type DELETE to confirm.' };
  const supabase = await createClient();
  // The profile photo file is deleted first (the database does not delete stored files).
  await callFunction(supabase, 'profile-photo', { method: 'DELETE' }).catch(() => null);
  // Shared photos (6.7), chat images (6.27) and feedback screenshots (6.29) too: their files are removed before the account.
  await callFunction(supabase, 'photos', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) }).catch(() => null);
  await callFunction(supabase, 'chat-images', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) }).catch(() => null);
  await callFunction(supabase, 'feedback', { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) }).catch(() => null);
  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    return { error: /super admin/i.test(error.message) ? 'The super admin account cannot be deleted here.' : 'We could not delete your account. Please try again or contact support.' };
  }
  await supabase.auth.signOut();
  redirect('/delete-account?deleted=1');
}
