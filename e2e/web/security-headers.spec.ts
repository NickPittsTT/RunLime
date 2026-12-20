import { expect, test } from '@playwright/test';
import { signInAdmin } from './helpers';

// Slice 6.25: the website sends its security headers on every page (external review S3).
test('security headers on public and admin pages', async ({ request }) => {
  for (const path of ['/', '/races', '/admin']) {
    const res = await request.get(path, { maxRedirects: 0 });
    const h = res.headers();
    expect(h['x-content-type-options'], path).toBe('nosniff');
    expect(h['x-frame-options'], path).toBe('DENY');
    expect(h['strict-transport-security'], path).toContain('max-age=');
    expect(h['referrer-policy'], path).toBe('strict-origin-when-cross-origin');
    expect(h['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(h['content-security-policy'], path).toContain("object-src 'none'");
    expect(h['cross-origin-opener-policy'], path).toBe('same-origin');
    expect(h['x-powered-by'], path).toBeUndefined();
    // Owner test H1 (2026-12-20-01): camera and microphone stay off; this site's own pages may ask for location.
    expect(h['permissions-policy'], path).toBe('camera=(), microphone=(), geolocation=(self)');
  }
});

// Owner test H1 (message 2026-12-20-01 §3): "Use my current location" on the race form failed although location was
// allowed, because the site's Permissions-Policy said geolocation=(). With location allowed it fills the start pin.
test('race form: "Use my current location" fills the start pin when location is allowed', async ({ browser }) => {
  const { ctx: desk } = await signInAdmin(browser);
  const state = await desk.storageState();
  await desk.close();
  const ctx = await browser.newContext({ storageState: state, permissions: ['geolocation'], geolocation: { latitude: 10.6505, longitude: -61.5 } });
  const page = await ctx.newPage();
  await page.goto('/admin/events/new?type=runlime');
  await page.getByRole('button', { name: 'Use my current location' }).last().click();
  await expect(page.getByText('Start pin: 10.65050, -61.50000')).toBeVisible({ timeout: 15_000 });
  await ctx.close();
});
