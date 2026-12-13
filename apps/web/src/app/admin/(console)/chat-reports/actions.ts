'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

/** Chat moderation (slice 6.27). Every action runs as the admin (MFA) and is audit-logged in the database. */
const back = (reportId: string, done: string) => {
  revalidatePath('/admin/chat-reports');
  redirect(`/admin/chat-reports?report=${encodeURIComponent(reportId)}&done=${done}`);
};

export async function warnAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const reportId = String(formData.get('reportId'));
  const { error } = await supabase.rpc('admin_chat_warn', { p_report: reportId, p_message: String(formData.get('message') ?? '') });
  if (error) return { error: friendlyError(error) };
  back(reportId, 'warned');
  return {};
}

export async function removeMessageAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const reportId = String(formData.get('reportId'));
  const { error } = await supabase.rpc('admin_remove_chat_message', { p_message: String(formData.get('messageId')), p_report: reportId, p_note: 'Breaks the community rules' });
  if (error) return { error: friendlyError(error) };
  back(reportId, 'removed');
  return {};
}

export async function suspendChatAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const reportId = String(formData.get('reportId'));
  const days = Number(formData.get('days') ?? 0);
  const { error } = await supabase.rpc('admin_suspend_chat', { p_user: String(formData.get('userId')), p_days: Number.isFinite(days) ? days : 0, p_reason: String(formData.get('reason') ?? '') });
  if (error) return { error: friendlyError(error) };
  back(reportId, 'chat_suspended');
  return {};
}

export async function suspendAccountAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  if (formData.get('confirm') !== 'SUSPEND') return { error: 'Type SUSPEND to confirm.' };
  const supabase = await createClient();
  const reportId = String(formData.get('reportId'));
  const { error } = await supabase.rpc('admin_suspend_account', { p_user: String(formData.get('userId')), p_reason: String(formData.get('reason') ?? '') });
  if (error) return { error: friendlyError(error) };
  back(reportId, 'account_suspended');
  return {};
}

export async function closeReportAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const status = String(formData.get('status'));
  const { error } = await supabase.rpc('admin_resolve_report', { p_report: String(formData.get('reportId')), p_status: status, p_note: String(formData.get('note') ?? '') });
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/chat-reports');
  redirect(`/admin/chat-reports?done=${status === 'dismissed' ? 'dismissed' : 'actioned'}`);
}
