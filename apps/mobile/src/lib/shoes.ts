import { z } from 'zod';
import { supabase } from './supabase';

// Slice 6.17: shoe mileage. Private to the runner; km = km before RunLime + runs logged on the pair.
const shoeSchema = z.object({
  id: z.string(),
  name: z.string(),
  is_default: z.boolean(),
  start_km: z.coerce.number(),
  reminder_km: z.coerce.number(),
  retired: z.boolean(),
  km: z.coerce.number(),
  runs: z.coerce.number(),
});
export type Shoe = z.infer<typeof shoeSchema>;

export async function loadShoes(): Promise<Shoe[] | null> {
  try {
    const { data, error } = await supabase.rpc('my_shoes');
    const parsed = z.array(shoeSchema).safeParse(data);
    return error || !parsed.success ? null : parsed.data;
  } catch {
    return null;
  }
}

export async function saveShoe(s: { id: string | null; name: string; startKm: number; reminderKm: number | null; isDefault: boolean; retired?: boolean }): Promise<void> {
  const { error } = await supabase.rpc('save_shoe', {
    p_id: s.id,
    p_name: s.name,
    p_start_km: s.startKm,
    p_reminder_km: s.reminderKm,
    p_default: s.isDefault,
    p_retired: s.retired ?? false,
  });
  if (error) throw new Error(error.message);
}

export async function deleteShoe(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_shoe', { p_id: id });
  if (error) throw new Error(error.message);
}

export async function setRunShoe(runId: string, shoeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('set_run_shoe', { p_run: runId, p_shoe: shoeId });
  if (error) throw new Error(error.message);
}

/** True when an active pair has reached its reminder distance. */
export function dueForReplacement(s: Shoe): boolean {
  return !s.retired && s.km >= s.reminder_km;
}
