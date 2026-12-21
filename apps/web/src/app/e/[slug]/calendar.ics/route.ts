import { raceIcs } from '@runlime/shared/events';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

/** One-event iCalendar file ("Add to calendar"). IR-05: a postponed race without a new date is TENTATIVE. */
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: e } = await supabase
    .from('events')
    .select('id, slug, name, starts_at, original_starts_at, venue_name, status, registration_url')
    .eq('slug', slug)
    .in('status', ['published', 'postponed', 'cancelled'])
    .maybeSingle();
  if (!e) return new Response('Not found', { status: 404 });
  return new Response(raceIcs(e), {
    headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': `attachment; filename="${e.slug}.ics"` },
  });
}
