import type { Metadata } from 'next';
import { PageTitle } from '@/components/ui';
import { SignInFlow } from './SignInFlow';

export const metadata: Metadata = { title: 'Sign in' };

function safeNext(next: string | undefined): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/account';
}

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <div className="max-w-md">
      <PageTitle lead="For race organisers and the RunLime team. Runners use the RunLime app.">Welcome</PageTitle>
      <SignInFlow next={safeNext(next)} />
    </div>
  );
}
