'use client';
import { useActionState, useState } from 'react';
import { clearFinisherSponsorAction, setFinisherSponsorAction } from '@/app/admin/(console)/events/results-actions';
import { Button, Field, Input, Notice } from '@/components/ui';
import { eventMediaUrl } from '@/lib/media';
import { createClient } from '@/lib/supabase/client';

type Sponsor = { name: string; line: string | null; logo_path: string | null } | null;

/** Admin (6.23): one sponsor slot on this race's finisher cards. Off for everyone until the global switch is on. */
export function SponsorCardPanel({ eventId, current, switchOn }: { eventId: string; current: Sponsor; switchOn: boolean }) {
  const [state, save, saving] = useActionState(setFinisherSponsorAction, {});
  const [cleared, clear, clearing] = useActionState(clearFinisherSponsorAction, {});
  const [logo, setLogo] = useState(current?.logo_path ?? '');
  const [err, setErr] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  async function onFile(file: File | undefined) {
    setErr(null);
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return setErr('Use a PNG, JPG or WebP logo.');
    if (file.size > 1_000_000) return setErr('Logos must be 1 MB or smaller.');
    setUploading(true);
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const p = `${eventId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await createClient().storage.from('event-media').upload(p, file, { contentType: file.type, upsert: false });
    setUploading(false);
    if (error) return setErr('Upload failed. Check your connection and try again.');
    setLogo(p);
  }

  return (
    <section className="rounded-xl border border-line p-5 mb-6" aria-labelledby="sponsor-card" data-testid="sponsor-card-panel">
      <h2 id="sponsor-card" className="text-lg font-bold mb-1">
        Finisher-card sponsor
      </h2>
      <p className="text-sm text-ink-muted mb-3">
        {switchOn
          ? 'Sponsored finisher cards are ON. Runners who share this race’s finisher card see this sponsor.'
          : 'Sponsored finisher cards are OFF for everyone (setting share.sponsored_cards_enabled). You can prepare a sponsor now; runners see nothing until the switch is on.'}{' '}
        No ad networks or tracking: the card is made on the runner&apos;s phone.
      </p>
      {current && (
        <form action={clear} className="mb-3 flex items-center justify-between gap-3">
          <input type="hidden" name="event" value={eventId} />
          <span className="text-sm">{`Now: ${current.name}${current.line ? ` · ${current.line}` : ''}`}</span>
          <button className="text-danger text-sm underline" disabled={clearing}>
            Remove sponsor
          </button>
          {cleared.error && <Notice tone="danger">{cleared.error}</Notice>}
        </form>
      )}
      <form action={save} className="grid gap-3">
        <input type="hidden" name="event" value={eventId} />
        <input type="hidden" name="logo" value={logo} />
        <Field label="Sponsor name" htmlFor="sp-name">
          <Input id="sp-name" name="name" maxLength={60} required defaultValue={current?.name ?? ''} />
        </Field>
        <Field label="Line on the card (optional)" htmlFor="sp-line" hint="e.g. Proud supporter of the Savannah 5K">
          <Input id="sp-line" name="line" maxLength={80} defaultValue={current?.line ?? ''} />
        </Field>
        <Field label="Logo (optional, PNG, JPG or WebP, up to 1 MB)" htmlFor="sp-logo">
          <input id="sp-logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void onFile(e.target.files?.[0])} />
        </Field>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={eventMediaUrl(logo)} alt="Sponsor logo preview" className="h-12 w-auto" />
        )}
        {err && <Notice tone="danger">{err}</Notice>}
        <label className="flex gap-2 items-start text-sm">
          <input type="checkbox" name="permission" value="yes" required />
          <span>The sponsor and the organiser agreed to this sponsor on RunLime finisher cards.</span>
        </label>
        <Button type="submit" variant="secondary" disabled={saving || uploading}>
          Save sponsor
        </Button>
        {state.error && <Notice tone="danger">{state.error}</Notice>}
      </form>
    </section>
  );
}
