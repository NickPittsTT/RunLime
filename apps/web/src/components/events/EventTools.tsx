import { z } from 'zod';
import { redirect } from 'next/navigation';
import { isoToZonedLocal, zonedLocalToIso } from '@runlime/shared/events';
import { createClient } from '@/lib/supabase/server';
import { getPublicSettings } from '@/lib/settings';
import { access } from '@runlime/shared/training';

const tz = 'America/Port_of_Spain';
const schema = z.object({
  deadline:z.string().nullable(),price:z.number().nullable(),instructions:z.string().nullable(),
  stats:z.object({ going:z.number(),maybe:z.number(),attended:z.number(),results:z.number() }).nullable(),
  order:z.object({ reference:z.uuid(),amount:z.number(),state:z.string(),refund:z.number() }).nullable(),
});
export async function EventTools({ id, admin, result }: { id:string; admin:boolean; result?:string }) {
  const db = await createClient();
  const { data } = await db.rpc('event_tools',{ p_event:id });
  const parsed = schema.safeParse(data);
  if (!parsed.success) return <p>Event tools unavailable.</p>;
  const { stats,order,deadline,price,instructions } = parsed.data;
  const settings = Object.fromEntries((await getPublicSettings()).map(s => [s.key,s.value]));
  const label = access(settings,'organiser_analytics').label;
  const featured = access(settings,'featured').label;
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
  const action = (value:string,text:string) => <button className="underline font-semibold" name="action" value={value}>{text}</button>;
  return <section className="mb-6 rounded-xl border border-line p-4 space-y-3">
    <h2 className="text-xl font-bold">Event insights</h2>
    {label && <small>{label}</small>}
    {stats && <p>{stats.going} adults going · {stats.maybe} maybe · {stats.attended} check-ins · {stats.results} counted race entries</p>}
    <form action={submit} className="flex flex-wrap gap-3">
      <label>Registration closes (TT time) <input name="deadline" type="datetime-local" defaultValue={deadline ? isoToZonedLocal(deadline,tz) : ''} /></label>
      {action('deadline','Save deadline')}
    </form>
    <h3 className="font-bold">Featured placement</h3>
    {featured && <small>{featured}</small>}
    {price !== null && <p>TT${order?.amount ?? price} · bank transfer only. {instructions || 'Payments are unavailable.'}</p>}
    {order ? <>
      <p>Request status · {order.state.replace('_',' ')}</p>
      {order.amount>0 && <p>Transfer reference {order.reference}</p>}
      {order.refund>0 && <p>Refund TT${order.refund}</p>}
      {admin && order.state==='requested' && <form action={submit}>{order.amount>0 ? action('transfer_received','Confirm transfer received and feature') : action('approve','Approve free placement')}</form>}
      {admin && order.state==='refund_due' && <form action={submit}>{action('refund_sent','Confirm bank refund sent')}</form>}
    </> : <form action={submit}>
      <p>For published upcoming races. Subject to approval.</p>
      {(price===null || instructions) && action('request','Request Featured placement')}
    </form>}
    {result && <p role="status">{result==='saved' ? 'Event tools updated.' : 'Could not update. Check your access, dates and race status.'}</p>}
  </section>;
}
