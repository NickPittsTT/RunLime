import { REPORT_CATEGORIES, URGENT_REPORT_CATEGORIES } from '@runlime/shared/community';
import Link from 'next/link';
import { Notice, PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { ReportActions } from './ReportActions';

const TARGET: Record<string, string> = {
  profile_photo: 'Profile photo',
  profile: 'Profile',
  club: 'Club',
  event: 'Race listing',
  general: 'Safety concern',
  photo: 'Photo',
  comment: 'Comment on a photo',
  result: 'Official result line',
};
const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

interface ReportRow {
  id: string;
  category: string;
  target_kind: string;
  target_user_id: string | null;
  target_name: string | null;
  target_ref: string | null;
  current_avatar_path: string | null;
  details: string;
  status: string;
  created_at: string;
  resolved_at: string | null;
  resolution_note: string | null;
  reports_against_user: number;
}

type ReportContent =
  | { kind: 'photo'; photo_id: string; path: string; thumb_path: string; caption: string | null; hidden: boolean; hidden_reason: string | null; event_name: string | null }
  | { kind: 'comment'; comment_id: string; body: string; photo_id: string };

/** Moderation queue (Play UGC + Child Safety Standards). Child-safety reports first; target: review within 48 hours. */
const DONE: Record<string, string> = {
  photo: 'Photo removed and the report closed.',
  comment: 'Comment removed and the report closed.',
  shown: 'Photo shown again and the report dismissed.',
  hidden: 'Photo kept hidden and the report closed.',
  dismissed: 'Report dismissed.',
  actioned: 'Report closed as handled.',
};

export default async function Reports({ searchParams }: { searchParams: Promise<{ status?: string; done?: string }> }) {
  const { status: s, done } = await searchParams;
  const status = s === 'actioned' || s === 'dismissed' ? s : 'open';
  const { supabase } = await requireAdmin('/admin/reports');
  const { data } = await supabase.rpc('admin_reports', { p_status: status });
  // Chat reports (6.27) are on their own page, where only the reported messages are shown.
  const rows = ((data ?? []) as ReportRow[]).filter((r) => r.target_kind !== 'message' && r.target_kind !== 'conversation');
  // Photos are private (owner decision 4): show each reported photo through a short-lived signed link. Storage only
  // signs it because the viewer is an MFA admin (can_view_avatar).
  const photoPaths = rows.flatMap((r) => (r.target_kind === 'profile_photo' && r.current_avatar_path && r.current_avatar_path === r.target_ref ? [r.current_avatar_path] : []));
  const { data: signed } = photoPaths.length ? await supabase.storage.from('avatars').createSignedUrls(photoPaths, 600) : { data: [] };
  const photoUrl = new Map((signed ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl] as const] : [])));
  // Shared photos and comments (slice 6.7): load what was reported and sign the thumbnail (admins may see hidden photos).
  const content = new Map<string, ReportContent>();
  await Promise.all(
    rows
      .filter((r) => status === 'open' && (r.target_kind === 'photo' || r.target_kind === 'comment'))
      .map(async (r) => {
        const { data: c } = await supabase.rpc('admin_report_content', { p_report: r.id });
        if (c) content.set(r.id, c as ReportContent);
      }),
  );
  // Official results lines (6.21): the line and its race, where an admin removes it on request.
  const resultLines = new Map<string, { event_id: string; event_name: string; place: number | null; bib: string | null; name: string }>();
  await Promise.all(
    rows
      .filter((r) => status === 'open' && r.target_kind === 'result' && r.target_ref)
      .map(async (r) => {
        const { data: line } = await supabase.rpc('admin_result_line', { p_id: r.target_ref });
        if (line) resultLines.set(r.id, line as { event_id: string; event_name: string; place: number | null; bib: string | null; name: string });
      }),
  );
  const thumbs = [...content.values()].flatMap((c) => (c.kind === 'photo' ? [c.thumb_path] : []));
  const { data: signedThumbs } = thumbs.length ? await supabase.storage.from('photos').createSignedUrls(thumbs, 600) : { data: [] };
  const thumbUrl = new Map((signedThumbs ?? []).flatMap((x) => (x.path && x.signedUrl ? [[x.path, x.signedUrl] as const] : [])));
  const label = (c: string) => REPORT_CATEGORIES.find((x) => x.value === c)?.label ?? c;
  return (
    <>
      <PageTitle lead="Reports from runners about photos, profiles, clubs and safety. Review within 48 hours; child-safety reports first. Reporters are never shown to the person reported.">
        Reports
      </PageTitle>
      <p className="mb-4">
        Reports about chat messages are on <Link href="/admin/chat-reports">Chat reports</Link>.
      </p>
      {done && DONE[done] && <Notice tone="success">{DONE[done]}</Notice>}
      <nav aria-label="Report status" className="flex gap-4 mb-6">
        {(['open', 'actioned', 'dismissed'] as const).map((k) => (
          <Link key={k} href={`/admin/reports${k === 'open' ? '' : `?status=${k}`}`} aria-current={k === status ? 'page' : undefined} className={k === status ? 'font-bold underline' : ''}>
            {k === 'open' ? 'Open' : k === 'actioned' ? 'Handled' : 'Dismissed'}
          </Link>
        ))}
      </nav>
      {rows.length === 0 && <p className="text-ink-muted">{status === 'open' ? 'No open reports.' : 'Nothing here yet.'}</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const photo = r.target_kind === 'profile_photo' && r.current_avatar_path && r.current_avatar_path === r.target_ref ? r.current_avatar_path : null;
          return (
            <li key={r.id} className="py-5" data-testid="report">
              <div className="flex flex-wrap gap-2 items-center">
                <span className={`rounded px-2 py-0.5 text-sm font-semibold ${(URGENT_REPORT_CATEGORIES as readonly string[]).includes(r.category) ? 'bg-red-50 text-danger' : 'bg-surface'}`}>{label(r.category)}</span>
                <span className="text-sm text-ink-muted">
                  {TARGET[r.target_kind] ?? r.target_kind} · {when(r.created_at)}
                </span>
              </div>
              {r.target_name && (
                <p className="m-0 mt-2">
                  About <strong>{r.target_name}</strong>
                  {r.reports_against_user > 1 && <span className="text-sm text-danger"> · {r.reports_against_user} reports about this person</span>}
                </p>
              )}
              {r.details && <p className="m-0 mt-1 whitespace-pre-wrap">{r.details}</p>}
              {r.target_kind === 'profile_photo' &&
                (photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoUrl.get(photo) ?? ''} alt={`Reported profile photo of ${r.target_name ?? 'a runner'}`} width={160} height={160} className="mt-3 rounded-lg border border-line" />
                ) : (
                  <p className="text-sm text-ink-muted mt-2">The reported photo has since been changed or removed.</p>
                ))}
              {r.target_kind === 'result' && status === 'open' && (
                <p className="m-0 mt-2 text-sm" data-testid="reported-result">
                  {resultLines.get(r.id) ? (
                    <>
                      {`${resultLines.get(r.id)!.event_name}: ${resultLines.get(r.id)!.place ?? '–'}. ${resultLines.get(r.id)!.name}${resultLines.get(r.id)!.bib ? ` (bib ${resultLines.get(r.id)!.bib})` : ''} · `}
                      <Link className="underline" href={`/admin/events/${resultLines.get(r.id)!.event_id}#official-results`}>
                        Open the race to remove the line
                      </Link>
                    </>
                  ) : (
                    'This result line has since been removed.'
                  )}
                </p>
              )}
              {(r.target_kind === 'photo' || r.target_kind === 'comment') && status === 'open' && <SharedContent c={content.get(r.id)} kind={r.target_kind} url={thumbUrl} />}
              {status === 'open' ? (
                <ReportActions reportId={r.id} userId={r.target_user_id} canRemovePhoto={Boolean(photo)} content={content.get(r.id) ?? null} />
              ) : (
                <p className="text-sm text-ink-muted mt-2">
                  {r.resolved_at ? `Closed ${when(r.resolved_at)}` : ''}
                  {r.resolution_note ? ` · ${r.resolution_note}` : ''}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SharedContent({ c, kind, url }: { c: ReportContent | undefined; kind: string; url: Map<string, string> }) {
  if (!c) return <p className="text-sm text-ink-muted mt-2">The reported {kind === 'photo' ? 'photo' : 'comment'} has since been deleted.</p>;
  if (c.kind === 'comment') {
    return (
      <blockquote className="mt-3 border-l-4 border-line pl-3 whitespace-pre-wrap" data-testid="reported-comment">
        {c.body}
      </blockquote>
    );
  }
  return (
    <div className="mt-3" data-testid="reported-photo">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url.get(c.thumb_path) ?? ''} alt={c.caption ? `Reported photo: ${c.caption}` : 'Reported photo'} width={200} className="rounded-lg border border-line" />
      {c.caption && <p className="m-0 mt-1">{c.caption}</p>}
      <p className="m-0 mt-1 text-sm text-ink-muted">
        {c.event_name ? `Posted to ${c.event_name}` : 'Posted to their profile'}
        {c.hidden ? ` · Hidden from everyone (${c.hidden_reason ?? 'until reviewed'})` : ' · Visible'}
      </p>
    </div>
  );
}
