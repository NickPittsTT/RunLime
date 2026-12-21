'use client';
import { parseResultsCsv, type ResultRow } from '@runlime/shared/results';
import { formatDuration } from '@runlime/shared/runs';
import { useActionState, useState } from 'react';
import { importResultsAction, removeResultLineAction, removeResultsAction } from '@/app/admin/(console)/events/results-actions';
import { Button, Field, Input, Notice } from '@/components/ui';

export interface ResultLine {
  id: string;
  place: number | null;
  bib: string | null;
  name: string;
}

/**
 * Official results (6.21): upload the timing sheet (CSV), replacing any earlier upload; remove all, or one line on
 * request. Admins (with the organiser's permission) and, since owner message 2026-12-13-06 §1.4, the race's verified
 * organiser ("I have the right to publish these results"). The database checks who may.
 */
export function ResultsPanel({
  eventId,
  current,
  lines = [],
  back = 'admin',
}: {
  eventId: string;
  current: { rows: number; importedAt: string } | null;
  lines?: ResultLine[];
  back?: 'admin' | 'organiser';
}) {
  const [state, upload, uploading] = useActionState(importResultsAction, {});
  const [removed, remove, removing] = useActionState(removeResultsAction, {});
  const [lineState, removeLine, removingLine] = useActionState(removeResultLineAction, {});
  const [search, setSearch] = useState('');
  const q = search.trim().toLowerCase();
  const found = q.length >= 2 ? lines.filter((l) => l.name.toLowerCase().includes(q) || (l.bib ?? '').toLowerCase() === q).slice(0, 10) : [];
  const [parsed, setParsed] = useState<{ rows: ResultRow[]; skipped: number[]; columns: string } | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);

  const [fileName, setFileName] = useState<string | null>(null);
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
        The official timing sheet, shown on the race page as &quot;Official results from [organiser]&quot;, apart from community times. A line
        counts for leaderboards and badges only after that runner taps &quot;This is me&quot; (race activity, once per race); never for personal
        bests. Anyone can report a line; remove a line when someone asks.
      </p>
      {current ? (
        <form action={remove} className="mb-4 flex items-center justify-between gap-3">
          <input type="hidden" name="event" value={eventId} />
          <input type="hidden" name="back" value={back} />
          <span className="text-sm">{`${current.rows} results uploaded ${new Date(current.importedAt).toLocaleDateString('en-TT')}.`}</span>
          <button className="text-danger text-sm underline" disabled={removing}>
            Remove results
          </button>
          {removed.error && <Notice tone="danger">{removed.error}</Notice>}
        </form>
      ) : null}
      {current && lines.length ? (
        <div className="mb-4 grid gap-2" data-testid="results-remove-line">
          <Field label="Remove one line on request" htmlFor="results-search" hint="Search a name or bib number.">
            <Input id="results-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name or bib" />
          </Field>
          {found.map((l) => (
            <form key={l.id} action={removeLine} className="flex items-center justify-between gap-3 text-sm">
              <input type="hidden" name="event" value={eventId} />
              <input type="hidden" name="back" value={back} />
              <input type="hidden" name="line" value={l.id} />
              <input type="hidden" name="reason" value="Removed on request" />
              <span>{`${l.place ?? '–'}. ${l.name}${l.bib ? ` (bib ${l.bib})` : ''}`}</span>
              <button className="text-danger underline" disabled={removingLine} aria-label={`Remove ${l.name}`}>
                Remove
              </button>
            </form>
          ))}
          {q.length >= 2 && !found.length ? <p className="text-sm text-ink-muted">No line matches.</p> : null}
          {lineState.error && <Notice tone="danger">{lineState.error}</Notice>}
        </div>
      ) : null}
      <form action={upload} className="grid gap-3">
        <input type="hidden" name="event" value={eventId} />
        <input type="hidden" name="back" value={back} />
        <input type="hidden" name="rows" value={parsed ? JSON.stringify(parsed.rows) : ''} />
        <Field label={current ? 'Replace with a new CSV file' : 'CSV file'} htmlFor="results-csv" hint="Columns such as Place, Bib, Name, Category, Distance, Time. Name is required.">
          {/* Owner 2026-12-21-02 / 21-08 (C-28): a clear "Choose CSV file" button instead of the browser's plain
              "Choose File" text, with the chosen file's name. The accept list also covers the names Android file apps use. */}
          <input
            id="results-csv"
            type="file"
            className="peer sr-only"
            accept=".csv,text/csv,text/comma-separated-values,application/vnd.ms-excel,text/plain"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFileName(f?.name ?? null);
              void onFile(f);
            }}
          />
          <label
            htmlFor="results-csv"
            data-testid="choose-csv"
            className="inline-flex min-h-12 cursor-pointer items-center rounded-lg border border-line bg-white px-5 font-semibold text-ink hover:bg-surface peer-focus-visible:ring-2 peer-focus-visible:ring-leaf"
          >
            Choose CSV file
          </label>
          <p className="mt-1 text-sm" data-testid="chosen-csv" aria-live="polite">{fileName ? `Chosen: ${fileName}` : 'No file chosen yet'}</p>
          {/* Owner message 2026-12-20-01 §4: show organisers the format (made-up names, safe to try on a test race). */}
          <a href="/samples/official-results-sample.csv" download className="block mt-1 text-sm underline">
            Download a sample CSV
          </a>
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
          <Input id="results-note" name="note" maxLength={200} placeholder={back === 'organiser' ? 'e.g. Timing by our chip timing company' : 'e.g. Official timing sheet from the organiser'} />
        </Field>
        <label className="flex gap-2 items-start text-sm">
          <input type="checkbox" name="permission" value="yes" required />
          <span>
            {back === 'organiser'
              ? 'I have the right to publish these results on RunLime, and I am responsible for them being accurate.'
              : "I have the organiser's permission to publish these results on RunLime."}
          </span>
        </label>
        <Button type="submit" disabled={uploading || !parsed}>
          Upload results
        </Button>
        {state.error && <Notice tone="danger">{state.error}</Notice>}
      </form>
    </section>
  );
}
