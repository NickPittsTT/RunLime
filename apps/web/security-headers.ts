/** Security headers for every response (next.config) and for the proxy's sign-in redirects (6.25). */
export const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  // geolocation=(self): this site's own pages may ask for location ("Use my current location" on the race form); before
  // 20 Dec it was geolocation=(), which made browsers refuse at once whatever the user allowed (owner test H1, 2026-12-20-01).
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  // Slice 6.25 (external review S3): no framing, no plugins, no <base> hijack, forms post only to this site, and a
  // separate browsing context group. Scripts, styles, images and connections are not restricted here (Next.js inline
  // scripts, MapLibre workers and map tiles); a stricter policy is a follow-up with a nonce.
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
];
