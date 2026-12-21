import Link from 'next/link';
import { RaceList } from '@/components/calendar/RaceList';
import { fetchPublicEvents, upcomingWindow } from '@/lib/events/public';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const { from, to } = upcomingWindow(120);
  const supabase = await createClient();
  const [events, { data: areas }] = await Promise.all([
    fetchPublicEvents(from, to),
    supabase.from('regions').select('id, name').eq('kind', 'area'),
  ]);
  const areaName = (id: string) => areas?.find((a) => a.id === id)?.name ?? '';
  return (
    <>
      <section className="rl-hero mb-8">
        <p className="rl-kicker">TRINIDAD &amp; TOBAGO · RUNNING COMMUNITY</p>
        <h1>Find the race.<br /><span className="text-lime">Join the lime.</span></h1>
        <p className="max-w-xl mt-4 text-lg">Discover local races, from your first 5K to your next personal best.</p>
        <div className="flex flex-wrap gap-3 mt-6">
          <Link href="/races" className="rl-primary">Explore races →</Link>
          <Link href="#how-to" className="rl-secondary">How to use RunLime</Link>
        </div>
      </section>
      <section id="how-to" className="mb-10 scroll-mt-24">
        <h2 className="text-2xl font-bold mb-4">New to RunLime?</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rl-card">
            <h3 className="text-xl font-bold">Runners &amp; walkers</h3>
            <ol className="list-decimal pl-5 my-3 space-y-2"><li>Explore the race calendar.</li><li>Open a race to see event information.</li><li>Register directly with the organiser.</li><li>Use the RunLime app for your personal running journey.</li></ol>
            <Link href="/races">Find a race →</Link>
          </article>
          <article className="rl-card">
            <h3 className="text-xl font-bold">Race organisers &amp; event staff</h3>
            <ol className="list-decimal pl-5 my-3 space-y-2"><li>Sign in to the organiser portal.</li><li>Apply for organisation verification.</li><li>Create events and submit them for review.</li><li>Manage your authorised events and team.</li></ol>
            <Link href="/organiser" prefetch={false}>Organiser workspace →</Link>
          </article>
        </div>
      </section>
      <section className="mb-10">
        <div className="flex items-baseline justify-between mb-2">
          <h2 className="text-2xl font-bold">Upcoming races</h2>
          <Link href="/races">Full calendar →</Link>
        </div>
        <RaceList events={events.slice(0, 6)} areaName={areaName} />
      </section>
      <section className="grid gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-line p-6">
          <h2 className="text-xl font-bold mb-2">Organising a race?</h2>
          <p className="mb-4">Apply for an organiser account to list your events once our team has verified you.</p>
          <Link href="/organiser" className="font-semibold">
            Go to the organiser portal →
          </Link>
        </div>
        <div className="rounded-xl border border-line p-6">
          <h2 className="text-xl font-bold mb-2">Adults 18+</h2>
          <p>
            RunLime accounts are for adults aged 18 and over. Children are welcome at events with an adult, who adds them to their group.
          </p>
        </div>
      </section>
    </>
  );
}
