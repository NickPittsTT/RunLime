'use client';
import { distanceM } from '@runlime/shared/location';
import { useActionState } from 'react';
import { Button, Notice } from '@/components/ui';
import { confirmNewPinAction, discardNewPinAction } from '@/lib/events/checkin-actions';
import type { EventRow } from '@/lib/events/load';

/**
 * Live race with a moved start pin (owner test P0.3): the new pin waits for "Confirm the new pin" with both ticks
 * (an MFA admin); check-in keeps using the old pin until then. Whoever can edit the race may keep the old pin.
 */
export function NewPinPanel({ event: e, admin }: { event: EventRow; admin: boolean }) {
  const [confirmState, confirm, confirming] = useActionState(confirmNewPinAction, {});
  const [discardState, discard, discarding] = useActionState(discardNewPinAction, {});
  const done = confirmState.ok ?? discardState.ok;
  if (done) return <Notice tone="success">{done}</Notice>;
  if (e.pending_start_lat === null || e.pending_start_lng === null) return null;
  const moved = Math.round(distanceM(e.start_lat, e.start_lng, e.pending_start_lat, e.pending_start_lng));
  return (
    <section className="rounded-xl border-2 border-amber-300 p-5 mb-6" aria-labelledby={`np-${e.id}`} data-testid="new-pin-panel">
      <h2 id={`np-${e.id}`} className="text-lg font-bold mb-2">
        Confirm the new pin
      </h2>
      <p className="text-sm mb-2">
        The start pin was moved {moved} m (to {e.pending_start_lat.toFixed(5)}, {e.pending_start_lng.toFixed(5)}). This race is live, so check-in keeps using the old pin until the new
        one is confirmed.
      </p>
      {(confirmState.error ?? discardState.error) && <Notice tone="danger">{confirmState.error ?? discardState.error}</Notice>}
      {admin ? (
        <form action={confirm} className="mb-3">
          <input type="hidden" name="id" value={e.id} />
          <label className="flex gap-3 items-start mb-2">
            <input type="checkbox" name="onStartLine" required className="w-5 h-5 mt-1" />
            <span>The new pin is on the start line</span>
          </label>
          <label className="flex gap-3 items-start mb-3">
            <input type="checkbox" name="pinChecked" required className="w-5 h-5 mt-1" />
            <span>Pin checked (I checked the new position on the map)</span>
          </label>
          <Button type="submit" disabled={confirming}>
            Confirm the new pin
          </Button>
        </form>
      ) : (
        <p className="text-sm text-ink-muted mb-3">A RunLime admin confirms the new pin. Until then runners check in at the old pin.</p>
      )}
      <form action={discard}>
        <input type="hidden" name="id" value={e.id} />
        <Button type="submit" variant="secondary" disabled={discarding}>
          Keep the old pin
        </Button>
      </form>
    </section>
  );
}
