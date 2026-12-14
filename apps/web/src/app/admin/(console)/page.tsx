import Link from 'next/link';
import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';

export default async function AdminHome() {
  const { supabase } = await requireAdmin();
  const [{ count: pendingOrgs }, { count: clubs }, users, reports, usage] = await Promise.all([
    supabase.from('organisations').select('id', { count: 'exact', head: true }).eq('status', 'applied'),
    supabase.from('clubs').select('id', { count: 'exact', head: true }).is('archived_at', null),
    supabase.rpc('admin_list_users', { p_search: null, p_limit: 200, p_offset: 0 }),
    supabase.rpc('admin_reports', { p_status: 'open' }),
    supabase.rpc('admin_storage_usage'),
  ]);
  const space = usage.data as { file_bytes: number; file_limit: number; file_percent: number; db_bytes: number; db_limit: number; db_percent: number; warn_percent: number } | null;
  const mb = (b: number) => `${(b / 1048576).toLocaleString('en-TT', { maximumFractionDigits: 0 })} MB`;
  const meters = space
    ? [
        { label: 'File storage (photos, chat images, screenshots)', used: space.file_bytes, limit: space.file_limit, pct: space.file_percent },
        { label: 'Database', used: space.db_bytes, limit: space.db_limit, pct: space.db_percent },
      ]
    : [];
  const tiles = [
    { label: 'Open reports (review within 48 h)', value: reports.data?.length ?? 0, href: '/admin/reports' },
    { label: 'Organiser applications waiting', value: pendingOrgs ?? 0, href: '/admin/organisers' },
    { label: 'Users (latest 200 shown in list)', value: users.data?.length ?? 0, href: '/admin/users' },
    { label: 'Active clubs', value: clubs ?? 0, href: '/admin/clubs' },
  ];
  return (
    <>
      <PageTitle>Admin overview</PageTitle>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className="rounded-xl border border-line p-5 no-underline text-ink hover:bg-surface">
            <div className="text-3xl font-bold">{t.value}</div>
            <div className="text-ink-muted">{t.label}</div>
          </Link>
        ))}
      </div>
      {meters.length > 0 && space ? (
        <section className="mt-10" aria-labelledby="free-plan">
          <h2 id="free-plan" className="text-xl font-bold mb-1">Free plan space</h2>
          <p className="m-0 mb-4 text-sm text-ink-muted">
            Admins are warned at {space.warn_percent}% (setting storage.warn_percent). Owner decision (14 Dec): move to Supabase Pro at public launch, or sooner if a warning fires.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {meters.map((m) => (
              <div key={m.label} className="rounded-xl border border-line p-5" data-testid="space-meter">
                <div className="font-semibold">{m.label}</div>
                <div className="mt-2 h-3 w-full rounded bg-surface" aria-hidden>
                  <div className={`h-3 rounded ${m.pct >= space.warn_percent ? 'bg-danger' : 'bg-leaf'}`} style={{ width: `${Math.min(100, Math.max(1, m.pct))}%` }} />
                </div>
                <div className="mt-1 text-sm text-ink">
                  {mb(m.used)} of {mb(m.limit)} ({m.pct}%)
                </div>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </>
  );
}
