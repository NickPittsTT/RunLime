'use client';
import { useActionState } from 'react';
import { Button, Input } from '@/components/ui';
import { setVerifiedRunnerAction } from '@/lib/speed-actions';

/** Verified runner (D8): admin judgement, a note is required and goes into the audit log. */
export function VerifyRunner({ userId, verified, name }: { userId: string; verified: boolean; name: string }) {
  const [state, action, pending] = useActionState(setVerifiedRunnerAction, {});
  return (
    <form action={action} className="grid gap-1" data-testid="verify-runner">
      <input type="hidden" name="user" value={userId} />
      <input type="hidden" name="verified" value={String(!verified)} />
      {verified && <span className="text-sm font-semibold">Verified runner</span>}
      <label htmlFor={`vr-${userId}`} className="sr-only">
        Note for {name}
      </label>
      <Input id={`vr-${userId}`} name="note" minLength={5} maxLength={500} required placeholder={verified ? 'Why remove?' : 'Why verify? (e.g. national squad)'} />
      <span className="text-ink-muted text-xs">The runner sees this note in their data download.</span>
      <Button type="submit" variant={verified ? 'secondary' : 'primary'} disabled={pending} aria-label={`${verified ? 'Remove verified runner from' : 'Verify'} ${name}`}>
        {verified ? 'Remove verified' : 'Verify runner'}
      </Button>
      {state.error && <p role="alert" className="text-danger text-sm">{state.error}</p>}
      {state.ok && <p role="status" className="text-success text-sm">{state.ok}</p>}
    </form>
  );
}
