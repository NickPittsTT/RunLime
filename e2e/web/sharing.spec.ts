import { expect, test } from '@playwright/test';
import { admin } from './helpers';

// Slice 6.5: race pages carry Open Graph / Twitter-card tags with public race facts only; the footer shows
// "Follow RunLime" links only when set (https only).
test('sharing (6.5): race page social tags; footer follow links hidden until set', async ({ page }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id, name').eq('kind', 'area').limit(1).single();
  const slug = `e2e-share-${Date.now()}`;
  await db
    .from('events')
    .insert({ listing_source: 'runlime', slug, name: 'E2E Share 5K', starts_at: new Date(Date.now() + 20 * 86_400_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .throwOnError();

  await page.goto(`/e/${slug}`);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /E2E Share 5K/);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', new RegExp(`/e/${slug}$`));
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary');
  const og = await page.locator('meta[property^="og:"]').evaluateAll((els) => els.map((e) => e.getAttribute('content') ?? '').join(' '));
  expect(og).not.toMatch(/-61\.51|10\.67/); // never the start pin's coordinates
  await expect(page.getByRole('navigation', { name: 'Follow RunLime' })).toHaveCount(0);

  try {
    await db.from('app_settings').update({ value: 'https://instagram.com/runlime' }).eq('key', 'social.link_instagram').throwOnError();
    await db.from('app_settings').update({ value: 'http://insecure.example' }).eq('key', 'social.link_x').throwOnError();
    await page.goto('/races');
    const follow = page.getByRole('navigation', { name: 'Follow RunLime' });
    await expect(follow.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://instagram.com/runlime');
    await expect(follow.getByRole('link', { name: 'X' })).toHaveCount(0);
  } finally {
    await db.from('app_settings').update({ value: '' }).in('key', ['social.link_instagram', 'social.link_x']);
  }
});
