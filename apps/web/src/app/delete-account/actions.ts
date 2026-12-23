'use server';
import { redirect } from 'next/navigation';
import { callFunction } from '@/lib/functions';
import { createClient } from '@/lib/supabase/server';

export async function deleteMyAccount(_prev: { error?: string }, formData: FormData): Promise<{ error?: string }> {
  if (formData.get('confirm') !== 'DELETE') return { error: 'Type DELETE to confirm.' };
  const supabase = await createClient();
  // Stored files go first: profile photo, shared photos (6.7), chat images (6.27) and feedback screenshots (6.29).
  // FA-13: what can't be deleted now is written down by the server and deleted by its daily job; the person is told.
  const all = { method: 'POST', body: JSON.stringify({ action: 'delete_all' }) };
  const files = await Promise.all(
    ([['profile-photo', { method: 'DELETE' }], ['photos', all], ['chat-images', all], ['feedback', all]] as [string, RequestInit][]).map(([name, init]) =>
      callFunction(supabase, name, init).then((r) => r.ok, () => false),
    ),
  );
  const { error } = await supabase.rpc('delete_my_account');
  if (error) {
    return { error: /super admin/i.test(error.message) ? 'The super admin account cannot be deleted here.' : 'We could not delete your account. Please try again or contact support.' };
  }
  await supabase.auth.signOut();
  redirect(`/delete-account?deleted=1${files.every(Boolean) ? '' : '&files=later'}`);
}
