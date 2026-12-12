import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { CloseSupport } from './CloseSupport';

interface SupportRow {
  id: string;
  display_name: string;
  topic: string;
  message: string;
  app_version: string | null;
  platform: string | null;
  status: 'open' | 'closed';
  admin_note: string | null;
  created_at: string;
  closed_at: string | null;
}

const TOPIC: Record<string, string> = { feedback: 'Feedback', problem: 'Problem', question: 'Question', other: 'Other' };
const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/** Slice 6.0 (D12): messages sent from the app's Contact support form. */
export default async function Support() {
  const { supabase } = await requireAdmin('/admin/support');
  const [{ data: open }, { data: closed }] = await Promise.all([
    supabase.rpc('admin_support_requests', { p_status: 'open' }),
    supabase.rpc('admin_support_requests', { p_status: 'closed' }),
  ]);
  const openRows = (open ?? []) as SupportRow[];
  const closedRows = ((closed ?? []) as SupportRow[]).slice(0, 20);
  return (
    <>
      <PageTitle lead="Messages from the app's Contact support form: pilot feedback, problems and questions. Reply outside the app if needed, then close them with a note.">
        Support
      </PageTitle>
      <h2 className="text-xl font-bold mb-3">Open ({openRows.length})</h2>
      {openRows.length === 0 && <p className="text-ink-muted">Nothing open.</p>}
      <ul className="divide-y divide-line">
        {openRows.map((r) => (
          <li key={r.id} className="py-4" data-testid="support-request">
            <p className="m-0 font-semibold">
              {TOPIC[r.topic] ?? r.topic} · {r.display_name} · {when(r.created_at)}
            </p>
            <p className="m-0 mt-1 whitespace-pre-wrap">{r.message}</p>
            {(r.platform || r.app_version) && (
              <p className="m-0 text-sm text-ink-muted">
                {[r.platform, r.app_version && `app ${r.app_version}`].filter(Boolean).join(' · ')}
              </p>
            )}
            <CloseSupport id={r.id} />
          </li>
        ))}
      </ul>
      {closedRows.length > 0 && (
        <>
          <h2 className="text-xl font-bold mt-8 mb-3">Recently closed</h2>
          <ul className="divide-y divide-line">
            {closedRows.map((r) => (
              <li key={r.id} className="py-3 text-sm">
                <span className="font-semibold">{TOPIC[r.topic] ?? r.topic}</span> · {r.display_name} · {when(r.created_at)}
                {r.admin_note ? <span className="text-ink-muted"> · {r.admin_note}</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
