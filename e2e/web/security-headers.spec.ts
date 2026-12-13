import { expect, test } from '@playwright/test';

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
  }
});
