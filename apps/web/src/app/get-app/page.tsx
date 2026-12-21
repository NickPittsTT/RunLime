import { storeUrl } from '@runlime/shared/community';
import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { PageTitle } from '@/components/ui';
import { getPublicSettings } from '@/lib/settings';

export const metadata: Metadata = { title: 'Join the pilot', description: 'RunLime is being tested by invited runners in Trinidad and Tobago.' };
export const dynamic = 'force-dynamic';

/** 21-12: where "Open app" goes for someone without the app. After launch, app.store_url sends them to the Play Store.
 *  Wording approved by the owner (D-12, 21 Dec 2026). */
export default async function GetApp() {
  const store = storeUrl(Object.fromEntries((await getPublicSettings()).map((s) => [s.key, s.value])));
  if (store) redirect(store);
  return (
    <article className="max-w-2xl">
      <PageTitle lead="RunLime is being tested by a small group of invited runners.">Join the pilot</PageTitle>
      <p className="mb-4">
        RunLime is the race calendar and run tracker for Trinidad and Tobago. In the app you can say you&apos;re going to a race, check in on race day, record runs and
        walks, follow a training plan and share race photos.
      </p>
      <h2 className="text-xl font-bold mb-2">How to get an invite</h2>
      <ol className="list-decimal pl-6 space-y-2 mb-4">
        <li>You need an Android phone and to be 18 or over. The iPhone app is not ready yet.</li>
        <li>
          Contact us from the <Link href="/support">Support page</Link> and say &quot;I would like to join the pilot&quot;.
        </li>
        <li>If there is space, we send you the link to install the app and a short guide.</li>
      </ol>
      <p className="mb-4">Taking part is free. Places are limited while we test.</p>
      <p>
        <Link href="/races" className="font-semibold">
          See the race calendar →
        </Link>
      </p>
    </article>
  );
}
