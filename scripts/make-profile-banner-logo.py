"""Borderless profile-banner logo from the APPROVED profile-header art (owner message 2026-12-21-13 §1).

Source: design commit 9b4b2f8, docs/design/profile-header-2026-12-19/profile-header@3x.png (made from the approved
interim logo, SHA-256 bcc0d6d2…ef11). Copies in apps/mobile/assets/graphics/profile-header/ are byte-identical.

Only three things change, nothing is redrawn or recoloured and nothing is scaled unevenly:
  1. the 3 px green outline is cropped off on every side;
  2. the rounded corners that remain (transparent or outline pixels) are filled with the banner colour #0B1210;
  3. the faint darker rectangle behind the shoe (the shoe crop's vignette) is softened: only dark
     background pixels (luminance below 44) within 80 px of that crop's edges are blended towards #0B1210 with a
     smooth fade to no change inside.
     The shoe, its glow and shadow, and the wordmark are left as they are.
The @2x and @1x files are the @3x result scaled down evenly (Lanczos).

Run: python3 scripts/make-profile-banner-logo.py <approved @3x png> <output dir>
"""
import math
import sys

from PIL import Image

BG = (0x0B, 0x12, 0x10)
OUTLINE = 3          # px at 3x
RADIUS = 39          # outer corner radius at 3x (measured)
SHOE = (3, 8, 490, 276)  # shoe crop rectangle at 3x (measured: vignette edges)
BAND = 80            # feather width inside the shoe crop rectangle
DARK_LO, DARK_HI = 28, 44  # background luminance: fully softened below LO, untouched from HI


def lum(p):
    return 0.3 * p[0] + 0.59 * p[1] + 0.11 * p[2]


def main(src, out):
    im = Image.open(src).convert('RGBA')
    w, h = im.size
    assert (w, h) == (960, 300), (w, h)
    px = im.load()
    bg_l = lum(BG)
    # 3. soften the darker rectangle behind the shoe
    x0, y0, x1, y1 = SHOE
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if not (x0 <= x < x1 and y0 <= y < y1) or a < 255:
                continue
            edge = min(x - x0, x1 - 1 - x, y - y0, y1 - 1 - y)
            if edge >= BAND:
                continue
            t = 1 - edge / BAND
            weight = t * t * (3 - 2 * t)  # smoothstep: no visible step where the softening ends
            l = lum((r, g, b))
            if l >= DARK_HI:
                continue  # the shoe, its glow and shadow, and the wordmark stay as they are
            keep = 0.0 if l <= DARK_LO else (l - DARK_LO) / (DARK_HI - DARK_LO)
            k = weight * (1 - keep)
            px[x, y] = tuple(round(c + (t2 - c) * k) for c, t2 in zip((r, g, b), BG)) + (255,)
    # 1. crop the outline
    im = im.crop((OUTLINE, OUTLINE, w - OUTLINE, h - OUTLINE))
    px = im.load()
    w, h = im.size
    # 2. fill what is left of the rounded corners (outside the inner edge of the outline)
    inner = RADIUS - OUTLINE
    centre = RADIUS - OUTLINE
    for cy, ys in ((centre, range(0, inner)), (h - 1 - centre, range(h - inner, h))):
        for cx, xs in ((centre, range(0, inner)), (w - 1 - centre, range(w - inner, w))):
            for y in ys:
                for x in xs:
                    if math.hypot(x - cx, y - cy) > inner - 1.5:
                        px[x, y] = BG + (255,)
    flat = Image.new('RGB', im.size, BG)
    flat.paste(im, mask=im.split()[3])
    for scale, name in ((3, '@3x'), (2, '@2x'), (1, '')):
        size = (round(w * scale / 3), round(h * scale / 3))
        img = flat if scale == 3 else flat.resize(size, Image.LANCZOS)
        img.save(f'{out}/profile-banner-logo{name}.png', optimize=True)
        print(name or '@1x', img.size)


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
