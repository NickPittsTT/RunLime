// Android UI check (evidence only): prints the text on the emulator screen, one line per element, so a step can be
// read from the log without the screenshot. Test accounts only.
// uiautomator waits for an idle screen and gives up while the live timer ticks, leaving the OLD dump file behind
// (which once read as the previous screen). So the old file is deleted first, and Maestro's hierarchy (no idle wait)
// is the fallback.
import { execFileSync } from 'node:child_process';

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const fromXml = (xml) => [...xml.matchAll(/(?:text|content-desc)="([^"]+)"/g)].map((m) => m[1]);
const fromMaestro = () => {
  const json = execFileSync('maestro', ['hierarchy'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return [...json.matchAll(/"(?:text|accessibilityText|content-desc)"\s*:\s*"([^"]+)"/g)].map((m) => m[1]);
};
let texts = null;
let source = 'uiautomator';
try {
  adb('shell', 'rm', '-f', '/sdcard/screen.xml');
  const out = adb('shell', 'uiautomator', 'dump', '/sdcard/screen.xml');
  if (/dumped to/i.test(out)) texts = fromXml(adb('shell', 'cat', '/sdcard/screen.xml'));
} catch {
  /* fall through */
}
if (!texts) {
  source = 'maestro hierarchy';
  try {
    texts = fromMaestro();
  } catch (e) {
    console.log(`--- screen text unavailable: ${String(e.message).split('\n')[0]}`);
    process.exit(0);
  }
}
texts = texts.map((t) => t.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\\n/g, ' ')).filter((t, i, a) => t && a.indexOf(t) === i);
console.log(`--- screen text (${texts.length} items, ${source})`);
for (const t of texts.slice(0, 60)) console.log(`  ${t.slice(0, 160)}`);
