// IR-N04: the race report must cover every kind of race notice, and must not suggest that a phone showed one.
// Runs the report with a stand-in for the database and reads what it asked and printed. No network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

process.env.SUPABASE_ACCESS_TOKEN = 'test';
process.env.SUPABASE_PROJECT_REF = 'test';
const asked = [];
globalThis.fetch = async (url, init) => {
  if (init?.body) asked.push(JSON.parse(init.body).query);
  return new Response(JSON.stringify(String(url).includes('/logs') ? { result: [] } : []), { status: 200 });
};
const lines = [];
const log = console.log;
console.log = (...a) => lines.push(a.join(' '));
await import('./race-notice-delivery.mjs');
console.log = log;

const kinds = [...readFileSync(new URL('../supabase/migrations/20261018000600_notifications.sql', import.meta.url), 'utf8').matchAll(/'(race_\w+)'/g)].map((m) => m[1]);
const races = asked.find((q) => q.includes("'race_postponed'"));
assert.ok(races, 'there is a query about race notices');
for (const kind of new Set([...kinds, 'checkin_update', 'smart_race', 'organiser_message'])) assert.ok(races.includes(`'${kind}'`), `race notices cover ${kind}`);
assert.match(races, /deadline/, 'a deadline reminder is told apart from a new race');
assert.doesNotMatch(races, /\b(title|body|name|token)\b/, 'no text, names or tokens');
const out = lines.join('\n');
for (const stage of ['made', 'tries', 'handed_over', 'receipt']) assert.match(out, new RegExp(`\\b${stage}`), `the report explains "${stage}"`);
assert.match(out, /does not show that the phone displayed it/, 'and what it cannot tell');
console.log(`race notice report: ${asked.length} queries checked`);
