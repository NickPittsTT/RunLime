import { Notice, PageTitle } from '@/components/ui';
import { requireAdmin } from '@/lib/auth';
import { PhotoDecision } from './PhotoDecision';

interface Waiting {
  id: string;
  thumb_path: string;
  caption: string | null;
  race: string | null;
  created_at: string;
}

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

/**
 * Slice 6.11: photos waiting for approval. Only used when the setting photos.require_approval is on (off by default:
 * post-moderation is the pilot default; reports are handled on the Reports page).
 */
export default async function PhotoApproval({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { supabase } = await requireAdmin('/admin/photos');
  const { done } = await searchParams;
  const [{ data }, { data: setting }] = await Promise.all([
    supabase.rpc('admin_photo_queue', { p_limit: 50 }),
    supabase.from('app_settings').select('value').eq('key', 'photos.require_approval').maybeSingle(),
  ]);
  const rows = (data ?? []) as Waiting[];
  const on = String(setting?.value) === 'true';
  const { data: signed } = rows.length ? await supabase.storage.from('photos').createSignedUrls(rows.map((r) => r.thumb_path), 600) : { data: [] };
  const url = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return (
    <>
      <PageTitle lead="When photo approval is on, new photos stay hidden until an admin approves them here. The person who posted sees their own photo meanwhile. Approve or remove; both are audit-logged. Child-safety reports still come first on the Reports page.">
        Photo approval
      </PageTitle>
      <div data-testid="approval-switch">
        {on ? (
          <Notice tone="warning">Photo approval is ON: new photos wait here before anyone else sees them.</Notice>
        ) : (
          <Notice tone="info">Photo approval is OFF (pilot default): photos appear at once and are moderated through reports. Turn it on in Settings (photos.require_approval).</Notice>
        )}
      </div>
      {done === 'approved' && <Notice tone="success">Approved: the photo is now visible.</Notice>}
      {done === 'removed' && <Notice tone="success">Removed.</Notice>}
      <h2 className="text-xl font-bold my-3">Waiting ({rows.length})</h2>
      {rows.length === 0 && <p className="text-ink-muted">None waiting.</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="py-4 grid gap-3 sm:grid-cols-[200px_1fr]" data-testid="photo-waiting">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url.get(r.thumb_path) ?? ''} alt={r.caption ? `Waiting photo: ${r.caption}` : 'Waiting photo'} width={200} className="rounded-lg border border-line" />
            <div>
              <p className="m-0 font-semibold">{r.race ?? 'Not linked to a race'} · {when(r.created_at)}</p>
              {r.caption && <p className="m-0 text-sm">“{r.caption}”</p>}
              <PhotoDecision photoId={r.id} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
