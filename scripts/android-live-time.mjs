// Owner test B5.3 emulator check: reads the live run's Time ("0:42" or "1:02:03") from the screen, or taps the live
// screen's Auto-pause switch.  node scripts/android-live-time.mjs read | tap-switch
import { execFileSync } from 'node:child_process';

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// uiautomator waits for the screen to be idle and gives up after about 10 s while the live timer ticks every second
// (owner 2026-12-12-03 R3 made it tick whatever the GPS does). It then leaves an OLD file behind, which read as a
// frozen "0:00". So: delete the old file first, and fall back to Maestro's hierarchy, which doesn't wait for idle.
const maestroHierarchy = () =>
  execFileSync('maestro', ['hierarchy'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
    .replace(/"text"\s*:\s*"([^"]*)"/g, ' text="$1"')
    .replace(/"bounds"\s*:\s*"([^"]*)"/g, ' bounds="$1"');
const dump = (preferMaestro = false) => {
  if (preferMaestro) return maestroHierarchy();
  try {
    adb('shell', 'rm', '-f', '/sdcard/live.xml');
    const out = adb('shell', 'uiautomator', 'dump', '/sdcard/live.xml');
    if (/dumped to/i.test(out)) return adb('shell', 'cat', '/sdcard/live.xml');
  } catch {
    /* fall through */
  }
  return maestroHierarchy();
};
const mode = process.argv[2] ?? 'read';
const xml = dump(mode === 'read');
if (mode === 'tap-switch') {
  // The Auto-pause switch by its label (the race-link switch can come first since the 6.28 layout), else the first switch.
  const m =
    xml.match(/class="android\.widget\.Switch"[^>]*?content-desc="Auto-pause"[^>]*checked="(true|false)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) ??
    xml.match(/class="android\.widget\.Switch"[^>]*checked="(true|false)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
  if (!m) {
    console.log('none');
    process.exit(1);
  }
  const [, checked, x1, y1, x2, y2] = m;
  adb('shell', 'input', 'tap', String((Number(x1) + Number(x2)) >> 1), String((Number(y1) + Number(y2)) >> 1));
  console.log(`was ${checked === 'true' ? 'on' : 'off'}`);
} else {
  const t = [...xml.matchAll(/text="(\d+:\d{2}(?::\d{2})?)"/g)].map((x) => x[1])[0];
  if (!t) {
    console.log('none');
    process.exit(1);
  }
  const s = t.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  console.log(`${s} ${t}`);
}
