import { createHash, randomBytes } from 'node:crypto';
import { devices, expect, test } from '@playwright/test';
import { admin, createUserWithProfile, signInWithEmail, uniqueEmail } from './helpers';

// Owner message 2026-12-21-12: the website is for organisers and admins plus public race pages; runners are always sent
// to the app. Race-day emergency details are edited by the event team and shown on race day only.
async function race(starts: Date, extra: Record<string, unknown> = {}) {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const slug = `e2e-app-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const { data } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug, name: 'E2E App First 5K', starts_at: starts.toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString(), ...extra })
    .select('id')
    .single()
    .throwOnError();
  return { id: data!.id as string, slug };
}

test('app first (21-12): every public page pushes to the app; runner actions say "Do this in the app"', async ({ page }) => {
  const { slug } = await race(new Date(Date.now() + 20 * 86_400_000));
  await page.goto(`/e/${slug}`);
  const banner = page.getByTestId('app-banner');
  await expect(banner).toContainText('See this race in the RunLime app');
  await expect(banner.getByRole('link', { name: 'Open app' })).toHaveAttribute('href', '/get-app');
  await expect(banner).toBeInViewport(); // sticky: visible without scrolling
  const actions = page.getByTestId('app-actions');
  await expect(actions.getByRole('link')).toHaveCount(6);
  await expect(actions.getByText('Do this in the app')).toHaveCount(6);
  await expect(page.getByTestId('race-day-emergency')).toHaveCount(0);

  await banner.getByRole('link', { name: 'Open app' }).click();
  await expect(page.getByRole('heading', { name: 'Join the pilot' })).toBeVisible();
  await expect(page.getByTestId('app-banner')).toHaveCount(0);
  for (const path of ['/', '/races', '/legal/privacy', '/support']) {
    await page.goto(path);
    await expect(page.getByTestId('app-banner')).toBeVisible();
  }
  await page.goto('/sign-in');
  await expect(page.getByTestId('app-banner')).toHaveCount(0);
});

test('app first (21-12): an Android browser gets an address that opens the installed app, with the join page as fallback', async ({ browser }) => {
  const { slug } = await race(new Date(Date.now() + 20 * 86_400_000));
  const ctx = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent });
  const page = await ctx.newPage();
  await page.goto(`/e/${slug}`);
  const open = page.getByTestId('app-banner').getByRole('link', { name: 'Open app' });
  await expect(open).toHaveAttribute('href', new RegExp(`^intent://e/${slug}#Intent;scheme=runlime;package=tt\\.runlime\\.app\\.dev;S\\.browser_fallback_url=[^;]+get-app;end$`));
  await ctx.close();
});

test('app first (21-12): Android App Links file; one setting switches the join page to the Play Store', async ({ page }) => {
  const res = await page.request.get('/.well-known/assetlinks.json', { maxRedirects: 0 });
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('application/json');
  const [link] = (await res.json()) as { target: { package_name: string; sha256_cert_fingerprints: string[] } }[];
  expect(link!.target.package_name).toBe('tt.runlime.app.dev');
  expect(link!.target.sha256_cert_fingerprints).toHaveLength(1); // RunLime's own key only (Q10)
  for (const f of link!.target.sha256_cert_fingerprints) expect(f).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);

  const db = admin();
  const store = 'https://play.google.com/store/apps/details?id=tt.runlime.app';
  try {
    await db.from('app_settings').update({ value: store }).eq('key', 'app.store_url').throwOnError();
    const go = await page.request.get('/get-app', { maxRedirects: 0 });
    expect(go.status()).toBe(307);
    expect(go.headers()['location']).toBe(store);
  } finally {
    await db.from('app_settings').update({ value: '' }).eq('key', 'app.store_url');
  }
});

test('race-day emergency details (21-12): the event team edits them; the public sees them on race day only', async ({ browser }) => {
  const db = admin();
  const email = uniqueEmail('emerg');
  const owner = await createUserWithProfile(email, 'Erin Organiser');
  const { data: org } = await db
    .from('organisations')
    .insert({ name: `E2E Medics ${Date.now()}`, slug: `e2e-medics-${Date.now()}`, contact_email: 'medics@example.org', contact_phone: '868-555-0100', about: 'Community 5Ks in Central Trinidad since 2012.', status: 'verified' })
    .select('id')
    .single()
    .throwOnError();
  await db.from('organisation_members').insert({ organisation_id: org!.id, user_id: owner, role: 'owner' }).throwOnError();
  await db.from('user_roles').insert({ user_id: owner, role: 'organiser' }).throwOnError();
  const { id, slug } = await race(new Date(Date.now() + 20 * 86_400_000), { listing_source: 'organiser', organisation_id: org!.id });

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInWithEmail(page, email, '1985-02-02', `/organiser/events/${id}`);
  const form = page.getByTestId('emergency-form');
  await form.getByLabel('Medical tent location').fill('Beside the finish arch');
  await form.getByLabel('Race emergency contact').fill('Race doctor');
  await form.getByRole('button', { name: 'Save emergency details' }).click();
  await expect(form.getByText("Add the emergency contact's phone number")).toBeVisible();
  await expect(form.getByLabel('Medical tent location')).toHaveValue('Beside the finish arch');
  await form.getByLabel('Their phone number').fill('868 555-0199');
  await form.getByRole('button', { name: 'Save emergency details' }).click();
  await expect(form.getByText('Race-day emergency details saved.')).toBeVisible();
  await page.reload();
  await expect(form.getByLabel('Their phone number')).toHaveValue('868 555-0199');
  // Typing before the page has finished loading (slow phone) is kept, also after typing in another box and saving.
  await page.route('**/_next/static/**', async (r) => {
    if (r.request().resourceType() === 'script') await new Promise((done) => setTimeout(done, 1500));
    await r.continue();
  });
  await page.reload({ waitUntil: 'commit' });
  await form.getByLabel('Medical tent location').fill('Beside the start arch');
  await page.waitForLoadState('networkidle');
  await form.getByLabel('Race emergency contact').fill('First-aid lead');
  await expect(form.getByLabel('Medical tent location')).toHaveValue('Beside the start arch');
  await form.getByRole('button', { name: 'Save emergency details' }).click();
  await expect(form.getByText('Race-day emergency details saved.')).toBeVisible();
  await expect(form.getByLabel('Medical tent location')).toHaveValue('Beside the start arch');
  await ctx.close();

  const anon = await browser.newContext();
  const pub = await anon.newPage();
  await pub.goto(`/e/${slug}`);
  await expect(pub.getByRole('heading', { name: 'E2E App First 5K' })).toBeVisible();
  await expect(pub.getByTestId('race-day-emergency')).toHaveCount(0);
  await db.from('events').update({ starts_at: new Date().toISOString() }).eq('id', id).throwOnError();
  await pub.reload();
  const box = pub.getByTestId('race-day-emergency');
  await expect(box).toContainText('Medical tent: Beside the start arch');
  await expect(box.getByRole('link', { name: '868 555-0199' })).toHaveAttribute('href', 'tel:8685550199');
  await expect(box.getByRole('link', { name: '811' })).toHaveAttribute('href', 'tel:811');
  await anon.close();
});

test('live-position link without the app (MR7-12): a page with no position, not in search engines', async ({ browser }) => {
  const id = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
  const ctx = await browser.newContext({ userAgent: devices['Pixel 7'].userAgent });
  const page = await ctx.newPage();
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto(`/live/${id}`);
  await expect(page.getByRole('heading', { name: 'Open this in the RunLime app' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open app' })).toHaveAttribute('href', new RegExp(`^intent://live/${id}#Intent;scheme=runlime;`));
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('.maplibregl-map')).toHaveCount(0);
  expect(asked.filter((u) => /read_live|live_positions/.test(u))).toEqual([]);
  expect((await page.request.get('/live/not-an-id')).status()).toBe(404);
  await ctx.close();
});

test('emergency link: anyone opens it in a browser, the website never receives the secret, and Stop kills it', async ({ browser }) => {
  const db = admin();
  const { data: made } = await db.auth.admin.createUser({ email: `elink.${Date.now()}@e2e.runlime.test`, email_confirm: true });
  const owner = made.user!.id;
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  await db.from('profiles').insert({ id: owner, display_name: 'Link Runner', date_of_birth: '1990-06-15', home_region_id: area!.id }).throwOnError();
  const token = randomBytes(32).toString('hex');
  const at = new Date().toISOString();
  const { data: link } = await db
    .from('emergency_links')
    .insert({ owner_id: owner, token_hash: `\\x${createHash('sha256').update(token).digest('hex')}`, expires_at: new Date(Date.now() + 3600_000).toISOString(), lat: 10.66, lng: -61.51, accuracy_m: 12, fixed_at: at, street: 'Maraval Road, Port of Spain', street_at: at })
    .select('id')
    .single()
    .throwOnError();
  const ctx = await browser.newContext(); // no account, no cookies
  const page = await ctx.newPage();
  const asked: { url: string; referer: string | undefined }[] = [];
  page.on('request', (r) => asked.push({ url: r.url(), referer: r.headers()['referer'] }));
  const answer = await page.goto(`/where#${token}`);
  await expect(page.getByText('Near Maraval Road, Port of Spain')).toBeVisible();
  expect(answer!.headers()['x-robots-tag']).toContain('noindex');
  expect(answer!.headers()['referrer-policy']).toBe('no-referrer');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  expect(await page.locator('body').innerText()).not.toMatch(/10\.66|61\.51|Link Runner/);
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveAttribute('href', /10\.66/);
  expect(asked.filter((r) => r.url.replace(/#.*$/, '').includes(token) || r.referer?.includes(token))).toEqual([]);

  // Ended by itself: only the street.
  await db.from('emergency_links').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('id', link!.id).throwOnError();
  await expect(page.getByText('Last known street: Maraval Road, Port of Spain')).toBeVisible({ timeout: 25_000 });
  await expect(page.getByRole('link', { name: 'Open the map' })).toHaveCount(0);

  // Stopped: the open page empties itself, and a new visit shows nothing.
  await db.from('emergency_links').delete().eq('id', link!.id).throwOnError();
  await expect(page.getByTestId('link-ended')).toBeVisible({ timeout: 25_000 });
  expect(await page.locator('body').innerText()).not.toContain('Maraval');
  await ctx.close();
  await db.auth.admin.deleteUser(owner);
});
