import { describe, expect, it } from 'vitest';
import { parseResultTime, parseResultsCsv, splitCsvLine } from '../src/results';

describe('official results CSV (6.21)', () => {
  it('reads common column names, quotes and times', () => {
    const r = parseResultsCsv('﻿Pos,Bib No,Runner,Age Group,Chip Time\r\n1,101,"Lewis, Kai",M30,18:00\r\n2,102,Ana Ramdeen,F30,1:02:03.4\r\n,,,,\r\n3,,Late Finisher,,DNF\r\n');
    if ('error' in r) throw new Error(r.error);
    expect(r.columns).toEqual({ place: 'Pos', bib: 'Bib No', name: 'Runner', category: 'Age Group', time_s: 'Chip Time' });
    expect(r.rows[0]).toEqual({ place: 1, bib: '101', name: 'Lewis, Kai', category: 'M30', distance: null, time_s: 1080 });
    expect(r.rows[1]!.time_s).toBe(3723);
    expect(r.rows[2]).toMatchObject({ name: 'Late Finisher', time_s: null, bib: null });
    expect(r.skipped).toEqual([4]);
  });
  it('semicolon files work; a missing name column or too many rows is explained', () => {
    const r = parseResultsCsv('Place;Name;Time\n1;Kai;17:59');
    expect('rows' in r && r.rows[0]!.time_s).toBe(1079);
    expect(parseResultsCsv('Place,Time\n1,17:59')).toEqual({ error: expect.stringContaining('No name column') });
    expect(parseResultsCsv('Name\nA\nB\nC', 2)).toEqual({ error: expect.stringContaining('Too many rows') });
    expect(parseResultsCsv('Name')).toEqual({ error: expect.stringContaining('header row') });
  });
  it('helpers', () => {
    expect(splitCsvLine('a,"b ""c""",d')).toEqual(['a', 'b "c"', 'd']);
    expect(parseResultTime('25:61')).toBeNull();
    expect(parseResultTime('1500')).toBe(1500);
    expect(parseResultTime('')).toBeNull();
  });
});

describe('sample CSV on the website (owner message 2026-12-20-01 §4)', () => {
  it('apps/web/public/samples/official-results-sample.csv parses: 8 results, every column read, times in seconds', async () => {
    const { readFileSync } = await import('node:fs');
    const { fileURLToPath } = await import('node:url');
    const text = readFileSync(fileURLToPath(new URL('../../../apps/web/public/samples/official-results-sample.csv', import.meta.url)), 'utf8');
    const r = parseResultsCsv(text);
    if ('error' in r) throw new Error(r.error);
    expect(r.rows).toHaveLength(8);
    expect(r.skipped).toEqual([]);
    expect(Object.keys(r.columns).sort()).toEqual(['bib', 'category', 'name', 'place', 'time_s'].sort());
    expect(r.rows[0]).toMatchObject({ place: 1, bib: '101', name: 'Sample Runner One' });
    expect(r.rows[7]!.time_s).toBe(3735);
  });
});
