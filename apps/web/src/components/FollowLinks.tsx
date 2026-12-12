import { followLinks } from '@runlime/shared/community';
import { getPublicSettings } from '@/lib/settings';

/** "Follow RunLime" links (slice 6.5). URLs are settings; hidden while none is set. Never blocks the page. */
export async function FollowLinks() {
  let links: { label: string; url: string }[] = [];
  try {
    const rows = await getPublicSettings();
    links = followLinks(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  } catch {
    return null;
  }
  if (links.length === 0) return null;
  return (
    <nav aria-label="Follow RunLime" className="mx-auto max-w-5xl px-4 pb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      <span className="text-ink-muted">Follow RunLime:</span>
      {links.map((l) => (
        <a key={l.label} href={l.url} target="_blank" rel="noopener noreferrer">
          {l.label}
        </a>
      ))}
    </nav>
  );
}
