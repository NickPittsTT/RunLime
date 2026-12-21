import { formatDuration } from '@runlime/shared/runs';
import type { SupabaseClient } from '@supabase/supabase-js';
import Link from 'next/link';
import { z } from 'zod';
import { OpenAppButton } from '@/components/app/OpenAppButton';

const resultsSchema = z
  .object({
    imported_at: z.string(),
    source_note: z.string().nullable(),
    from: z.string().nullable().optional(),
    rows: z.array(z.object({ place: z.number().nullable(), bib: z.string().nullable(), name: z.string(), category: z.string().nullable(), distance: z.string().nullable(), time_s: z.number().nullable() })),
  })
  .nullable();

/** Public race page (6.21): the organiser's official results, kept apart from RunLime community times. */
export async function OfficialResults({ supabase, eventId, slug }: { supabase: SupabaseClient; eventId: string; slug: string }) {
  const { data } = await supabase.rpc('event_results', { p_event: eventId });
  const parsed = resultsSchema.safeParse(data ?? null);
  if (!parsed.success || !parsed.data || parsed.data.rows.length === 0) return null;
  const r = parsed.data;
  const hasCat = r.rows.some((x) => x.category);
  const hasDist = r.rows.some((x) => x.distance);
  return (
    <section className="my-6" aria-labelledby="official-results" data-testid="official-results">
      <h2 id="official-results" className="text-lg font-bold">
        {`Official results from ${r.from ?? 'the race organiser'}`}
      </h2>
      <p className="text-sm text-ink-muted mb-2">
        RunLime does not time races; questions about a result go to the organiser.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left border-b border-line">
              <th className="py-1 pr-3">Place</th>
              <th className="py-1 pr-3">Bib</th>
              <th className="py-1 pr-3">Name</th>
              {hasCat && <th className="py-1 pr-3">Category</th>}
              {hasDist && <th className="py-1 pr-3">Distance</th>}
              <th className="py-1">Time</th>
            </tr>
          </thead>
          <tbody>
            {r.rows.map((x, i) => (
              <tr key={i} className="border-b border-line">
                <td className="py-1 pr-3">{x.place ?? '–'}</td>
                <td className="py-1 pr-3">{x.bib ?? ''}</td>
                <td className="py-1 pr-3">{x.name}</td>
                {hasCat && <td className="py-1 pr-3">{x.category ?? ''}</td>}
                {hasDist && <td className="py-1 pr-3">{x.distance ?? ''}</td>}
                <td className="py-1">{x.time_s ? formatDuration(x.time_s) : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3">
        <OpenAppButton path={`/e/${slug}`} className="inline-block rounded-lg border border-line px-4 py-3 font-semibold no-underline">
          “This is me”: do this in the app
        </OpenAppButton>
      </p>
      <p className="text-sm mt-2">
        Something wrong, or want your line taken down?{' '}
        <Link href="/support" className="underline">
          Report a result
        </Link>{' '}
        (tell us the race, place and name), or use Report on the result in the RunLime app.
      </p>
    </section>
  );
}
