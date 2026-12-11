// Owner test B5.3 emulator check: reads the live run's Time ("0:42" or "1:02:03") from the screen, or taps the live
// screen's Auto-pause switch.  node scripts/android-live-time.mjs read | tap-switch
import { execFileSync } from 'node:child_process';

const adb = (...args) => execFileSync('adb', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const dump = () => {
  adb('shell', 'uiautomator', 'dump', '/sdcard/live.xml');
  return adb('shell', 'cat', '/sdcard/live.xml');
};
const mode = process.argv[2] ?? 'read';
const xml = dump();
if (mode === 'tap-switch') {
  const m = xml.match(/class="android\.widget\.Switch"[^>]*checked="(true|false)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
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
