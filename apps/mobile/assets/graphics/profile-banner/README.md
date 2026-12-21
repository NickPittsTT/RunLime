# Profile banner logo (owner message 2026-12-21-13 §1)

Borderless logo for the full-width dark Profile banner. Made **only** from the approved art. Nothing was redrawn,
recoloured or reshaped. For the Main Reviewer to check.

## Source

| File | SHA-256 |
|---|---|
| `../profile-header/profile-header@3x.png` (design commit 9b4b2f8, `docs/design/profile-header-2026-12-19/profile-header@3x.png`, byte-identical) | `df64a67165380febf75fcbce13c4f9dd315685f667a7bb6920ecad68777f1f33` |
| `../profile-header/profile-header@2x.png` (not used, for reference) | `6ad36423d134d6710e9d05f334c238cb686489de3173297c3b380f02b6706eb4` |
| `../profile-header/profile-header.png` (not used, for reference) | `f91734dd3218e792dbd627054123e011c254dbf3aa270a9ff2cbb7fbe6581fa6` |

The design README in 9b4b2f8 says that lockup was made from the approved interim logo (SHA-256 `bcc0d6d2…ef11`).

## What was changed (script: `scripts/make-profile-banner-logo.py`)

1. **Outline cropped.** The thin green outline is 3 px at @3x on every side. The script crops those 3 px off, so 960×300 becomes 954×294.
2. **Rounded corners filled.** The corner pixels outside the outline's inner arc were transparent or outline-coloured. They are now the banner colour `#0B1210`, so the corners are square and invisible on the band.
3. **Faint rectangle softened.** The shoe sits in its own crop rectangle, whose background is a little darker and greener than `#0B1210`. That made a faint box show behind the shoe.
   - What changed: dark background pixels (luminance under 44 of 255) within 80 px of that rectangle's edges were blended towards `#0B1210`, with a smooth fade, so the box no longer shows.
   - What did not: the shoe, its glow and shadow, and the wordmark are brighter than that, so they are untouched.
4. **Smaller sizes.** @2x (636×196) and @1x (318×98) are the @3x result scaled down evenly (Lanczos). The proportions are the same: 954/294.

There was no other change: no redraw, no recolour, no stretch.

## Output

| File | Size | SHA-256 |
|---|---|---|
| `profile-banner-logo.png` | 318×98 | `e148502291047c43cdff6e1d53d80df14edcf1ef0d411ff8cd9a7f712683033a` |
| `profile-banner-logo@2x.png` | 636×196 | `9b762186290b406b9f36dfbb20027305580d33d70f19e3ba5ecc539d2b8ebd66` |
| `profile-banner-logo@3x.png` | 954×294 | `9d49d91baa73ebb78f0b0190b970fce8fd25d72d4f72408fd285e30a442761cc` |

Before and after: `docs/reports/img/phase7/profile-banner-2026-12-21/logo-before-after.png`.

To reproduce (the output is byte-identical with the same Pillow version):

```
python3 scripts/make-profile-banner-logo.py apps/mobile/assets/graphics/profile-header/profile-header@3x.png apps/mobile/assets/graphics/profile-banner
```

## How the app uses it

`src/components/ProfileHeader.tsx`:
- **Band:** a full-width `#0B1210` band, about 150 dp tall, edge to edge, directly under the dark Profile title bar.
- **Logo:** centred, `contain`, at most 440 dp wide, so on wider screens only the band widens.
- **Tagline:** "Run • Discover • Belong" is native text in `#94A3B8` (7.4:1 on `#0B1210`; AA needs 4.5:1).
- **Accessibility:** one element labelled "RunLime, Run, Discover, Belong".
- **Themes:** the same in light and dark mode.

The old `../profile-header/` files stay in the repository, unchanged, as the source.
