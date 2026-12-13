'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { approvePhotoAction, removeWaitingPhotoAction } from './actions';

export function PhotoDecision({ photoId }: { photoId: string }) {
  const [approved, approve, approving] = useActionState(approvePhotoAction, {});
  const [removed, remove, removing] = useActionState(removeWaitingPhotoAction, {});
  return (
    <div className="grid gap-2">
      <form action={approve}>
        <input type="hidden" name="photoId" value={photoId} />
        <Button type="submit" disabled={approving}>
          Approve (show it)
        </Button>
        {approved.error && <Notice tone="danger">{approved.error}</Notice>}
      </form>
      <form action={remove} className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
        <input type="hidden" name="photoId" value={photoId} />
        <Field label="Reason for removing (kept in the audit log)" htmlFor={`pn-${photoId}`}>
          <Input id={`pn-${photoId}`} name="note" minLength={3} maxLength={500} required placeholder="e.g. Not a running photo" />
        </Field>
        <Button type="submit" variant="danger" disabled={removing}>
          Remove
        </Button>
        {removed.error && <Notice tone="danger">{removed.error}</Notice>}
      </form>
    </div>
  );
}
