import { z } from 'zod';
import { supabase } from './supabase';

// Slice 6.0: pilot notice (D11). While the pilot is on, each runner ticks the current version once.
export const noticeSchema = z.object({
  title: z.string(),
  intro: z.string(),
  points: z.array(z.string()),
  tick: z.string(),
});
const statusSchema = z.union([
  z.object({ required: z.literal(false) }).passthrough(),
  z.object({
    required: z.literal(true),
    version: z.string(),
    notice: noticeSchema,
  }),
]);
export type PilotNotice = z.infer<typeof noticeSchema>;
export type PilotStatus = z.infer<typeof statusSchema>;

let acceptedThisSession = false;

/** Whether the signed-in runner must still accept the pilot notice. Offline or on error: not blocked. */
export async function loadPilotStatus(): Promise<PilotStatus> {
  if (acceptedThisSession) return { required: false };
  let parsed;
  try {
    const { data, error } = await supabase.rpc('pilot_notice');
    parsed = statusSchema.safeParse(error ? null : data);
  } catch {
    return { required: false };
  }
  if (!parsed.success) return { required: false };
  if (!parsed.data.required) acceptedThisSession = true;
  return parsed.data;
}

export async function acceptPilotNotice(version: string): Promise<void> {
  const { error } = await supabase.rpc('accept_pilot_notice', {
    p_version: version,
  });
  if (error) throw new Error(error.message);
  acceptedThisSession = true;
}

/** Tests only. */
export function resetPilotCache(): void {
  acceptedThisSession = false;
}
