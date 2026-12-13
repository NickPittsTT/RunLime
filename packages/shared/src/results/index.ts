/**
 * Slice 6.21: official results from an organiser's timing sheet (CSV). Read the header to find the columns,
 * accept common names, and turn times into seconds. Nothing here is ever counted for leaderboards or bests.
 */
export interface ResultRow {
  place: number | null;
  bib: string | null;
  name: string;
  category: string | null;
  distance: string | null;
  time_s: number | null;
}
export interface ParsedResults {
  rows: ResultRow[];
  /** Line numbers (1-based, as in a spreadsheet) skipped because they had no name. */
  skipped: number[];
  /** Columns that were found, e.g. { name: 'Runner', time_s: 'Chip Time' }. */
  columns: Partial<Record<keyof ResultRow, string>>;
}

const HEADERS: Record<keyof ResultRow, string[]> = {
  place: ['place', 'pos', 'position', 'overall', 'rank', 'overall place'],
  bib: ['bib', 'bib no', 'bib number', 'number', 'no', 'race number'],
  name: ['name', 'runner', 'athlete', 'participant', 'full name'],
  category: ['category', 'cat', 'division', 'age group', 'class'],
  distance: ['distance', 'race', 'event'],
  time_s: ['chip time', 'net time', 'time', 'finish time', 'gun time', 'official time'],
};

/** Splits one CSV line, honouring double quotes ("a, b" and "" escapes). */
export function splitCsvLine(line: string, sep = ','): string[] {
  const out: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  out.push(cur);
  return out.map((s) => s.trim());
}

/** "1:23:45", "23:45", "23:45.6" or plain seconds → whole seconds; null if unreadable. */
export function parseResultTime(s: string): number | null {
  const t = s.trim();
  if (!t) return null;
  if (/^\d+(\.\d+)?$/.test(t)) {
    const n = Math.round(Number(t));
    return n > 0 && n <= 172800 ? n : null;
  }
  const m = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.\d+)?$/.exec(t);
  if (!m) return null;
  const secs = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return Number(m[3]) < 60 && secs > 0 && secs <= 172800 ? secs : null;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

export function parseResultsCsv(text: string, maxRows = 5000): ParsedResults | { error: string } {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l, i, a) => l.trim() !== '' || i < a.length - 1);
  if (lines.length < 2) return { error: 'The file needs a header row and at least one result.' };
  const first = lines[0]!;
  const sep = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : first.includes('\t') && !first.includes(',') ? '\t' : ',';
  const header = splitCsvLine(first, sep).map((h) => h.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim());
  const col: Partial<Record<keyof ResultRow, number>> = {};
  const columns: ParsedResults['columns'] = {};
  const raw = splitCsvLine(first, sep);
  for (const key of Object.keys(HEADERS) as (keyof ResultRow)[]) {
    for (const name of HEADERS[key]) {
      const i = header.indexOf(name);
      if (i >= 0 && !Object.values(col).includes(i)) {
        col[key] = i;
        columns[key] = raw[i];
        break;
      }
    }
  }
  if (col.name === undefined) return { error: 'No name column found. Name the column "Name" (or Runner / Athlete).' };
  const rows: ResultRow[] = [];
  const skipped: number[] = [];
  for (let li = 1; li < lines.length; li++) {
    if (!lines[li]!.trim()) continue;
    const cells = splitCsvLine(lines[li]!, sep);
    const get = (k: keyof ResultRow) => (col[k] === undefined ? '' : (cells[col[k]!] ?? '').trim());
    const name = get('name');
    if (!name) {
      skipped.push(li + 1);
      continue;
    }
    const place = Number.parseInt(get('place'), 10);
    rows.push({
      place: Number.isFinite(place) && place > 0 ? place : null,
      bib: get('bib') ? clip(get('bib'), 20) : null,
      name: clip(name, 100),
      category: get('category') ? clip(get('category'), 40) : null,
      distance: get('distance') ? clip(get('distance'), 20) : null,
      time_s: parseResultTime(get('time_s')),
    });
  }
  if (rows.length === 0) return { error: 'No results with a name were found.' };
  if (rows.length > maxRows) return { error: `Too many rows (${rows.length}). The most in one upload is ${maxRows}.` };
  return { rows, skipped, columns };
}
