// Sample data for the slice 6.26 graphics screenshots (Android UI check, flow graphics-screens; owner messages
// 2026-12-13-01 and -04). Runs ONLY against a throwaway local Supabase on the CI runner (127.0.0.1). Every name is a
// sample name marked "(sample)"; no real people, no faces. Writes the app user's email to $GITHUB_ENV;
// `node scripts/graphics-screens-seed.mjs otp` then writes a fresh one-time code (masked). Prints no secrets.
// Badges are awarded by the database's own triggers from the sample runs and check-ins (server-side, as in the app).
import { appendFileSync } from 'node:fs';

const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key, GITHUB_ENV } = process.env;
if (!url || !anon || !key) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are required');
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url)) throw new Error('Graphics-screen sample data is only made on a local Supabase');
const RUN = Date.now().toString(36);
const service = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };
const prefer = { prefer: 'return=minimal' };

async function call(path, init = {}, auth = service) {
  const res = await fetch(`${url}${path}`, { ...init, headers: { ...auth, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]}: HTTP ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}

if (process.argv[2] === 'otp') {
  const email = process.env.UI_EMAIL;
  if (!email) throw new Error('UI_EMAIL is required');
  const link = await call('/auth/v1/admin/generate_link', { method: 'POST', body: JSON.stringify({ type: 'magiclink', email }) });
  const otp = link.email_otp ?? link.properties?.email_otp;
  if (!otp) throw new Error('no one-time code returned');
  console.log(`::add-mask::${otp}`);
  if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `UI_OTP=${otp}\n`);
  console.log('one-time code ready');
  process.exit(0);
}

const [area] = await call('/rest/v1/regions?kind=eq.area&select=id&order=sort&limit=1');

async function person(first, optIn = true) {
  const email = `graphics-screens-${first.toLowerCase()}-${RUN}@example.com`;
  const user = await call('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password: `Pw-${Math.random().toString(36).slice(2)}-${Date.now()}`, email_confirm: true, user_metadata: { date_of_birth: '1990-01-01' } }) });
  await call('/rest/v1/profiles', { method: 'POST', headers: prefer, body: JSON.stringify({ id: user.id, display_name: `${first} (sample)`, date_of_birth: '1990-01-01', home_region_id: area.id, account_privacy: 'public', leaderboard_opt_in: optIn, leaderboard_prompted_at: new Date().toISOString() }) });
  await call('/rest/v1/user_roles', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, role: 'participant' }) });
  await call('/rest/v1/user_preferences', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, region_ids: [], distance_km: [], onboarded_at: new Date().toISOString() }) });
  return { id: user.id, email };
}

// A tracked run this week (counted: every split slower than 3:00 /km).
const now = Date.now();
// hoursAgo = null: the run ended 2 minutes ago, so race runs land in this week's board even on a Monday (the weekly
// board starts Monday 00:00 Port of Spain; a run dated the day before fell outside it on 14 Dec).
async function run(u, km, paceS, hoursAgo, link = null) {
  const moving = Math.round(km * paceS);
  const start = new Date(hoursAgo === null ? now - (moving + 60 + 120) * 1000 : now - hoursAgo * 3_600_000);
  const splits = Array.from({ length: Math.floor(km) }, (_, i) => paceS + ((i * 7) % 11) - 5);
  await call('/rest/v1/runs', {
    method: 'POST',
    headers: prefer,
    body: JSON.stringify({ id: crypto.randomUUID(), user_id: u.id, started_at: start.toISOString(), ended_at: new Date(start.getTime() + (moving + 60) * 1000).toISOString(), distance_m: Math.round(km * 1000), moving_seconds: moving, elapsed_seconds: moving + 60, avg_pace_sec_per_km: paceS, splits, point_count: 0, event_id: link?.event ?? null, check_in_id: link?.checkIn ?? null }),
  });
}
async function race(name, daysAgo) {
  const [ev] = await call('/rest/v1/events?select=id', {
    method: 'POST',
    headers: { prefer: 'return=representation' },
    body: JSON.stringify({ listing_source: 'runlime', slug: `graphics-${RUN}-${name.replace(/\W+/g, '-').toLowerCase()}`, name, starts_at: new Date(now - daysAgo * 86_400_000).toISOString(), region_id: area.id, venue_name: 'Sample venue', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/register', status: 'published', published_at: new Date().toISOString() }),
  });
  return ev.id;
}
// Owner rule 2026-12-13-06: only race activity counts on boards and badges, so the sample runs are race runs.
async function checkIn(u, ev) {
  const [c] = await call('/rest/v1/check_ins?select=id', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ user_id: u.id, event_id: ev, status: 'gps', lat: 10.67, lng: -61.51, accuracy_m: 5, distance_m: 12 }) });
  return { event: ev, checkIn: c.id };
}
async function club(name, members) {
  const [c] = await call('/rest/v1/clubs?select=id', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ name, region_id: area.id }) });
  for (const m of members) await call('/rest/v1/club_members', { method: 'POST', headers: prefer, body: JSON.stringify({ club_id: c.id, user_id: m.id, status: 'approved', is_primary: true }) });
}

const people = {};
for (const n of ['Ana', 'Ben', 'Cara', 'Dev', 'Eli', 'Fay', 'Gia', 'Hal', 'Ida', 'Jo']) people[n] = await person(n);
const p = people;
// Ana (the app user): 4 runs incl. a 21.2 km long run (First Stride, Long Run 21K); 3 races (Race Regular needs the setting's count).
const races = [await race('Sample Savannah 5K', 3), await race('Sample Coast 10K', 10), await race('Sample Hills 15K', 17)];
const links = {};
for (const n of ['Ana', 'Ben', 'Cara', 'Dev', 'Eli', 'Fay']) links[n] = await Promise.all(races.map((ev) => checkIn(p[n], ev)));
for (const n of ['Gia', 'Hal', 'Ida', 'Jo']) links[n] = [await checkIn(p[n], races[0])];
// Ana: three race runs (one 21.2 km: Long Run 21K) and one everyday 3 km run (saved, never counted).
await run(p.Ana, 5.2, 330, null, links.Ana[0]);
await run(p.Ana, 10.1, 345, 54, links.Ana[1]);
await run(p.Ana, 21.2, 360, 80, links.Ana[2]);
await run(p.Ana, 3.0, 400, 6);
const km = { Ben: 48, Cara: 31, Dev: 27, Eli: 22, Fay: 18, Gia: 15, Hal: 12, Ida: 9, Jo: 6 };
for (const [n, d] of Object.entries(km)) await run(p[n], d, 300 + d, null, links[n][0]);
await club(`Sample Harriers ${RUN}`, [p.Ana, p.Ben, p.Cara, p.Dev, p.Eli]);
await club(`Sample Striders ${RUN}`, [p.Fay, p.Gia, p.Hal, p.Ida, p.Jo]);

// Slice 6.27 chat screens: a 1-to-1 chat with Ben (two unread, one link), a group Ana runs, and a message request
// from Gia (outside Ana's default "people who follow each other" setting). Written with the service key (sample data only).
const iso = (minAgo) => new Date(now - minAgo * 60_000).toISOString();
async function conversation(kind, members, title, msgs) {
  const direct_key = kind === 'direct' ? members.map((m) => m.u.id).sort().join(':') : null;
  const [c] = await call('/rest/v1/conversations?select=id', { method: 'POST', headers: { prefer: 'return=representation' }, body: JSON.stringify({ kind, title, created_by: members[0].u.id, direct_key, created_at: iso(300), last_message_at: iso(msgs.at(-1)[2]) }) });
  for (const m of members) await call('/rest/v1/conversation_members', { method: 'POST', headers: prefer, body: JSON.stringify({ conversation_id: c.id, user_id: m.u.id, role: m.role ?? 'member', status: m.status ?? 'active', joined_at: iso(300), last_read_at: iso(m.readAgo ?? 0), last_delivered_at: iso(m.deliveredAgo ?? 0) }) });
  for (const [u, body, minAgo] of msgs) await call('/rest/v1/messages', { method: 'POST', headers: prefer, body: JSON.stringify({ conversation_id: c.id, sender_id: u.id, body, created_at: iso(minAgo) }) });
}
await conversation('direct', [{ u: p.Ana, readAgo: 30 }, { u: p.Ben, readAgo: 50, deliveredAgo: 5 }], null, [
  [p.Ben, 'Nice run at the Savannah 5K!', 180],
  [p.Ana, 'Thanks! Legs are still feeling it 😅', 170],
  [p.Ana, 'Running Sunday?', 40],
  [p.Ben, 'Yes, 6am at the Savannah', 12],
  [p.Ben, 'Route is here: https://example.org/sunday-route', 11],
]);
await conversation('group', [{ u: p.Ana, role: 'admin' }, { u: p.Cara }, { u: p.Dev }], 'Sunday long run crew', [
  [p.Ana, 'Who is in for 18 km on Sunday?', 240],
  [p.Cara, 'Me! Easy pace please', 230],
  [p.Dev, 'In. I will bring water 💧', 220],
]);
await conversation('direct', [{ u: p.Gia }, { u: p.Ana, status: 'request', readAgo: 400 }], null, [[p.Gia, 'Hi Ana, are you in the Harriers? I would like to join a Sunday group.', 25]]);

const badges = await call(`/rest/v1/user_badges?user_id=eq.${p.Ana.id}&select=badge`);
if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `UI_EMAIL=${p.Ana.email}\n`);
console.log(`sample data ready: 10 sample runners, 3 races, 2 clubs, 3 chats; the app user has ${badges.length} badge(s): ${badges.map((b) => b.badge).join(', ')}`);
