// Sample data for the photo-screen screenshots (Android UI check, flow photo-screens; owner message 2026-12-12-01 §2).
// Runs ONLY against a throwaway local Supabase on the CI runner (127.0.0.1). Synthetic people, races and pictures
// (coloured backgrounds with a label; no real people). Writes the app user's email and the ids the flow needs to $GITHUB_ENV;
// `node scripts/photo-screens-seed.mjs otp` then writes a fresh one-time code (masked). Prints no secrets.
//   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/photo-screens-seed.mjs
import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';

const { SUPABASE_URL: url, SUPABASE_ANON_KEY: anon, SUPABASE_SERVICE_ROLE_KEY: key, GITHUB_ENV } = process.env;
if (!url || !anon || !key) throw new Error('SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are required');
if (!/^http:\/\/(127\.0\.0\.1|localhost):54321$/.test(url)) throw new Error('Photo-screen sample data is only made on a local Supabase');
const RUN = Date.now().toString(36);
const service = { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json' };

async function call(path, init = {}, auth = service) {
  const res = await fetch(`${url}${path}`, { ...init, headers: { ...auth, ...(init.headers ?? {}) } });
  const text = await res.text();
  if (!res.ok) throw new Error(`${init.method ?? 'GET'} ${path.split('?')[0]}: HTTP ${res.status} ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : null;
}
const asUser = (token) => ({ apikey: anon, authorization: `Bearer ${token}`, 'content-type': 'application/json' });
const rpc = (fn, args, token) => call(`/rest/v1/rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) }, asUser(token));
const prefer = { prefer: 'return=minimal' };

// "otp" mode: a fresh one-time code for UI_EMAIL, made right before the emulator signs in (codes last 10 minutes
// locally; the APK build in between takes longer).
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
const setting = async (k) => (await call(`/rest/v1/app_settings?key=eq.${k}&select=value`))[0]?.value;

async function person(name, nickname, privacy) {
  const email = `photo-screens-${nickname}-${RUN}@example.com`;
  const password = `Pw-${Math.random().toString(36).slice(2)}-${Date.now()}`;
  const user = await call('/auth/v1/admin/users', { method: 'POST', body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { date_of_birth: '1990-01-01' } }) });
  await call('/rest/v1/profiles', { method: 'POST', headers: prefer, body: JSON.stringify({ id: user.id, display_name: name, nickname, date_of_birth: '1990-01-01', home_region_id: area.id, account_privacy: privacy }) });
  await call('/rest/v1/user_roles', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, role: 'participant' }) });
  await call('/rest/v1/user_preferences', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: user.id, region_ids: [], distance_km: [], onboarded_at: new Date().toISOString() }) });
  const s = await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }, { apikey: anon, 'content-type': 'application/json' });
  const terms = await setting('photos.required_terms_version');
  if (terms) await rpc('accept_posting_terms', {}, s.access_token);
  return { id: user.id, email, token: s.access_token };
}

async function race(name, daysAgo, slug) {
  const [ev] = await call('/rest/v1/events?select=id', {
    method: 'POST',
    headers: { prefer: 'return=representation' },
    body: JSON.stringify({
      listing_source: 'runlime', slug, name, starts_at: new Date(Date.now() - daysAgo * 86_400_000).toISOString(), region_id: area.id,
      venue_name: 'Queen’s Park Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/register',
      status: 'published', published_at: new Date().toISOString(),
    }),
  });
  return ev.id;
}
const checkIn = (u, ev) =>
  call('/rest/v1/check_ins', { method: 'POST', headers: prefer, body: JSON.stringify({ user_id: u.id, event_id: ev, status: 'gps', lat: 10.67, lng: -61.51, accuracy_m: 5, distance_m: 12 }) });

function picture(label, from, to, w, h) {
  const out = `/tmp/photo-screens-${w}-${label.replace(/\W+/g, '-')}.jpg`;
  execFileSync('convert', ['-size', `${w}x${h}`, `gradient:${from}-${to}`, '-gravity', 'center', '-fill', 'white', '-pointsize', String(Math.round(w / 14)), '-annotate', '0', label, '-quality', '85', out]);
  return readFileSync(out);
}
const version = await setting('photos.disclaimer_version');
async function post(u, ev, label, caption, from, to) {
  const form = new FormData();
  form.append('photo', new Blob([picture(label, from, to, 1600, 1200)], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('thumb', new Blob([picture(label, from, to, 600, 450)], { type: 'image/jpeg' }), 'thumb.jpg');
  form.append('disclaimer', 'accepted');
  form.append('disclaimer_version', String(version));
  if (ev) form.append('event_id', ev);
  form.append('caption', caption);
  const res = await fetch(`${url}/functions/v1/photos`, { method: 'POST', headers: { authorization: `Bearer ${u.token}`, apikey: anon }, body: form });
  const body = await res.json();
  if (!res.ok) throw new Error(`photo upload: HTTP ${res.status} ${JSON.stringify(body).slice(0, 200)}`);
  return body.id;
}

const ana = await person('Ana Mohammed', 'ana_runs', 'private');
const ben = await person('Ben Ramdass', 'ben_r', 'public');
const cara = await person('Cara Joseph', 'cara_j', 'public');
const savannah = await race('Savannah 5K', 8, `photo-screens-savannah-${Date.now()}`);
const pos10k = await race('Port of Spain 10K', 22, `photo-screens-pos10k-${Date.now()}`);
for (const u of [ana, ben, cara]) for (const ev of [savannah, pos10k]) await checkIn(u, ev);
await rpc('follow_user', { p_user: ben.id }, ana.token);
await rpc('follow_user', { p_user: cara.id }, ana.token);

// Oldest first, so the newest photos sit at the top of the feed.
await post(ben, pos10k, 'Start line', 'Cool morning for the 10K', '#14532D', '#3F7D0F');
await post(cara, null, 'Morning run', 'Easy laps before work', '#1E3A5F', '#7DD3FC');
await post(cara, savannah, 'Medal table', 'Done!', '#78350F', '#FBBF24');
const finish = await post(ben, savannah, 'Finish line', 'Strong finish today', '#14532D', '#A3E635');
await post(ben, savannah, 'Water station', 'Thanks to the volunteers', '#0F766E', '#5EEAD4');
const anaPhoto = await post(ana, savannah, 'My first 5K', 'Made it round', '#3F7D0F', '#D9F99D');
await rpc('like_photo', { p_photo: finish, p_like: true }, ana.token);
await rpc('like_photo', { p_photo: finish, p_like: true }, cara.token);
await rpc('add_photo_comment', { p_photo: finish, p_body: 'Great pace at the end!' }, cara.token);
await rpc('add_photo_comment', { p_photo: finish, p_body: 'See you at the next one' }, ana.token);

if (GITHUB_ENV) appendFileSync(GITHUB_ENV, `UI_EMAIL=${ana.email}\nPHOTO_ID=${finish}\nANA_PHOTO_ID=${anaPhoto}\nRACE_ID=${savannah}\nBEN_ID=${ben.id}\n`);
console.log('sample data ready: 3 runners, 2 races, 6 photos, 2 likes, 2 comments');
