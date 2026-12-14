'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { closeFeedbackAction, purgeExpiredFeedbackAction } from '@/lib/feedback-actions';

export function CloseFeedback({ id }: { id: string }) {
  const [state, act, pending] = useActionState(closeFeedbackAction, {});
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return (
    <form action={act} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
      <input type="hidden" name="id" value={id} />
      <Field label="Closing note (optional)" hint="Kept with the feedback; the sender sees it in their data download." htmlFor={`fb-${id}`}>
        <Input id={`fb-${id}`} name="note" maxLength={1000} placeholder="e.g. Fixed in the next build" />
      </Field>
      <Button type="submit" disabled={pending}>
        Close
      </Button>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}

export function PurgeExpired({ count }: { count: number }) {
  const [state, act, pending] = useActionState(purgeExpiredFeedbackAction, {});
  return (
    <form action={act} className="mt-2 flex flex-wrap items-center gap-3">
      <Button type="submit" variant="secondary" disabled={pending || count === 0}>
        Delete expired feedback with screenshots ({count})
      </Button>
      {state.ok && <Notice tone="success">{state.ok}</Notice>}
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}
