import Link from 'next/link';
import { Notice, PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { ChatReportActions, RemoveMessageButton } from './ChatReportActions';

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

interface ChatReport {
  id: string;
  label: string;
  urgent: boolean;
  about: 'message' | 'conversation';
  details: string;
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
  reported_user_id: string | null;
  reported_name: string | null;
  chat_suspended: boolean;
  account_suspended: boolean;
}
interface Evidence {
  message_id: string;
  sender: string | null;
  body: string | null;
  image_path: string | null;
  at: string;
  reported: boolean;
  removed: boolean;
}

const DONE: Record<string, string> = {
  warned: 'Warning sent.',
  removed: 'Message removed. Everyone in the chat now sees "Removed by RunLime moderators".',
  chat_suspended: 'Chat suspended.',
  account_suspended: 'Account suspended: signed out and blocked from signing in.',
  actioned: 'Report closed as handled.',
  dismissed: 'Report dismissed.',
};

/**
 * Chat reports (slice 6.27). Admins never browse chats: for each report they see only the snapshot taken when it was
 * reported (the reported message and up to 20 before it). Opening a report's messages is logged in the audit log.
 */
export default async function ChatReports({ searchParams }: { searchParams: Promise<{ status?: string; report?: string; done?: string }> }) {
  const { status: s, report, done } = await searchParams;
  const status = s === 'actioned' || s === 'dismissed' ? s : 'open';
  const { supabase } = await requireAdmin('/admin/chat-reports');
  const { data } = await supabase.rpc('admin_chat_reports', { p_status: status });
  const rows = (data ?? []) as ChatReport[];
  const open = report ? rows.find((r) => r.id === report) : undefined;
  // Only when the admin opens a report: load its snapshot (this call is audit-logged in the database).
  let evidence: Evidence[] = [];
  let imageUrl = new Map<string, string>();
  if (open) {
    const { data: ev } = await supabase.rpc('admin_chat_report_context', { p_report: open.id });
    evidence = (ev ?? []) as Evidence[];
    const paths = evidence.flatMap((e) => (e.image_path ? [e.image_path] : []));
    const { data: signed } = paths.length ? await supabase.storage.from('chat-images').createSignedUrls(paths, 600) : { data: [] };
    imageUrl = new Map((signed ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl] as const] : [])));
  }
  return (
    <>
      <PageTitle lead="Reports about chat messages. You see only the reported messages and the ones just before them; each time you open them it is recorded in the audit log. Review within 48 hours; reports that may involve a minor first.">
        Chat reports
      </PageTitle>
      {done && DONE[done] && <Notice tone="success">{DONE[done]}</Notice>}
      <nav aria-label="Report status" className="flex gap-4 mb-6">
        {(['open', 'actioned', 'dismissed'] as const).map((k) => (
          <Link key={k} href={`/admin/chat-reports${k === 'open' ? '' : `?status=${k}`}`} aria-current={k === status ? 'page' : undefined} className={k === status ? 'font-bold underline' : ''}>
            {k === 'open' ? 'Open' : k === 'actioned' ? 'Handled' : 'Dismissed'}
          </Link>
        ))}
      </nav>
      {rows.length === 0 && <p className="text-ink-muted">{status === 'open' ? 'No open chat reports.' : 'Nothing here yet.'}</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="py-5" data-testid="chat-report">
            <div className="flex flex-wrap gap-2 items-center">
              <span className={`rounded px-2 py-0.5 text-sm font-semibold ${r.urgent ? 'bg-red-50 text-danger' : 'bg-surface'}`}>{r.label}</span>
              <span className="text-sm text-ink-muted">
                {r.about === 'message' ? 'One message' : 'A whole chat'} · {when(r.created_at)}
              </span>
            </div>
            {r.reported_name && (
              <p className="m-0 mt-2">
                About <strong>{r.reported_name}</strong>
                {r.chat_suspended && <span className="text-sm text-danger"> · chat suspended</span>}
                {r.account_suspended && <span className="text-sm text-danger"> · account suspended</span>}
              </p>
            )}
            {r.details && <p className="m-0 mt-1 whitespace-pre-wrap">{r.details}</p>}
            {status !== 'open' && (
              <p className="text-sm text-ink-muted mt-2">
                {r.resolved_at ? `Closed ${when(r.resolved_at)}` : ''}
                {r.resolution_note ? ` · ${r.resolution_note}` : ''}
              </p>
            )}
            {open?.id === r.id ? (
              <div className="mt-4" data-testid="chat-evidence">
                <ol className="grid gap-2 list-none p-0">
                  {evidence.map((e) => (
                    <li key={e.message_id} className={`rounded-lg border p-3 ${e.reported ? 'border-danger bg-red-50' : 'border-line'}`}>
                      <div className="text-sm text-ink-muted">
                        {(e.sender ?? 'Deleted user') + ' · ' + when(e.at)}
                        {e.reported && <strong className="text-danger"> · reported</strong>}
                        {e.removed && ' · removed'}
                      </div>
                      {e.body ? <p className="m-0 mt-1 whitespace-pre-wrap">{e.body}</p> : !e.image_path && <p className="m-0 mt-1 italic text-ink-muted">Deleted by the sender</p>}
                      {e.image_path && imageUrl.get(e.image_path) && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={imageUrl.get(e.image_path)} alt="Photo in the reported chat" width={200} className="mt-2 rounded-lg border border-line" />
                      )}
                      {status === 'open' && !e.removed && (e.body || e.image_path) && (
                        <div className="mt-2">
                          <RemoveMessageButton reportId={r.id} messageId={e.message_id} />
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
                {status === 'open' && <ChatReportActions reportId={r.id} userId={r.reported_user_id} name={r.reported_name} />}
              </div>
            ) : (
              <p className="mt-3">
                <Link href={`/admin/chat-reports?${status === 'open' ? '' : `status=${status}&`}report=${r.id}`}>View the reported messages</Link>
                <span className="text-sm text-ink-muted"> (recorded in the audit log)</span>
              </p>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
