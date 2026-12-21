import { liveId } from '@runlime/shared/community';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { OpenAppButton } from '@/components/app/OpenAppButton';
import { PageTitle } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Live position',
  description: 'Open this link in the RunLime app.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

/** MR7-12: where a live-position link lands when the app did not open. It never asks for, or shows, a position. */
export default async function LivePage({ params }: { params: Promise<{ id: string }> }) {
  const id = liveId((await params).id);
  if (!id) notFound();
  return (
    <article className="max-w-2xl">
      <PageTitle lead="A runner sent you a link to their live position.">Open this in the RunLime app</PageTitle>
      <p className="mb-4">For the runner&apos;s safety, the position is never shown on this website. Only the followers they chose can see it, signed in to the app.</p>
      <p className="mb-6">
        <OpenAppButton path={`/live/${id}`}>Open app</OpenAppButton>
      </p>
      <p className="mb-4">
        No app? If the message has an address or a map link, use that. You can also <Link href="/get-app">get the app</Link>.
      </p>
      <p>
        <strong>In an emergency, call:</strong> ambulance <a href="tel:811">811</a>, police <a href="tel:999">999</a>, fire <a href="tel:990">990</a>. RunLime is not an emergency service.
      </p>
    </article>
  );
}
