import { PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { CloseFeedback, PurgeExpired } from './FeedbackForms';

interface FeedbackRow {
  id: string;
  display_name: string;
  category: string;
  message: string;
  screen: string | null;
  app_version: string | null;
  platform: string | null;
  device_model: string | null;
  screenshot_path: string | null;
  status: 'open' | 'closed';
  admin_note: string | null;
  created_at: string;
  closed_at: string | null;
}

const CATEGORY: Record<string, string> = { bug: 'Not working', idea: 'Idea', confusing: 'Confusing', praise: 'Likes' };
const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/** Slice 6.29: feedback sent from the app's Send feedback screen. Screenshots open through short-lived signed links. */
export default async function Feedback() {
  const { supabase } = await requireAdmin('/admin/feedback');
  const [{ data: open }, { data: closed }, { data: expired }] = await Promise.all([
    supabase.rpc('admin_feedback', { p_status: 'open' }),
    supabase.rpc('admin_feedback', { p_status: 'closed' }),
    supabase.rpc('admin_expired_feedback_screenshots'),
  ]);
  const openRows = (open ?? []) as FeedbackRow[];
  const closedRows = ((closed ?? []) as FeedbackRow[]).slice(0, 20);
  const paths = openRows.map((r) => r.screenshot_path).filter((p): p is string => !!p);
  const { data: signed } = paths.length ? await supabase.storage.from('feedback-screenshots').createSignedUrls(paths, 600) : { data: [] };
  const link = new Map<string, string>();
  for (const s of signed ?? []) if (s.path && s.signedUrl) link.set(s.path, s.signedUrl);
  const counts = openRows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.category]: (m[r.category] ?? 0) + 1 }), {});
  return (
    <>
      <PageTitle lead="Pilot feedback from the app's Send feedback screen. Close each item with a note once handled. Closed feedback is deleted after the retention period (setting feedback.retention_months).">
        Feedback
      </PageTitle>
      <h2 className="text-xl font-bold mb-1">Open ({openRows.length})</h2>
      {openRows.length > 0 && (
        <p className="m-0 mb-3 text-sm text-ink-muted">{Object.entries(counts).map(([k, n]) => `${CATEGORY[k] ?? k}: ${n}`).join(' · ')}</p>
      )}
      {openRows.length === 0 && <p className="text-ink-muted">Nothing open.</p>}
      <ul className="divide-y divide-line">
        {openRows.map((r) => (
          <li key={r.id} className="py-4" data-testid="feedback-item">
            <p className="m-0 font-semibold">
              {CATEGORY[r.category] ?? r.category} · {r.display_name} · {when(r.created_at)}
            </p>
            <p className="m-0 mt-1 whitespace-pre-wrap">{r.message}</p>
            <p className="m-0 text-sm text-ink-muted">
              {[r.screen && `screen ${r.screen}`, r.platform, r.app_version && `app ${r.app_version}`, r.device_model].filter(Boolean).join(' · ')}
            </p>
            {r.screenshot_path && link.get(r.screenshot_path) ? (
              <p className="m-0 mt-1 text-sm">
                <a href={link.get(r.screenshot_path)} target="_blank" rel="noreferrer noopener">
                  Open screenshot (link works for 10 minutes)
                </a>
              </p>
            ) : null}
            <CloseFeedback id={r.id} />
          </li>
        ))}
      </ul>
      {closedRows.length > 0 && (
        <>
          <h2 className="text-xl font-bold mt-8 mb-3">Recently closed</h2>
          <ul className="divide-y divide-line">
            {closedRows.map((r) => (
              <li key={r.id} className="py-3 text-sm">
                <span className="font-semibold">{CATEGORY[r.category] ?? r.category}</span> · {r.display_name} · {when(r.created_at)}
                {r.admin_note ? <span className="text-ink-muted"> · {r.admin_note}</span> : null}
              </li>
            ))}
          </ul>
        </>
      )}
      <h2 className="text-xl font-bold mt-8 mb-1">Retention</h2>
      <p className="m-0 text-sm text-ink-muted">Closed feedback without a screenshot is deleted automatically each night. Items with a screenshot need this button, which deletes the image file first.</p>
      <PurgeExpired count={(expired ?? []).length} />
    </>
  );
}
