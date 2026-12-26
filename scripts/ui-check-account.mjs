// Throwaway staging account for the Android UI check (emulator). Never production; prints no secrets.
//   create: makes an 18+ account with a profile and finished onboarding, writes its id/email/one-time code to
//           $GITHUB_ENV (the code is masked in logs) so the emulator flow can sign in without sending an email.
//   delete: removes every account this script created (email prefix), including leftovers from failed runs, and
//           every test race it created (slug prefix).
//   create --with-race: also makes a published test race starting in 20 minutes with its pin at
//           10.6500, -61.5000 (an open area, staging only) and writes CHECKIN_EVENT_ID to $GITHUB_ENV.
//   create --with-race --postponed: also checks the account in to the race and then postpones it (see postpone).
//   create --with-notice: also one notice for this account, and the next real race's id and name for the check to look for.
//   notice-on-request: a second notice once /tmp/want-notice is there.
//   postpone: postpones the test race to 2 days later (owner test B4.4) and prints the check-ins left (expect 0) and the
//           "Check in again" notices sent (expect 1).
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/ui-check-account.mjs create|delete|postpone
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';

const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, GITHUB_ENV, GITHUB_RUN_ID } = process.env;
if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required');
if (!/^https:\/\/fmnmylqxrmxuzmdcvmhs\.supabase\.co$/.test(url)) throw new Error('UI check accounts are only made on staging');
const PREFIX = 'ui-check-';
const headers = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };

async function call(path, init = {}) {
  const res = await fetch(`${url}${path}`, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]}: HTTP ${res.status} ${text.slice(0, 160)}`);
  return text ? JSON.parse(text) : null;
}

async function create() {
  const email = `${PREFIX}${GITHUB_RUN_ID ?? Date.now()}@example.com`;
  const user = await call('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email, email_confirm: true, user_metadata: { date_of_birth: '1990-01-01' } }),
  });
  const [area] = await call('/rest/v1/regions?kind=eq.area&select=id&order=sort&limit=1');
  const prefer = { prefer: 'return=minimal' };
  await call('/rest/v1/profiles', { method: 'POST', headers: prefer, body: JSON.stringify({ id: user.id, display_name: 'UI Check', date_of_birth: '1990-01-01', home_region_id: area.id }) });
  await call('/rest/v1/user_roles', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, role: 'participant' }) });
  await call('/rest/v1/user_preferences', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, region_ids: [], distance_km: [], onboarded_at: new Date().toISOString() }) });
  const link = await call('/auth/v1/admin/generate_link', { method: 'POST', body: JSON.stringify({ type: 'magiclink', email }) });
  const otp = link.email_otp ?? link.properties?.email_otp;
  if (!otp) throw new Error('no one-time code returned');
  console.log(`::add-mask::${otp}`);
  if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `UI_EMAIL=${email}\nUI_OTP=${otp}\n`);
  console.log(`created staging UI-check account ${email}`);
  if (process.argv.includes('--with-notice')) {
    await notice(user.id, 'Earlier check notice');
    // The next race that is on the calendar anyway: the check looks for it. Only read.
    const [next] = await call(`/rest/v1/events?status=eq.published&starts_at=gt.${new Date().toISOString()}&select=id,name&order=starts_at&limit=1`);
    if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `UI_USER_ID=${user.id}\nUI_RACE_ID=${next?.id ?? ''}\nUI_RACE_NAME=${(next?.name ?? '').replace(/[\r\n]/g, ' ')}\n`);
  }
  if (process.argv.includes('--with-race')) {
    const slug = `${PREFIX}race-${GITHUB_RUN_ID ?? Date.now()}`;
    const [ev] = await call('/rest/v1/events?select=id', {
      method: 'POST',
      headers: { prefer: 'return=representation' },
      body: JSON.stringify({
        listing_source: 'runlime', slug, name: 'UI check race (automated test)', starts_at: new Date(Date.now() + 20 * 60_000).toISOString(),
        region_id: area.id, venue_name: 'UI check venue', start_lat: 10.65, start_lng: -61.5, registration_url: 'https://example.org/ui-check',
        status: 'published', published_at: new Date().toISOString(),
      }),
    });
    if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `CHECKIN_EVENT_ID=${ev.id}\n`);
    console.log(`created staging test race ${ev.id}`);
    if (process.argv.includes('--postponed')) {
      // Owner test B4.4: the account checks in (as the app would), then the race is postponed.
      await call('/rest/v1/check_ins', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, event_id: ev.id, status: 'gps', lat: 10.65, lng: -61.5, accuracy_m: 5, distance_m: 10 }) });
      process.env.CHECKIN_EVENT_ID = ev.id;
      await postpone();
    }
  }
}

/** A notice for the throwaway account only. */
async function notice(userId, title) {
  await call('/rest/v1/notifications', { method: 'POST', headers: { prefer: 'return=minimal' }, body: JSON.stringify({ user_id: userId, kind: 'checkin_update', title, body: 'Automated check', data: {} }) });
}

/** Waits for /tmp/want-notice (up to 40 minutes), then makes the second notice and says whether that phone is registered. */
async function noticeOnRequest() {
  const id = process.env.UI_USER_ID;
  for (let i = 0; i < 800 && !existsSync('/tmp/want-notice'); i++) await new Promise((r) => setTimeout(r, 3000));
  if (!existsSync('/tmp/want-notice')) return;
  const tokens = await call(`/rest/v1/push_tokens?user_id=eq.${id}&select=user_id`).catch((e) => `unknown (${e.message.slice(0, 60)})`);
  await notice(id, 'Second check notice');
  writeFileSync('/tmp/notice-made', Array.isArray(tokens) ? String(tokens.length) : tokens);
}

// Parallel UI checks share staging: each run removes only its own account and race, plus leftovers older than
// 3 hours from failed runs (no check runs that long), so it never deletes another run's test data mid-flow.
const STALE_MS = 3 * 60 * 60_000;
const OWN_EMAIL = GITHUB_RUN_ID ? `${PREFIX}${GITHUB_RUN_ID}@example.com` : null;
const isTestUser = (u) => u.email?.startsWith(PREFIX) && u.email.endsWith('@example.com');
const isOwnUser = (u) => (OWN_EMAIL ? u.email === OWN_EMAIL : isTestUser(u));

async function remove() {
  const { users } = await call('/auth/v1/admin/users?per_page=200');
  const cutoff = Date.now() - STALE_MS;
  const mine = users.filter((u) => isTestUser(u) && (isOwnUser(u) || Date.parse(u.created_at) < cutoff));
  for (const u of mine) await call(`/auth/v1/admin/users/${u.id}`, { method: 'DELETE' });
  console.log(`deleted ${mine.length} UI-check account(s)`);
  let n = 0;
  if (GITHUB_RUN_ID) n += (await call(`/rest/v1/events?slug=eq.${PREFIX}race-${GITHUB_RUN_ID}&select=id`, { method: 'DELETE', headers: { prefer: 'return=representation' } })).length;
  // Test races start 20 minutes after they are made, so one that started more than 3 hours ago is a leftover.
  const old = GITHUB_RUN_ID ? `&starts_at=lt.${new Date(cutoff).toISOString()}` : '';
  n += (await call(`/rest/v1/events?slug=like.${PREFIX}race-*${old}&select=id`, { method: 'DELETE', headers: { prefer: 'return=representation' } })).length;
  console.log(`deleted ${n} UI-check race(s)`);
}

// report: the saved runs of UI-check accounts (numbers only, test accounts only), as evidence for the run check.
async function report() {
  const { users } = await call('/auth/v1/admin/users?per_page=200');
  const ids = users.filter(isOwnUser).map((u) => u.id);
  if (!ids.length) return console.log('no UI-check accounts');
  const cis = await call(`/rest/v1/check_ins?user_id=in.(${ids.join(',')})&select=status`);
  const att = await call(`/rest/v1/checkin_attempts?user_id=in.(${ids.join(',')})&select=reason,distance_m`);
  console.log(`INFO  check-ins on staging: ${cis.map((c) => c.status).join(', ') || 'none'}; failed attempts: ${att.map((a) => `${a.reason} (${Math.round(a.distance_m)} m)`).join(', ') || 'none'}`);
  // A saved run may still be uploading in the background: wait up to 2 minutes for it.
  const wantRun = process.argv.includes('--expect-m');
  let runs = [];
  for (let waited = 0; ; waited += 10) {
    runs = await call(`/rest/v1/runs?user_id=in.(${ids.join(',')})&select=distance_m,point_count,moving_seconds,elapsed_seconds,event_id,created_at`);
    if (runs.length || !wantRun || waited >= 120) {
      if (wantRun) console.log(`INFO  saved run ${runs.length ? 'found' : 'not found'} after ${waited} s of waiting`);
      break;
    }
    await new Promise((r) => setTimeout(r, 10_000));
  }
  if (!runs.length) console.log('INFO  saved runs on staging: none');
  for (const r of runs) console.log(`INFO  saved run on staging: ${r.distance_m} m, ${r.point_count} kept points, moving ${r.moving_seconds} s, elapsed ${r.elapsed_seconds} s, linked to the test race: ${r.event_id ? 'yes' : 'no'}`);
  // --expect-m <metres>: the saved run must be within 10% of the replayed route, and the check-ins must be right.
  const i = process.argv.indexOf('--expect-m');
  if (i > 0) {
    const want = Number(process.argv[i + 1]);
    const problems = [];
    if (runs.length !== 1) problems.push(`expected 1 saved run, found ${runs.length}`);
    else if (Math.abs(runs[0].distance_m - want) / want > 0.1) problems.push(`saved run ${runs[0].distance_m} m is more than 10% from ${want} m`);
    if (!cis.some((c) => c.status === 'gps')) problems.push('no GPS check-in');
    if (!att.some((a) => a.reason === 'too_far')) problems.push('no "too far" attempt');
    if (problems.length) {
      console.log(`FAIL  staging records: ${problems.join('; ')}`);
      process.exit(1);
    }
    console.log(`PASS  staging records: GPS check-in, "too far" attempt, saved run within 10% of ${want} m`);
  }
}

async function postpone() {
  const id = process.env.CHECKIN_EVENT_ID;
  if (!id) throw new Error('CHECKIN_EVENT_ID is required');
  const [ev] = await call(`/rest/v1/events?id=eq.${id}&slug=like.${PREFIX}race-*&select=starts_at`);
  if (!ev) throw new Error('test race not found');
  const before = await call(`/rest/v1/check_ins?event_id=eq.${id}&select=id`);
  await call(`/rest/v1/events?id=eq.${id}`, {
    method: 'PATCH',
    headers: { prefer: 'return=minimal' },
    body: JSON.stringify({ status: 'postponed', status_reason: 'UI check: postponed', original_starts_at: ev.starts_at, starts_at: new Date(Date.now() + 2 * 86_400_000).toISOString() }),
  });
  const after = await call(`/rest/v1/check_ins?event_id=eq.${id}&select=id`);
  const notices = await call(`/rest/v1/notifications?kind=eq.checkin_update&data->>event_id=eq.${id}&title=like.Check%20in%20again*&select=id`);
  const ok = before.length === 1 && after.length === 0 && notices.length === 1;
  const line = `${ok ? 'PASS' : 'FAIL'}  postponed: check-ins ${before.length} → ${after.length}; "Check in again" notices ${notices.length}`;
  console.log(line);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${line}\n\n`);
  if (!ok) process.exitCode = 1;
}

const cmd = process.argv[2];
if (cmd === 'create') await create();
else if (cmd === 'delete') await remove();
else if (cmd === 'report') await report();
else if (cmd === 'postpone') await postpone();
else if (cmd === 'notice-on-request') await noticeOnRequest();
else throw new Error('usage: create | delete | report | postpone');
