import { expect, test } from '@playwright/test';
import { admin, createUserWithProfile, signInAdmin, signInWithEmail, signedInUser, uniqueEmail } from './helpers';

test('GPS check-in (Phase 4): a runner too far away asks for help; an admin approves with a reason; a radius fix re-tests failed attempts', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const name = `E2E Check-in 5K ${Date.now()}`;
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug: `e2e-checkin-${Date.now()}`, name, starts_at: new Date(Date.now() + 20 * 60_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();
  const near = await signedInUser('Near Runner');
  const far = await signedInUser('Far Runner');
  const later = await signedInUser('Later Runner');

  // In the window and inside 500 m: checked in. Location stored rounded to 3 decimals.
  expect((await near.client.rpc('check_in', { p_event: ev!.id, p_lat: 10.672, p_lng: -61.51, p_accuracy_m: 8 })).data.result).toBe('ok');
  // 1.7 km away: too far → help request.
  expect((await far.client.rpc('check_in', { p_event: ev!.id, p_lat: 10.6853, p_lng: -61.51, p_accuracy_m: 15 })).data.result).toBe('too_far');
  expect((await far.client.rpc('request_checkin_help', { p_event: ev!.id, p_note: 'At the registration tent' })).error).toBeNull();
  // 800 m away: too far (fixed later by a radius correction).
  expect((await later.client.rpc('check_in', { p_event: ev!.id, p_lat: 10.6772, p_lng: -61.51, p_accuracy_m: 10 })).data.result).toBe('too_far');

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/checkins');
  const item = page.getByTestId('checkin-help').filter({ hasText: 'Far Runner' });
  await expect(item).toContainText(name);
  await expect(item).toContainText('Too far from the pin');
  await expect(item).toContainText('At the registration tent');
  await item.getByLabel('Reason for approving').fill('Confirmed by the race director');
  await item.getByRole('button', { name: 'Approve check-in' }).click();
  await expect(page.getByText('Checked in. The runner has been told.')).toBeVisible();

  // Race page: count, then widen the radius → the 800 m attempt is approved after correction.
  await page.goto(`/admin/events/${ev!.id}`);
  await expect(page.getByTestId('checkin-count')).toHaveText('2');
  // Owner decision (31 Oct): keyless "Open in Google Maps (satellite)" link beside the pin; new tab, no referrer.
  const sat = page.getByRole('link', { name: 'Open in Google Maps (satellite)' }).first();
  await expect(sat).toHaveAttribute('href', 'https://www.google.com/maps/@?api=1&map_action=map&center=10.670000%2C-61.510000&zoom=19&basemap=satellite');
  await expect(sat).toHaveAttribute('target', '_blank');
  await expect(sat).toHaveAttribute('rel', /noreferrer/);
  await page.getByLabel('Check-in radius in metres (empty = the standard setting)').fill('1000');
  await page.getByRole('button', { name: 'Save check-in area' }).click();
  await expect(page.getByText(/1 earlier failed check-in now passes and was approved after correction/)).toBeVisible();
  await ctx.close();

  const { data: mine } = await later.client.from('check_ins').select('status').eq('event_id', ev!.id).single();
  expect(mine!.status).toBe('approved_after_correction');
  const { data: farNote } = await far.client.from('notifications').select('title').eq('kind', 'checkin_update');
  expect(farNote![0]!.title).toBe(`You're checked in: ${name}`);
});

test('live race pin move (owner test P0.3): the new pin waits; check-in keeps the old pin until an admin confirms with both ticks', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const name = `E2E Pin Move 5K ${Date.now()}`;
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug: `e2e-pinmove-${Date.now()}`, name, starts_at: new Date(Date.now() + 20 * 60_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString(), pin_start_line_at: new Date().toISOString(), pin_checked_at: new Date().toISOString() })
    .select('id')
    .single();
  // The pin is moved about 2 km north on the live race (as the event form does).
  await db.from('events').update({ start_lat: 10.688 }).eq('id', ev!.id);
  const { data: held } = await db.from('events').select('start_lat, pending_start_lat, pin_start_line_at, pin_checked_at').eq('id', ev!.id).single();
  expect(held).toEqual({ start_lat: 10.67, pending_start_lat: 10.688, pin_start_line_at: null, pin_checked_at: null });

  const runner = await signedInUser('Pin Runner');
  expect((await runner.client.rpc('check_in', { p_event: ev!.id, p_lat: 10.6885, p_lng: -61.51, p_accuracy_m: 8 })).data.result).toBe('too_far');

  const { ctx, page } = await signInAdmin(browser);
  await page.goto(`/admin/events/${ev!.id}`);
  const panel = page.getByTestId('new-pin-panel');
  await expect(panel).toContainText(/The start pin was moved \d+ m/);
  await expect(panel).toContainText('check-in keeps using the old pin');
  await panel.getByLabel('The new pin is on the start line').check();
  await panel.getByRole('button', { name: 'Confirm the new pin' }).click();
  // Both ticks are required (the browser blocks the form until "Pin checked" is ticked too).
  await expect(page.getByText('New pin confirmed. Check-in now uses it.')).toHaveCount(0);
  await panel.getByLabel('Pin checked (I checked the new position on the map)').check();
  await panel.getByRole('button', { name: 'Confirm the new pin' }).click();
  await expect(page.getByText('New pin confirmed. Check-in now uses it.')).toBeVisible();
  await ctx.close();

  const { data: after } = await db.from('events').select('start_lat, pending_start_lat').eq('id', ev!.id).single();
  expect(after).toEqual({ start_lat: 10.688, pending_start_lat: null });
  // The runner's failed attempt near the new pin is re-tested and approved.
  const { data: mine } = await runner.client.from('check_ins').select('status').eq('event_id', ev!.id).single();
  expect(mine!.status).toBe('approved_after_correction');
});

// C3 (message 2026-12-13-02): the owner moved the pin of a live race on the website (on his phone) and saved; "the pin
// never moved" and "Confirm the new pin" did not appear. Staging showed the new pin WAS held as pending: the panel was
// in the side column, which on a phone sits below the whole form, so after saving it was off screen and the map still
// showed only the old pin. This drives the real form at phone width, as admin and as organiser, on a published and a
// postponed race, and expects the panel on screen at the top, the pending pin on the map and a notice.
for (const viewer of ['admin', 'organiser'] as const) {
  for (const status of ['published', 'postponed'] as const) {
    test(`C3: ${viewer} moves the pin of a ${status} race on a phone; "Confirm the new pin" shows at the top with the pending pin`, async ({ browser }) => {
      const db = admin();
      const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
      const stamp = Date.now();
      let orgId: string | null = null;
      let orgEmail = '';
      if (viewer === 'organiser') {
        orgEmail = uniqueEmail('c3org');
        const ownerId = await createUserWithProfile(orgEmail, 'Cy Organiser');
        const { data: org, error: oErr } = await db
          .from('organisations')
          .insert({ name: `E2E C3 Runners ${stamp}`, slug: `e2e-c3-runners-${stamp}`, contact_email: 'c3@example.org', contact_phone: '868-555-0101', about: 'Community 5Ks for the C3 test.', status: 'verified' })
          .select('id')
          .single();
        if (oErr) throw oErr;
        orgId = org.id as string;
        await db.from('organisation_members').insert({ organisation_id: orgId, user_id: ownerId, role: 'owner' });
        await db.from('user_roles').insert({ user_id: ownerId, role: 'organiser' });
      }
      const { data: ev, error } = await db
        .from('events')
        .insert({
          listing_source: viewer === 'organiser' ? 'organiser' : 'runlime', organisation_id: orgId,
          slug: `e2e-c3-${viewer}-${status}-${stamp}`, name: `E2E C3 ${viewer} ${status} 5K ${stamp}`, starts_at: new Date(stamp + 3 * 86_400_000).toISOString(),
          region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r',
          status, published_at: new Date().toISOString(), pin_start_line_at: new Date().toISOString(), pin_checked_at: new Date().toISOString(),
          ...(status === 'postponed' ? { status_reason: 'Weather', original_starts_at: new Date(stamp + 86_400_000).toISOString() } : {}),
        })
        .select('id')
        .single();
      expect(error).toBeNull();
      await db.from('event_distances').insert({ event_id: ev!.id, distance_km: 5, label: '5K' });

      const phone = { viewport: { width: 393, height: 851 }, isMobile: true, hasTouch: true };
      let ctx;
      let page;
      if (viewer === 'admin') ({ ctx, page } = await signInAdmin(browser, phone));
      else {
        ctx = await browser.newContext(phone);
        page = await ctx.newPage();
        await signInWithEmail(page, orgEmail, '1985-02-02', '/organiser');
        await expect(page.getByRole('link', { name: 'New event' })).toBeVisible();
      }
      const path = viewer === 'admin' ? `/admin/events/${ev!.id}` : `/organiser/events/${ev!.id}`;
      await page.goto(path);
      await expect(page.getByTestId('new-pin-panel')).toHaveCount(0);
      await page.getByLabel('Start latitude').fill('10.688');
      await page.getByRole('button', { name: 'Save changes' }).click();
      await expect(page.getByText('Saved.', { exact: true })).toBeVisible();

      const { data: held } = await db.from('events').select('start_lat, pending_start_lat, status').eq('id', ev!.id).single();
      expect(held).toEqual({ start_lat: 10.67, pending_start_lat: 10.688, status });
      // On screen straight after saving, without scrolling.
      const panel = page.getByTestId('new-pin-panel');
      await expect(panel).toBeInViewport();
      await expect(panel).toContainText(/The start pin was moved \d+ m/);
      await expect(page.getByTestId('pending-pin-notice')).toContainText('New pin waiting for confirmation');
      // The map shows both pins: the old one and the waiting one, labelled.
      await expect(page.getByRole('img', { name: 'New pin (waiting for confirmation)' })).toHaveCount(1);
      await expect(page.getByText(/New pin waiting: 10\.68800, -61\.51000/)).toBeVisible();
      if (viewer === 'admin') await expect(panel.getByRole('button', { name: 'Confirm the new pin' })).toBeVisible();
      else await expect(panel).toContainText('A RunLime admin confirms the new pin');
      await page.reload();
      await expect(page.getByTestId('new-pin-panel')).toBeInViewport();
      await ctx.close();
    });
  }
}

// C-102 (CI, 21 Dec 2026): while the map's stylesheet was still loading, React held back every edit to the form: the box
// went back to the old pin, and Save sent the old one with "Saved." on screen. The map is slow here, as on a slow phone.
test('a pin typed while the map is still loading is kept and saved', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug: `e2e-slowmap-${Date.now()}`, name: `E2E Slow Map 5K ${Date.now()}`, starts_at: new Date(Date.now() + 3 * 86_400_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();
  await db.from('event_distances').insert({ event_id: ev!.id, distance_km: 5, label: '5K' });
  const { ctx, page } = await signInAdmin(browser);
  await page.route('**/_next/static/**', async (r) => {
    const res = await r.fetch();
    if ((await res.text()).includes('maplibregl-')) await new Promise((done) => setTimeout(done, 3000));
    await r.fulfill({ response: res });
  });
  await page.goto(`/admin/events/${ev!.id}`, { waitUntil: 'commit' });
  const lat = page.getByLabel('Start latitude');
  await lat.fill('10.688');
  await expect(lat).toHaveValue('10.688', { timeout: 1000 });
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible();
  const { data: held } = await db.from('events').select('start_lat, pending_start_lat').eq('id', ev!.id).single();
  expect(held).toEqual({ start_lat: 10.67, pending_start_lat: 10.688 });
  await ctx.close();
});
