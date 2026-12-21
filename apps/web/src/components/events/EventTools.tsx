import { z } from 'zod';
import { redirect } from 'next/navigation';
import { isoToZonedLocal, zonedLocalToIso } from '@runlime/shared/events';
import { createClient } from '@/lib/supabase/server';
import { getPublicSettings } from '@/lib/settings';
import { access } from '@runlime/shared/training';

const tz = 'America/Port_of_Spain';
const schema = z.object({
  deadline:z.string().nullable(),renewable:z.boolean(),
  stats:z.object({ going:z.number().nullable(),maybe:z.number().nullable(),attended:z.number().nullable(),results:z.number().nullable() }).nullable(),
  order:z.object({ reference:z.uuid(),amount:z.number(),state:z.string(),refund:z.number() }).nullable(),
});
export async function EventTools({ id, admin, result }: { id:string; admin:boolean; result?:string }) {
  const db = await createClient();
  const { data } = await db.rpc('event_tools',{ p_event:id });
  const parsed = schema.safeParse(data);
  if (!parsed.success) return <p>Event tools unavailable.</p>;
  const { stats,order,deadline,renewable } = parsed.data;
  const settings = Object.fromEntries((await getPublicSettings()).map(s => [s.key,s.value]));
  const label = access(settings,'organiser_analytics').label;
  async function submit(form:FormData) {
    'use server';
    const path = (admin ? '/admin/events/' : '/organiser/events/') + id;
    const db = await createClient();
    let ok = false;
    try {
      const local = form.get('deadline');
      const { error } = await db.rpc('change_event_tool',{ p_event:id,p_action:form.get('action'),
        p_deadline:local ? zonedLocalToIso(String(local),tz) : null });
      ok = !error;
    } catch { ok = false; }
    redirect(path+'?tools='+(ok ? 'saved':'error'));
  }
  // MR7-03 (C-18): going, maybe and check-ins are exact for the event team; race entries stay banded.
  const exact = (n:number|null) => String(n ?? 0);
  const band = (n:number|null) => n===null || n<5 ? 'withheld' : Math.floor(n/5)*5+'–'+(Math.floor(n/5)*5+4);
  const action = (value:string,text:string) => <button className="underline font-semibold" name="action" value={value}>{text}</button>;
  return <section className="mb-6 rounded-xl border border-line p-4 space-y-3">
    <h2 className="text-xl font-bold">Event insights</h2>
    {label && <small>{label}</small>}
    {stats && <>
      <p>Exact counts for your event. Counted race entries are withheld below 5 and shown in ranges.</p>
      <p>Adults going {exact(stats.going)} · Maybe {exact(stats.maybe)} · Check-ins {exact(stats.attended)} · Counted race entries {band(stats.results)}</p>
    </>}
    <form action={submit} className="flex flex-wrap gap-3">
      <label>Registration closes (TT time) <input name="deadline" type="datetime-local" defaultValue={deadline ? isoToZonedLocal(deadline,tz) : ''} /></label>
      {action('deadline','Save deadline')}
    </form>
    <h3 className="font-bold">Featured placement</h3>
    <p>Free during the pilot. Upcoming published races need admin approval.</p>
    {order && <p>Request status · {order.state==='live' && renewable ? 'expired' : order.state.replace('_',' ')}</p>}
    {order && order.amount>0 ? <p>Contact support for manual reconciliation.</p> : <>
      {admin && order?.state==='requested' && <form action={submit}>{action('approve','Approve free placement')}</form>}
      {(order?.state==='requested' || (order?.state==='live' && !renewable)) &&
        <form action={submit}>{action('cancel','Cancel placement')}</form>}
      {renewable && order?.state!=='requested' && <form action={submit}>{action('request','Request Featured placement')}</form>}
    </>}
    {result && <p role="status">{result==='saved' ? 'Event tools updated.' : 'Could not update. Check your access, dates and race status.'}</p>}
  </section>;
}
