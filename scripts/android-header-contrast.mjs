// Emulator check (h), message 2026-12-12-03 §5 / external review T6 (IR-15): in dark mode the screen header's title
// must be readable. Finds the title on screen (Maestro hierarchy: no idle wait), crops the screenshot to it and
// measures the WCAG contrast between the title's ink and the header background.
//   node scripts/android-header-contrast.mjs <screenshot.png> <title text>
// Prints one line: "<ratio> <background luminance> <bounds>"; exits 1 if the title isn't found.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';

const [file, title] = process.argv.slice(2);

/** Minimal PNG reader for Android screencaps: 8-bit RGB/RGBA, not interlaced. */
function readPng(buf) {
  let p = 8;
  let width = 0;
  let height = 0;
  let colorType = 6;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p);
    const type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      colorType = data[9];
    } else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    const src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? out[y * stride + x - bpp] : 0;
      const b = y > 0 ? out[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y > 0 ? out[(y - 1) * stride + x - bpp] : 0;
      let v = src[x];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) {
        const pa = Math.abs(b - c);
        const pb = Math.abs(a - c);
        const pc = Math.abs(a + b - 2 * c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      out[y * stride + x] = v & 255;
    }
  }
  return { width, height, bpp, px: out };
}

const lin = (c) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);

const hierarchy = execFileSync('maestro', ['hierarchy'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// The first element whose text is exactly the title (the header title sits above the screen body).
const re = new RegExp(`"text"\\s*:\\s*"${title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"[^}]*?"bounds"\\s*:\\s*"\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`);
const m = hierarchy.match(re) ?? hierarchy.match(new RegExp(`"bounds"\\s*:\\s*"\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"[^}]*?"text"\\s*:\\s*"${title}"`));
if (!m) {
  console.log(`none - title "${title}" not found`);
  process.exit(1);
}
const [x0, y0, x1, y1] = m.slice(1, 5).map(Number);
const img = readPng(readFileSync(file));
const ls = [];
for (let y = y0; y < Math.min(y1, img.height); y++) {
  for (let x = x0; x < Math.min(x1, img.width); x++) {
    const i = (y * img.width + x) * img.bpp;
    ls.push(lum(img.px[i], img.px[i + 1], img.px[i + 2]));
  }
}
ls.sort((a, b) => a - b);
const median = ls[Math.floor(ls.length / 2)]; // most of a text box is background
const lo = ls[Math.floor(ls.length * 0.02)];
const hi = ls[Math.floor(ls.length * 0.98)];
const ink = Math.abs(hi - median) > Math.abs(median - lo) ? hi : lo; // the text is the far end from the background
const ratio = (Math.max(ink, median) + 0.05) / (Math.min(ink, median) + 0.05);
console.log(`${ratio.toFixed(2)} ${median.toFixed(3)} [${x0},${y0}][${x1},${y1}]`);
