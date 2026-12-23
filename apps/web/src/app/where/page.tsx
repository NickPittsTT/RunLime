import type { Metadata } from 'next';
import { WhereNow } from '@/components/app/WhereNow';
import { PageTitle } from '@/components/ui';

export const metadata: Metadata = {
  title: 'Emergency link',
  description: 'Where a runner is now.',
  robots: { index: false, follow: false, noarchive: true },
  referrer: 'no-referrer',
};

/**
 * Build 11, item 9: the page behind an emergency link. No account and no app. The link's secret stands after # in the
 * address, so this server never sees it: the browser asks the database itself (docs/phase-7/EMERGENCY-LINK.md).
 */
export default function WherePage() {
  return (
    <article className="max-w-2xl">
      <PageTitle lead="Someone sent you this link because they may need help.">Where they are</PageTitle>
      <WhereNow />
      <p className="mt-6">
        <strong>In an emergency, call:</strong> ambulance <a href="tel:811">811</a>, police <a href="tel:999">999</a>, fire or backup ambulance <a href="tel:990">990</a>. Say the street and what you know.
      </p>
      <p className="text-sm text-ink-muted mt-4">RunLime is not an emergency service and has not contacted anyone. Anyone who has this link can see this page, so pass it on only to people who can help.</p>
    </article>
  );
}
