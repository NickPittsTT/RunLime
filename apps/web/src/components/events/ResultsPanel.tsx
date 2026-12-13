'use client';
import { parseResultsCsv, type ResultRow } from '@runlime/shared/results';
import { formatDuration } from '@runlime/shared/runs';
import { useActionState, useState } from 'react';
import { importResultsAction, removeResultsAction } from '@/app/admin/(console)/events/results-actions';
import { Button, Field, Input, Notice } from '@/components/ui';

/** Admin (6.21): upload the organiser's official results (CSV), only with their permission. Replaces any earlier upload. */
export function ResultsPanel({ eventId, current }: { eventId: string; current: { rows: number; importedAt: string } | null }) {
  const [state, upload, uploading] = useActionState(importResultsAction, {});
  const [removed, remove, removing] = useActionState(removeResultsAction, {});
  const [parsed, setParsed] = useState<{ rows: ResultRow[]; skipped: number[]; columns: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  async function onFile(f: File | undefined) {
    setParsed(null);
    setFileError(null);
    if (!f) return;
    if (f.size > 2_000_000) return setFileError('The file is larger than 2 MB.');
    const r = parseResultsCsv(await f.text());
    if ('error' in r) return setFileError(r.error);
    setParsed({ rows: r.rows, skipped: r.skipped, columns: Object.entries(r.columns).map(([k, v]) => `${k} ← "${v}"`).join(', ') });
  }

  return (
    <section className="rounded-xl border border-line p-5 mb-6" aria-labelledby="official-results" data-testid="results-panel">
      <h2 id="official-results" className="text-lg font-bold mb-1">
        Official results
      </h2>
      <p className="text-sm text-ink-muted mb-3">
        The organiser&apos;s timing sheet, shown on the race page as &quot;Official results&quot;. Kept apart from community times; never counted for
        leaderboards, badges or personal bests. Runners link themselves with &quot;This is me&quot;.
      </p>
      {current ? (
        <form action={remove} className="mb-4 flex items-center justify-between gap-3">
          <input type="hidden" name="event" value={eventId} />
          <span className="text-sm">{`${current.rows} results uploaded ${new Date(current.importedAt).toLocaleDateString('en-TT')}.`}</span>
          <button className="text-danger text-sm underline" disabled={removing}>
            Remove results
          </button>
          {removed.error && <Notice tone="danger">{removed.error}</Notice>}
        </form>
      ) : null}
      <form action={upload} className="grid gap-3">
        <input type="hidden" name="event" value={eventId} />
        <input type="hidden" name="rows" value={parsed ? JSON.stringify(parsed.rows) : ''} />
        <Field label={current ? 'Replace with a new CSV file' : 'CSV file'} htmlFor="results-csv" hint="Columns such as Place, Bib, Name, Category, Distance, Time. Name is required.">
          <input id="results-csv" type="file" accept=".csv,text/csv" onChange={(e) => void onFile(e.target.files?.[0])} />
        </Field>
        {fileError && <Notice tone="danger">{fileError}</Notice>}
        {parsed && (
          <div className="text-sm" data-testid="results-preview">
            <p>{`${parsed.rows.length} results read. Columns: ${parsed.columns}.${parsed.skipped.length ? ` Skipped lines without a name: ${parsed.skipped.join(', ')}.` : ''}`}</p>
            <ol className="list-decimal ml-5">
              {parsed.rows.slice(0, 3).map((r, i) => (
                <li key={i}>{`${r.name}${r.time_s ? ` · ${formatDuration(r.time_s)}` : ''}`}</li>
              ))}
            </ol>
          </div>
        )}
        <Field label="Where the results came from (optional)" htmlFor="results-note">
          <Input id="results-note" name="note" maxLength={200} placeholder="e.g. Official timing sheet from the organiser" />
        </Field>
        <label className="flex gap-2 items-start text-sm">
          <input type="checkbox" name="permission" value="yes" required />
          <span>I have the organiser&apos;s permission to publish these results on RunLime.</span>
        </label>
        <Button type="submit" disabled={uploading || !parsed}>
          Upload results
        </Button>
        {state.error && <Notice tone="danger">{state.error}</Notice>}
      </form>
    </section>
  );
}
