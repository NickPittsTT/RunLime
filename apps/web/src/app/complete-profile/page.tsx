import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Notice, PageTitle } from '@/components/ui';
import { getSession } from '@/lib/auth';
import { CompleteProfileForm } from './CompleteProfileForm';

export const metadata: Metadata = { title: 'Finish setting up' };
export const dynamic = 'force-dynamic';

export default async function CompleteProfilePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const target = next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
  const { supabase, user, profile } = await getSession();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(target)}`);
  if (profile) redirect(target);
  const [{ data: areas }, { data: legal }, { data: notice }] = await Promise.all([
    supabase.from('regions').select('id, name').eq('kind', 'area').order('sort'),
    supabase.from('legal_documents').select('slug, version').in('slug', ['terms', 'privacy']).not('published_at', 'is', null).order('published_at', { ascending: false }),
    // Phase 7 Coach v1 (2026-12-21-06 §5): the required activity tick (text and version from public settings).
    supabase.from('app_settings').select('key, value').in('key', ['activity.notice', 'activity.notice_version']),
  ]);
  const setting = (key: string) => notice?.find((r) => r.key === key)?.value as unknown;
  const tick = (setting('activity.notice') as { tick?: unknown } | undefined)?.tick;
  const version = setting('activity.notice_version');
  const activity = typeof tick === 'string' && typeof version === 'string' ? { tick, version } : null;
  // FA-07: the exact versions accepted are recorded, so nothing is guessed when they can't be loaded.
  const versionOf = (slug: string) => legal?.find((d) => d.slug === slug)?.version;
  const terms = versionOf('terms');
  const privacy = versionOf('privacy');
  return (
    <div className="max-w-md">
      <PageTitle lead="A few details and you're in.">Finish setting up</PageTitle>
      {terms && privacy ? (
        <CompleteProfileForm key={`${terms} ${privacy}`} areas={areas ?? []} termsVersion={terms} privacyVersion={privacy} activity={activity} next={target} />
      ) : (
        <>
          <Notice tone="danger">We could not load the Terms of Use and Privacy Policy, so your account can&apos;t be created yet.</Notice>
          <a className="underline" href={`/complete-profile?next=${encodeURIComponent(target)}`}>
            Try again
          </a>
        </>
      )}
    </div>
  );
}
