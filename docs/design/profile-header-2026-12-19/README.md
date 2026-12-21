# Profile header refresh — owner feedback, 19 December 2026

Owner rejected the landscape profile banner. Recommendation: use the exact owner-approved interim STRIDE logo (14 December) as a compact, horizontal brand lockup. No mountain, sun, runner pictograms, curved motion ribbons or alternate shoe. This is a profile-only design change; approved badges, medals, app icon and all other graphics are untouched.

![Dark and light profile header review](profile-header-preview.png)

![Replacement header](profile-header@3x.png)

## Assets and integration
- `profile-header.svg`: editable **layout** using the existing interim raster source at `../interim-logo-2026-12-14/runlime-interim-logo-1254.png`; source SHA-256 bcc0d6d24b6c638b7696f051d0957d36a0d74569a0402649d8f7726ef9dcef11. The two crops preserve the actual shoe and wordmark; masks only isolate/fade background pixels. This is not a vector logo master or a new mark.
- PNGs: 320×100, 640×200, 960×300. Use the same dark brand plaque on both themes, keeping the containing screen's native theme, padding and rounded edges. Display via native Image with aspect ratio 3.2:1 and contain; use density assets @1x/@2x/@3x as appropriate. The image's accessible label is “RunLime”.
- Keep existing “Run • Discover • Belong” as separate centered native text beneath the banner, using theme contrast tokens. Do not duplicate it inside the asset. Profile avatar, data, settings and badges remain unchanged.
- Preview is an illustrative partial profile mockup, not a device screenshot. PNGs rendered with Inkscape and visually inspected; Android/iOS runtime verification not yet performed. Require both themes and multiple screen widths to be checked after integration.
- The source is the owner-approved AI raster interim logo; no new base colours introduced by the layout. The final vector and trademark clearance gates remain unchanged.

Review and owner approval required before runtime integration. No changes to main or app source code.
