import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';

interface UsageRow {
  day: string;
  feature: string;
  count: number;
}

const RANGES = [7, 28, 90] as const;
const LABEL: Record<string, string> = {
  'run.start.run': 'Runs started',
  'run.start.walk': 'Walks started',
  'photo.post': 'Photos posted',
  'photo.cheer': 'Cheers given',
  'chat.send': 'Chat messages',
  'chat.send_photo': 'Chat photos',
  'feedback.send': 'Feedback sent',
  'survey.answer': 'Surveys answered',
};

function Bars({ rows, label }: { rows: { key: string; count: number }[]; label: (k: string) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <table className="w-full text-sm">
      <thead className="sr-only">
        <tr>
          <th>Name</th>
          <th>Total</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row" className="py-1 pr-3 text-left font-normal w-1/3 break-all">
              {label(r.key)}
            </th>
            <td className="py-1">
              <div className="flex items-center gap-2">
                <div className="h-3 rounded-r bg-leaf" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} aria-hidden />
                <span className="tabular-nums text-ink">{r.count.toLocaleString('en-TT')}</span>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Slice 6.29: which screens and features are used. Daily totals only; nothing identifies a person or phone. */
export default async function Usage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const { supabase } = await requireAdmin('/admin/usage');
  const asked = Number((await searchParams).days);
  const days = (RANGES as readonly number[]).includes(asked) ? asked : 28;
  const { data } = await supabase.rpc('admin_usage', { p_days: days });
  const rows = ((data ?? []) as UsageRow[]).map((r) => ({ ...r, count: Number(r.count) }));
  const total = (pred: (f: string) => boolean) => {
    const m = new Map<string, number>();
    for (const r of rows) if (pred(r.feature)) m.set(r.feature, (m.get(r.feature) ?? 0) + r.count);
    return [...m].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
  };
  const features = total((f) => !f.startsWith('screen:'));
  const screens = total((f) => f.startsWith('screen:'));
  const perDay = new Map<string, number>();
  for (const r of rows) if (r.feature.startsWith('screen:')) perDay.set(r.day, (perDay.get(r.day) ?? 0) + r.count);
  const daily = [...perDay].sort(([a], [b]) => (a < b ? 1 : -1)).map(([key, count]) => ({ key, count }));
  return (
    <>
      <PageTitle lead="Daily totals of screens opened and features used in the app. Nothing here says who did what: no names, accounts, phone ids or locations are collected. Runners can turn this off in Settings, and you can turn it off for everyone (setting usage.enabled).">
        Usage
      </PageTitle>
      <nav aria-label="Period" className="mb-6 flex gap-4 text-sm">
        {RANGES.map((d) => (
          <a key={d} href={`/admin/usage?days=${d}`} aria-current={d === days ? 'page' : undefined} className={d === days ? 'font-bold' : ''}>
            Last {d} days
          </a>
        ))}
      </nav>
      {rows.length === 0 && <p className="text-ink-muted">No usage counted in this period yet.</p>}
      {features.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-2">Features</h2>
          <Bars rows={features} label={(k) => LABEL[k] ?? k} />
        </section>
      )}
      {screens.length > 0 && (
        <section className="mb-8">
          <h2 className="text-xl font-bold mb-2">Screens opened</h2>
          <Bars rows={screens.slice(0, 30)} label={(k) => k.slice('screen:'.length)} />
        </section>
      )}
      {daily.length > 0 && (
        <section>
          <h2 className="text-xl font-bold mb-2">Screens opened per day</h2>
          <Bars rows={daily} label={(k) => k} />
        </section>
      )}
    </>
  );
}
