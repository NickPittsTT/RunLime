'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { friendlyError, type ActionResult } from '@/lib/errors';
import { createClient } from '@/lib/supabase/server';

// Slice 6.21: official results. The browser reads the CSV; the rows are checked again here and in the database.
// Used by the admin console and (owner message 2026-12-13-06 §1.4) by verified organisers for their own races; the
// database decides who may (can_publish_results). `back` only chooses which page to return to.
const backSchema = z.enum(['admin', 'organiser']).catch('admin');
const pageFor = (back: 'admin' | 'organiser', id: string) => (back === 'organiser' ? `/organiser/events/${id}` : `/admin/events/${id}`);
const rowSchema = z.object({
  place: z.number().int().positive().nullable(),
  bib: z.string().max(20).nullable(),
  name: z.string().trim().min(1).max(100),
  category: z.string().max(40).nullable(),
  distance: z.string().max(20).nullable(),
  time_s: z.number().int().positive().max(172800).nullable(),
});

export async function importResultsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const eventId = z.uuid().safeParse(formData.get('event'));
  if (!eventId.success) return { error: 'Race not found.' };
  const back = backSchema.parse(formData.get('back'));
  if (formData.get('permission') !== 'yes') return { error: 'Tick that you have the right to publish these results.' };
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get('rows') ?? ''));
  } catch {
    return { error: 'Choose a CSV file first.' };
  }
  const rows = z.array(rowSchema).min(1).max(20000).safeParse(raw);
  if (!rows.success) return { error: 'Some rows could not be read. Check the file and try again.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_import_results', {
    p_event: eventId.data,
    p_rows: rows.data,
    p_permission: true,
    p_note: String(formData.get('note') ?? '').slice(0, 200) || null,
  });
  if (error) return { error: friendlyError(error) };
  revalidatePath(pageFor(back, eventId.data));
  redirect(`${pageFor(back, eventId.data)}?results=uploaded`);
}

export async function removeResultsAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const eventId = z.uuid().safeParse(formData.get('event'));
  if (!eventId.success) return { error: 'Race not found.' };
  const back = backSchema.parse(formData.get('back'));
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_remove_results', { p_event: eventId.data });
  if (error) return { error: friendlyError(error) };
  revalidatePath(pageFor(back, eventId.data));
  redirect(`${pageFor(back, eventId.data)}?results=removed`);
}

/** Removal on request: one line (audited without the name). */
export async function removeResultLineAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const eventId = z.uuid().safeParse(formData.get('event'));
  const line = z.uuid().safeParse(formData.get('line'));
  if (!eventId.success || !line.success) return { error: 'Result not found.' };
  const back = backSchema.parse(formData.get('back'));
  const reason = String(formData.get('reason') ?? '').trim().slice(0, 200) || 'Removed on request';
  const supabase = await createClient();
  const { error } = await supabase.rpc('remove_official_result', { p_id: line.data, p_reason: reason });
  if (error) return { error: friendlyError(error) };
  revalidatePath(pageFor(back, eventId.data));
  redirect(`${pageFor(back, eventId.data)}?results=line-removed`);
}

// Slice 6.23: sponsored finisher cards (off for everyone until `share.sponsored_cards_enabled` is on).
export async function setFinisherSponsorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const eventId = z.uuid().safeParse(formData.get('event'));
  if (!eventId.success) return { error: 'Race not found.' };
  if (formData.get('permission') !== 'yes') return { error: 'Tick that the sponsor and the organiser agreed to this.' };
  const name = String(formData.get('name') ?? '').trim();
  if (name.length < 1 || name.length > 60) return { error: 'Sponsor name: 1 to 60 characters.' };
  const line = String(formData.get('line') ?? '').trim().slice(0, 80);
  const logo = String(formData.get('logo') ?? '');
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_set_finisher_sponsor', { p_event: eventId.data, p_name: name, p_line: line || null, p_logo_path: logo || null, p_permission: true });
  if (error) return { error: friendlyError(error) };
  revalidatePath(`/admin/events/${eventId.data}`);
  redirect(`/admin/events/${eventId.data}?sponsor=saved`);
}

export async function clearFinisherSponsorAction(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const eventId = z.uuid().safeParse(formData.get('event'));
  if (!eventId.success) return { error: 'Race not found.' };
  const supabase = await createClient();
  const { error } = await supabase.rpc('admin_clear_finisher_sponsor', { p_event: eventId.data });
  if (error) return { error: friendlyError(error) };
  revalidatePath(`/admin/events/${eventId.data}`);
  redirect(`/admin/events/${eventId.data}?sponsor=removed`);
}
