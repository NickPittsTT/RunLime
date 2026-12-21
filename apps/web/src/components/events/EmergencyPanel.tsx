import type { SupabaseClient } from '@supabase/supabase-js';
import { EmergencyForm } from './EmergencyForm';

/** 21-12: optional race-day emergency details, edited by the event team (and admins). */
export async function EmergencyPanel({ supabase, eventId, back }: { supabase: SupabaseClient; eventId: string; back: string }) {
  const { data } = await supabase.from('event_emergency').select('medical_tent, contact_name, contact_phone').eq('event_id', eventId).maybeSingle();
  return <EmergencyForm eventId={eventId} back={back} tent={data?.medical_tent ?? ''} name={data?.contact_name ?? ''} phone={data?.contact_phone ?? ''} />;
}
