// Owner test B5.3 emulator check: reads the live run's Time ("0:42" or "1:02:03") from the screen, taps the live
// screen's Auto-pause switch, or prints its state.  node scripts/android-live-time.mjs read | tap-switch | state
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
// The Auto-pause switch: from uiautomator XML, or (20 Dec: uiautomator often gives up while the timer ticks) from
// Maestro's JSON hierarchy, which names the content description "accessibilityText". Returns { checked, x, y } or null.
const findSwitch = (src) => {
  if (src.trimStart().startsWith('<')) {
    const m =
      src.match(/class="android\.widget\.Switch"[^>]*?content-desc="Auto-pause"[^>]*checked="(true|false)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/) ??
      src.match(/class="android\.widget\.Switch"[^>]*checked="(true|false)"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/);
    return m ? { checked: m[1] === 'true', x: (Number(m[2]) + Number(m[4])) >> 1, y: (Number(m[3]) + Number(m[5])) >> 1 } : null;
  }
  const nodes = [];
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (n.attributes) nodes.push(n.attributes);
    for (const c of n.children ?? []) walk(c);
  };
  try {
    walk(JSON.parse(src.slice(src.indexOf('{'))));
  } catch {
    return null;
  }
  const a =
    nodes.find((x) => x.accessibilityText === 'Auto-pause' && x.checked !== undefined) ??
    nodes.find((x) => String(x.class ?? '').includes('Switch') && x.checked !== undefined);
  const b = a && String(a.bounds ?? '').match(/\[(\d+),(\d+)\]\[(\d+),(\d+)\]/);
  return b ? { checked: String(a.checked) === 'true', x: (Number(b[1]) + Number(b[3])) >> 1, y: (Number(b[2]) + Number(b[4])) >> 1 } : null;
};
const rawMaestro = () => execFileSync('maestro', ['hierarchy'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
if (mode === 'tap-switch' || mode === 'state') {
  let sw = xml.trimStart().startsWith('<') ? findSwitch(xml) : null;
  if (!sw) sw = findSwitch(rawMaestro());
  if (!sw) {
    console.log('none');
    process.exit(1);
  }
  if (mode === 'state') console.log(sw.checked ? 'on' : 'off');
  else {
    adb('shell', 'input', 'tap', String(sw.x), String(sw.y));
    console.log(`was ${sw.checked ? 'on' : 'off'}`);
  }
} else {
  const t = [...xml.matchAll(/text="(\d+:\d{2}(?::\d{2})?)"/g)].map((x) => x[1])[0];
  if (!t) {
    console.log('none');
    process.exit(1);
  }
  const s = t.split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
  console.log(`${s} ${t}`);
}
