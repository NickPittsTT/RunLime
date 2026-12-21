import { expect, test } from '@playwright/test';
import { admin, createUserWithProfile, signInAdmin, signInWithEmail, uniqueEmail } from './helpers';

// Slice 6.21: an admin uploads the organiser's official results (CSV) with permission ticked; the public race page shows them.
test('official results (6.21): CSV upload needs permission, previews, and appears on the public race page', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const slug = `e2e-results-${Date.now()}`;
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug, name: `E2E Results 5K ${Date.now()}`, starts_at: new Date(Date.now() - 2 * 86_400_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto(`/admin/events/${ev!.id}`);
  const panel = page.getByTestId('results-panel');
  await expect(panel.getByRole('button', { name: 'Upload results' })).toBeDisabled();
  // Owner message 2026-12-20-01 §4: organisers can download a sample to see the format.
  const sample = panel.getByRole('link', { name: 'Download a sample CSV' });
  await expect(sample).toHaveAttribute('href', '/samples/official-results-sample.csv');
  const csv = await page.request.get('/samples/official-results-sample.csv');
  expect(csv.ok()).toBe(true);
  expect((await csv.text()).split('\n')[0]).toBe('Place,Bib,Name,Category,Time');
  // Owner 2026-12-21-02 / 21-08 (C-28): a clear button (48 px tall) and the chosen file's name.
  const choose = panel.getByTestId('choose-csv');
  await expect(choose).toHaveText('Choose CSV file');
  expect((await choose.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(panel.getByTestId('chosen-csv')).toHaveText('No file chosen yet');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), choose.click()]);
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({
    name: 'results.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Pos,Bib,Runner,Age Group,Chip Time\n1,101,"Lewis, Kai",M30,18:00\n2,102,Ana Ramdeen,F30,25:00\n'),
  });
  await expect(panel.getByTestId('chosen-csv')).toHaveText('Chosen: results.csv');
  await expect(panel.getByTestId('results-preview')).toContainText('2 results read');
  await panel.getByLabel(/I have the organiser's permission/).check();
  await panel.getByRole('button', { name: 'Upload results' }).click();
  await expect(page.getByText('Official results uploaded.')).toBeVisible();
  await expect(page.getByTestId('results-panel')).toContainText('2 results uploaded');
  await ctx.close();

  const anon = await browser.newContext();
  const pub = await anon.newPage();
  await pub.goto(`/e/${slug}`);
  const table = pub.getByTestId('official-results');
  await expect(table).toContainText('Lewis, Kai');
  await expect(table).toContainText('18:00');
  await expect(table).toContainText('RunLime does not time races');
  await anon.close();
});

// Owner message 2026-12-13-06 §1.4: the race's verified organiser publishes its own results ("I have the right to
// publish"); the race page says "Official results from [organiser]" with a Report a result link; the organiser removes
// one line on request.
test('official results (6.21, 13-06): a verified organiser publishes its own race results and removes one line', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const stamp = Date.now();
  const orgEmail = uniqueEmail('resorg');
  const ownerId = await createUserWithProfile(orgEmail, 'Ria Organiser');
  const { data: org, error: oErr } = await db
    .from('organisations')
    .insert({ name: `E2E Striders ${stamp}`, slug: `e2e-striders-${stamp}`, contact_email: 'striders@example.org', contact_phone: '868-555-0102', about: 'Road races for the results test.', status: 'verified' })
    .select('id')
    .single();
  if (oErr) throw oErr;
  await db.from('organisation_members').insert({ organisation_id: org.id, user_id: ownerId, role: 'owner' });
  await db.from('user_roles').insert({ user_id: ownerId, role: 'organiser' });
  const slug = `e2e-org-results-${stamp}`;
  const { data: ev, error } = await db
    .from('events')
    .insert({ listing_source: 'organiser', organisation_id: org.id, slug, name: `E2E Org Results 10K ${stamp}`, starts_at: new Date(stamp - 2 * 86_400_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();
  expect(error).toBeNull();

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await signInWithEmail(page, orgEmail, '1985-02-02', '/organiser');
  // Wait until sign-in has landed on the portal (the session cookie is set) before opening the race.
  await expect(page.getByRole('link', { name: 'New event' })).toBeVisible();
  await page.goto(`/organiser/events/${ev!.id}`);
  const panel = page.getByTestId('results-panel');
  // Owner 2026-12-21-02 / 21-08 (C-28): a clear button (48 px tall) and the chosen file's name.
  const choose = panel.getByTestId('choose-csv');
  await expect(choose).toHaveText('Choose CSV file');
  expect((await choose.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(panel.getByTestId('chosen-csv')).toHaveText('No file chosen yet');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), choose.click()]);
  expect(chooser.isMultiple()).toBe(false);
  await chooser.setFiles({
    name: 'results.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Pos,Bib,Runner,Chip Time\n1,7,Kai Lewis,40:00\n2,8,Ana Ramdeen,45:00\n'),
  });
  await expect(panel.getByTestId('results-preview')).toContainText('2 results read');
  await panel.getByLabel(/I have the right to publish these results/).check();
  await panel.getByRole('button', { name: 'Upload results' }).click();
  await expect(page.getByText('Official results published on the race page.')).toBeVisible();

  await page.getByTestId('results-panel').getByLabel('Remove one line on request').fill('ramdeen');
  await page.getByRole('button', { name: 'Remove Ana Ramdeen' }).click();
  await expect(page.getByText('The result line was removed.')).toBeVisible();
  await ctx.close();

  const anon = await browser.newContext();
  const pub = await anon.newPage();
  await pub.goto(`/e/${slug}`);
  const table = pub.getByTestId('official-results');
  await expect(table.getByRole('heading', { name: `Official results from E2E Striders ${stamp}` })).toBeVisible();
  await expect(table).toContainText('Kai Lewis');
  await expect(table).not.toContainText('Ana Ramdeen');
  await expect(table.getByRole('link', { name: 'Report a result' })).toHaveAttribute('href', '/support');
  await anon.close();
});
