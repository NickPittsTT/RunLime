import { expect, test } from '@playwright/test';
import { admin, signInAdmin } from './helpers';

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
  await panel.getByLabel('CSV file').setInputFiles({
    name: 'results.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Pos,Bib,Runner,Age Group,Chip Time\n1,101,"Lewis, Kai",M30,18:00\n2,102,Ana Ramdeen,F30,25:00\n'),
  });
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
