// Scenario S09 (owner approval D-13, 21 Dec 2026): many synthetic runners check in to one synthetic race within two
// minutes, with double taps, repeats and "too far" tries. STAGING ONLY. Made-up data only; sends no email (accounts are
// made by the admin API and signed in with server-made links) and no notification (no registered phones; the race has
// no distances, so it matches nobody's race alerts). Prints numbers only: no tokens, no addresses.
//   run     : makes the accounts and the race, runs the check-ins, prints the results (the workflow always runs delete next)
//   delete  : deletes every account and race with this script's prefix (also run by the workflow after a failure)
//   verify  : independent count straight from the database (read-only SQL); fails if anything is left
//   LOAD_USERS=200 node scripts/staging-load-check.mjs run
import { appendFileSync } from 'node:fs';

const REF = 'fmnmylqxrmxuzmdcvmhs';
const PREFIX = 'load-check-';
const LAT = 10.65, LNG = -61.5;
const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key, SUPABASE_ACCESS_TOKEN: mgmt, GITHUB_STEP_SUMMARY } = process.env;
const RUN = process.env.GITHUB_RUN_ID ?? String(Date.now());
const N = Number(process.env.LOAD_USERS || 5);
const WINDOW_MS = Math.min(120_000, N * 1000);
const cmd = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const say = (line) => {
  console.log(line);
  if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, `${line}\n\n`);
};
if (url !== `https://${REF}.supabase.co`) throw new Error('The load check only runs on staging');
if (!Number.isInteger(N) || N < 1 || N > 200) throw new Error('LOAD_USERS must be 1 to 200');

async function call(path, init = {}) {
  const res = await fetch(`${url}${path}`, { ...init, headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]}: HTTP ${res.status} ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}
const minimal = { prefer: 'return=minimal' };

/** Runs jobs a few at a time so set-up and deletion stay gentle on the free plan. */
async function pool(items, size, fn) {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => { while (queue.length) await fn(queue.shift()); }));
}

async function makeUser(i) {
  const email = `${PREFIX}${RUN}-${i}@example.com`;
  const user = await call('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, email_confirm: true, user_metadata: { date_of_birth: '1990-01-01' } }) });
  await call('/rest/v1/profiles', { method: 'POST', headers: minimal, body: JSON.stringify({ id: user.id, display_name: `Load check ${i}`, date_of_birth: '1990-01-01', home_region_id: areaId, account_privacy: 'private' }) });
  await call('/rest/v1/user_roles', { method: 'POST', headers: minimal, body: JSON.stringify({ user_id: user.id, role: 'participant' }) });
  return { i, id: user.id, email };
}

/** Signs in through the normal sign-in endpoint. Respects its limit: on 429 it waits; it never tries to get round it. */
async function signIn(u) {
  for (let tries = 0; ; tries++) {
    const link = await call('/auth/v1/admin/generate_link', { method: 'POST', body: JSON.stringify({ type: 'magiclink', email: u.email }) });
    const token_hash = link.hashed_token ?? link.properties?.hashed_token;
    const res = await fetch(`${url}/auth/v1/verify`, { method: 'POST', headers: { apikey: anon, 'content-type': 'application/json' }, body: JSON.stringify({ type: 'magiclink', token_hash }) });
    if (res.ok) {
      const { access_token, expires_in } = await res.json();
      return { ...u, token: access_token, until: Date.now() + expires_in * 1000 };
    }
    if (res.status !== 429 || tries > 60) throw new Error(`sign-in: HTTP ${res.status}`);
    waits++;
    await sleep(15_000);
  }
}

let areaId, waits = 0;
const calls = [];
async function checkIn(u, event, kind, lat = LAT) {
  const t = performance.now();
  let status = 0, body = {};
  try {
    const res = await fetch(`${url}/rest/v1/rpc/check_in`, {
      method: 'POST', headers: { apikey: anon, authorization: `Bearer ${u.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ p_event: event, p_lat: lat, p_lng: LNG, p_accuracy_m: 10 }), signal: AbortSignal.timeout(30_000),
    });
    status = res.status;
    body = await res.json();
  } catch (e) { body = { message: e.name }; }
  calls.push({ kind, user: u.i, status, result: status === 200 ? body.result : `error ${status} ${body.code ?? body.message ?? ''}`.trim(), ms: Math.round(performance.now() - t) });
}

async function run() {
  const [area] = await call('/rest/v1/regions?kind=eq.area&select=id&order=sort&limit=1');
  areaId = area.id;
  const made = [];
  await pool(Array.from({ length: N }, (_, i) => i + 1), 4, async (i) => { made.push(await makeUser(i)); });
  console.log(`made ${made.length} synthetic accounts`);
  const users = [];
  for (const u of made) {
    users.push(await signIn(u));
    if (users.length % 25 === 0) console.log(`signed in ${users.length}`);
  }
  if (users.some((u) => u.until < Date.now() + 6 * 60_000)) throw new Error('some sign-ins would expire during the test');
  console.log(`signed in ${users.length}; waited for the sign-in limit ${waits} times`);

  const started = new Date().toISOString();
  const [ev] = await call('/rest/v1/events?select=id', {
    method: 'POST', headers: { prefer: 'return=representation' },
    body: JSON.stringify({ listing_source: 'runlime', slug: `${PREFIX}${RUN}`, name: 'Automated load check (please ignore)', starts_at: new Date(Date.now() + 20 * 60_000).toISOString(), region_id: areaId, venue_name: 'Load check venue', start_lat: LAT, start_lng: LNG, registration_url: 'https://example.org/load-check', status: 'published', published_at: started }),
  });

  // Arrivals: a quarter in the same second (the crowd at the start line), the rest spread over the window.
  const t0 = Date.now();
  await Promise.all(users.map(async (u, k) => {
    await sleep(k % 4 === 0 ? WINDOW_MS / 2 : Math.random() * WINDOW_MS * 0.9);
    if (k % 10 === 1) await checkIn(u, ev.id, 'too far first', LAT + 0.05);
    if (k % 4 === 2 || k % 8 === 0) await Promise.all([checkIn(u, ev.id, 'double tap'), checkIn(u, ev.id, 'double tap')]);
    else await checkIn(u, ev.id, 'check-in');
    if (k % 4 === 3) { await sleep(1500); await checkIn(u, ev.id, 'repeat'); }
  }));
  const seconds = Math.round((Date.now() - t0) / 1000);

  const rows = await call(`/rest/v1/check_ins?event_id=eq.${ev.id}&select=user_id`);
  const attempts = await call(`/rest/v1/checkin_attempts?event_id=eq.${ev.id}&select=reason`);
  const notices = await call(`/rest/v1/notifications?data->>event_id=eq.${ev.id}&select=id`);
  const ms = calls.map((c) => c.ms).sort((a, b) => a - b);
  const pct = (p) => ms[Math.min(ms.length - 1, Math.floor(ms.length * p))];
  const tally = {};
  for (const c of calls) tally[`${c.kind}: ${c.result}`] = (tally[`${c.kind}: ${c.result}`] ?? 0) + 1;
  const farExpected = users.filter((_, k) => k % 10 === 1).length;
  say(`INFO  ${N} runners, ${calls.length} requests in ${seconds} s; response time median ${pct(0.5)} ms, 95% ${pct(0.95)} ms, slowest ${ms.at(-1)} ms`);
  for (const [k, n] of Object.entries(tally).sort()) say(`INFO  ${k}: ${n}`);
  const checks = [
    [rows.length === N && new Set(rows.map((r) => r.user_id)).size === N, `one check-in per runner: ${rows.length} rows for ${N} runners`],
    [attempts.length === farExpected && attempts.every((a) => a.reason === 'too_far'), `"too far" tries recorded: ${attempts.length} of ${farExpected}`],
    [calls.every((c) => c.status === 200), `requests answered without an error: ${calls.filter((c) => c.status === 200).length} of ${calls.length}`],
    [notices.length === 0, `notifications created for the race: ${notices.length}`],
  ];
  for (const [ok, text] of checks) say(`${ok ? 'PASS' : 'FAIL'}  ${text}`);
  if (checks.some(([ok]) => !ok)) process.exitCode = 1;
}

async function testUsers() {
  const out = [];
  for (let page = 1; ; page++) {
    const { users } = await call(`/auth/v1/admin/users?per_page=200&page=${page}`);
    out.push(...users.filter((u) => u.email?.startsWith(PREFIX) && u.email.endsWith('@example.com')));
    if (users.length < 200) return out;
  }
}
async function remove() {
  const events = await call(`/rest/v1/events?slug=like.${PREFIX}*&select=id`, { method: 'DELETE', headers: { prefer: 'return=representation' } });
  const users = await testUsers();
  await pool(users, 4, (u) => call(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' }));
  say(`INFO  deleted ${events.length} synthetic race(s) and ${users.length} synthetic account(s)`);
}

async function verify() {
  const like = `'${PREFIX}%'`;
  const query = `select
    (select count(*) from auth.users where email like ${like}) as accounts,
    (select count(*) from auth.identities where identity_data->>'email' like ${like}) as identities,
    (select count(*) from auth.sessions s where not exists (select 1 from auth.users u where u.id = s.user_id)) as orphan_sessions,
    (select count(*) from public.profiles where display_name like 'Load check %') as profiles,
    (select count(*) from public.events where slug like ${like}) as races,
    (select count(*) from public.check_ins where lat = ${LAT} and lng = ${LNG} and checked_in_at > now() - interval '1 day') as check_ins,
    (select count(*) from public.checkin_attempts where lat = ${(LAT + 0.05).toFixed(3)} and lng = ${LNG} and created_at > now() - interval '1 day') as attempts,
    (select count(*) from auth.audit_log_entries where payload::text like '%${PREFIX}%') as auth_log_lines,
    (select count(*) from audit.log where table_name = 'events' and (coalesce(before, after)->>'name') = 'Automated load check (please ignore)') as race_audit_lines`;
  const res = await fetch(`https://api.supabase.com/v1/projects/${REF}/database/query/read-only`, { method: 'POST', headers: { authorization: `Bearer ${mgmt}`, 'content-type': 'application/json' }, body: JSON.stringify({ query }) });
  if (!res.ok) throw new Error(`verify: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  const [{ auth_log_lines, race_audit_lines, ...data }] = await res.json();
  const left = Object.values(data).reduce((a, n) => a + Number(n), 0);
  say(`${left === 0 ? 'PASS' : 'FAIL'}  left in the database after deletion: ${Object.entries(data).map(([k, n]) => `${k} ${n}`).join(', ')}`);
  say(`INFO  log lines that stay (append-only logs): sign-in log ${auth_log_lines}, race audit log ${race_audit_lines}`);
  if (left !== 0) process.exitCode = 1;
}

if (cmd === 'run') await run();
else if (cmd === 'delete') await remove();
else if (cmd === 'verify') await verify();
else throw new Error('usage: run | delete | verify');
