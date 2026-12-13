import { expect, test } from '@playwright/test';
import { admin, signInAdmin } from './helpers';

// Slice 6.23: an admin prepares a finisher-card sponsor (permission ticked); it stays off for runners while the switch is off.
test('sponsored finisher cards (6.23): admin sets a sponsor with permission; the switch is off by default', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug: `e2e-sponsor-${Date.now()}`, name: `E2E Sponsor 5K ${Date.now()}`, starts_at: new Date(Date.now() + 5 * 86_400_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();
  const { ctx, page } = await signInAdmin(browser);
  await page.goto(`/admin/events/${ev!.id}`);
  const panel = page.getByTestId('sponsor-card-panel');
  await expect(panel).toContainText('Sponsored finisher cards are OFF for everyone');
  await panel.getByLabel('Sponsor name').fill('Lime Juice Co');
  await panel.getByLabel('Line on the card (optional)').fill('Proud supporter');
  await panel.getByLabel(/The sponsor and the organiser agreed/).check();
  await panel.getByRole('button', { name: 'Save sponsor' }).click();
  await expect(page.getByText('Finisher-card sponsor saved.')).toBeVisible();
  await expect(page.getByTestId('sponsor-card-panel')).toContainText('Now: Lime Juice Co · Proud supporter');
  await ctx.close();
});
