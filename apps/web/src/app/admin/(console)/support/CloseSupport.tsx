'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { closeSupportRequestAction } from '@/lib/support-actions';

export function CloseSupport({ id }: { id: string }) {
  const [state, act, pending] = useActionState(closeSupportRequestAction, {});
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return (
    <form action={act} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
      <input type="hidden" name="id" value={id} />
      <Field label="Closing note (optional)" hint="Kept with the message; the sender sees it in their data download." htmlFor={`sup-${id}`}>
        <Input id={`sup-${id}`} name="note" maxLength={1000} placeholder="e.g. Replied by email; fixed in the next build" />
      </Field>
      <Button type="submit" disabled={pending}>
        Close
      </Button>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}
