'use client';
import { useActionState, useState } from 'react';
import { Button, Field, Input, Notice } from '@/components/ui';
import { saveEmergencyAction } from '@/lib/events/actions';

export function EmergencyForm({ eventId, back, ...saved }: { eventId: string; back: string; tent: string; name: string; phone: string }) {
  const [state, action, pending] = useActionState(saveEmergencyAction, {});
  // Controlled: React clears uncontrolled boxes after a form action, which would look like the details were lost.
  const [v, setV] = useState(saved);
  return (
    <form action={action} data-testid="emergency-form" className="rounded-xl border border-line p-5 mb-6">
      <h2 className="text-lg font-bold mb-1">Race-day emergency details (optional)</h2>
      <p className="text-sm text-ink-muted mb-3">
        Shown to everyone on race day only: on this race&apos;s page and in the app&apos;s Emergency screen. Ask the person before you add their name and number. Leave a box empty
        to remove it.
      </p>
      {state.error && <Notice tone="danger">{state.error}</Notice>}
      {state.ok && <Notice tone="success">{state.ok}</Notice>}
      <input type="hidden" name="id" value={eventId} />
      <input type="hidden" name="back" value={back} />
      <Field label="Medical tent location" htmlFor={`em-tent-${eventId}`} hint="For example: beside the finish arch, savannah side">
        <Input id={`em-tent-${eventId}`} name="tent" value={v.tent} onChange={(e) => setV({ ...v, tent: e.target.value })} maxLength={200} />
      </Field>
      <Field label="Race emergency contact" htmlFor={`em-name-${eventId}`} hint="A name or role, such as Race doctor">
        <Input id={`em-name-${eventId}`} name="contactName" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} maxLength={80} />
      </Field>
      <Field label="Their phone number" htmlFor={`em-phone-${eventId}`}>
        <Input id={`em-phone-${eventId}`} name="contactPhone" type="tel" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value })} maxLength={26} />
      </Field>
      <Button type="submit" variant="secondary" disabled={pending}>
        Save emergency details
      </Button>
    </form>
  );
}
