'use server';
import { revalidatePath } from 'next/cache';
import { coachRules, parseSeasonOverrides, type SeasonOverride } from '@runlime/shared/training';
import { requireAdmin } from '@/lib/auth';
import { friendlyError, type ActionResult } from '@/lib/errors';

/**
 * Move one Coach season for one year, or go back to the app's own dates (21-11 §8). Admins with MFA only (requireAdmin
 * and the database policy); the database checks the shape and records every change in the audit log.
 */
export async function saveSeasonOverride(_prev: ActionResult, formData: FormData): Promise<ActionResult> {
  const { supabase } = await requireAdmin('/admin/seasons');
  const season = String(formData.get('season')) as SeasonOverride['season'];
  const year = Number(formData.get('year'));
  const reset = formData.get('reset') === '1';
  if (!(coachRules.seasons.order as readonly string[]).includes(season) || !Number.isInteger(year)) return { error: 'Choose a season and year.' };
  const { data, error: readError } = await supabase.from('app_settings').select('value').eq('key', 'coach.season_overrides').maybeSingle();
  if (readError) return { error: friendlyError(readError) };
  const others = parseSeasonOverrides(data?.value).filter((o) => !(o.season === season && o.year === year));
  let next = others;
  if (!reset) {
    const entry = { season, year, starts_on: String(formData.get('starts_on') ?? ''), ends_on: String(formData.get('ends_on') ?? '') };
    if (!parseSeasonOverrides([entry]).length) return { error: 'Enter real dates: the start in that year, the end on or after the start.' };
    next = [...others, entry];
  }
  const { error } = await supabase.from('app_settings').update({ value: next }).eq('key', 'coach.season_overrides');
  if (error) return { error: friendlyError(error) };
  revalidatePath('/admin/seasons');
  return { ok: reset ? 'Back to the app’s own dates.' : 'Saved. Phones pick it up the next time they load settings.' };
}
