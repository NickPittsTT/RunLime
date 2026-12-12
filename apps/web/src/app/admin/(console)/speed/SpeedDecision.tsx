'use client';
import { useActionState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { reviewRunSpeedAction } from '@/lib/speed-actions';

export function SpeedDecision({ runId, kind = 'run' }: { runId: string; kind?: 'run' | 'time' }) {
  const [state, act, pending] = useActionState(reviewRunSpeedAction, {});
  if (state.ok) return <Notice tone="success">{state.ok}</Notice>;
  return (
    <form action={act} className="mt-2 grid gap-2 sm:grid-cols-[1fr_auto_auto] sm:items-end">
      <input type="hidden" name="run" value={runId} />
      <input type="hidden" name="kind" value={kind} />
      <Field label="Note (kept in the audit log)" hint="The runner sees this note in their data download." htmlFor={`sn-${runId}`}>
        <Input id={`sn-${runId}`} name="note" minLength={3} maxLength={500} required placeholder="e.g. Splits consistent, club 5K" />
      </Field>
      <Button type="submit" name="decision" value="approve" disabled={pending}>
        Approve (counts)
      </Button>
      <Button type="submit" name="decision" value="exclude" variant="danger" disabled={pending}>
        Exclude
      </Button>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
    </form>
  );
}
