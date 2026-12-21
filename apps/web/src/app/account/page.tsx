import type { Metadata } from 'next';
import Link from 'next/link';
import { OpenAppButton } from '@/components/app/OpenAppButton';
import { Button, PageTitle } from '@/components/ui';
import { requireProfile } from '@/lib/auth';
import { signOut } from './actions';
import { ExportButton } from './ExportButton';

export const metadata: Metadata = { title: 'Your account' };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  const { user, profile, roles } = await requireProfile('/account');
  const isAdmin = roles.includes('platform_admin') || roles.includes('super_admin');
  return (
    <>
      <PageTitle lead={user.email}>Hi, {profile.display_name}</PageTitle>
      <p className="mb-3">Your profile, runs, races, photos, chats and privacy settings are in the RunLime app.</p>
      <p className="mb-8">
        <OpenAppButton path="/profile">Do this in the app</OpenAppButton>
      </p>
      <div className="flex flex-wrap gap-3 mb-8">
        <Link href="/organiser" className="font-semibold">
          Organiser portal
        </Link>
        {isAdmin && (
          <Link href="/admin" className="font-semibold">
            Admin console
          </Link>
        )}
      </div>
      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Your data</h2>
        <p className="mb-3">Download everything RunLime holds about you.</p>
        <ExportButton />
      </section>
      <section className="mb-8">
        <h2 className="text-xl font-bold mb-2">Delete account</h2>
        <Link href="/delete-account">Delete my account</Link>
      </section>
      <form action={signOut}>
        <Button variant="secondary" type="submit">
          Sign out
        </Button>
      </form>
    </>
  );
}
