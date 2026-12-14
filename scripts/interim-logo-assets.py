# Makes the app icon, adaptive icon, splash and in-app logo from the owner-approved interim logo (message 2026-12-14-02).
# Source: design/in-app-graphics @ 09a5061, docs/design/interim-logo-2026-12-14/runlime-interim-logo-1254.png
# (SHA-256 bcc0d6d24b6c638b7696f051d0957d36a0d74569a0402649d8f7726ef9dcef11).
# Usage: git show 09a5061:docs/design/interim-logo-2026-12-14/runlime-interim-logo-1254.png > /tmp/logo.png
#        python3 scripts/interim-logo-assets.py /tmp/logo.png apps/mobile/assets
# No notification icon: a silhouette of this art came out as a shapeless blob, so the current one stays.
import sys
from PIL import Image, ImageChops, ImageFilter
src, out = sys.argv[1], sys.argv[2]
BG = (0x0B, 0x12, 0x10)
im = Image.open(src).convert('RGB')
# Alpha from distance to the art's own near-black background, so the art sits on a solid colour with no seam.
ref = Image.new('RGB', im.size, (1, 16, 14))
diff = ImageChops.difference(im, ref).convert('L')
alpha = diff.point(lambda v: max(0, min(255, (v - 6) * 255 // 34)))
alpha = alpha.filter(ImageFilter.GaussianBlur(0.6))
rgba = im.copy(); rgba.putalpha(alpha)

def on_bg(img, size):
    c = Image.new('RGBA', size, BG + (255,)); return c

# Shoe-only crop (no wordmark).
shoe = rgba.crop((195, 140, 1125, 732))
def place(canvas_px, shoe_w, opaque):
    c = Image.new('RGBA', (canvas_px, canvas_px), (BG + (255,)) if opaque else (0, 0, 0, 0))
    s = shoe.resize((shoe_w, round(shoe.height * shoe_w / shoe.width)), Image.LANCZOS)
    c.alpha_composite(s, ((canvas_px - s.width) // 2, (canvas_px - s.height) // 2 + canvas_px // 40))
    return c
# Adaptive foreground: shoe inside the 66/108 safe zone (diameter 626 px of 1024).
place(1024, 610, False).save(f'{out}/adaptive-icon.png', optimize=True)
place(1024, 840, True).convert('RGB').save(f'{out}/icon.png', optimize=True)
# Full logo (shoe + wordmark) on transparency: splash and in-app.
full = rgba.crop((90, 90, 1164, 1164))
# Android 12+ clips the splash image to a circle (about two thirds of it shows), so the logo sits small in the middle.
sp = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
f6 = full.resize((610, 610), Image.LANCZOS); sp.alpha_composite(f6, ((1024 - 610) // 2, (1024 - 610) // 2))
sp.save(f'{out}/splash-icon.png', optimize=True)
full.resize((480, 480), Image.LANCZOS).save(f'{out}/logo-full.png', optimize=True)
