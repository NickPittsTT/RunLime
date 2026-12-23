import { describe, expect, it } from 'vitest';
import { accuracyRing, acsmVo2, AUTO_PAUSE, FIRST_FIX_MS, avgSpeedKmh, caloriesLabel, decodePolyline, encodePolyline, estimateCalories, formatDuration, formatPace, GAP_MS, missingTimeText, PACE_FROM_M, shownPace, keepPoint, paceCalc, parseClock, parseRaceTime, personalBests, privacyTrim, routeTimes, SAMPLING, speedStatusLabel, splitRoute, summarise, toGpx, voiceMark, voiceText, withTimes, type SpeedStatus, type TrackPoint } from '../src/runs';

// A straight run north at a steady speed: one fix every 2 s.
function straightRun(metres: number, speedMps: number, opts: { startT?: number; acc?: number } = {}): TrackPoint[] {
  const pts: TrackPoint[] = [];
  const dLatPerM = 1 / 111_195; // ~1 m of latitude
  const step = speedMps * 2;
  for (let d = 0, t = opts.startT ?? 0; d <= metres; d += step, t += 2000) pts.push({ t, lat: 10.6 + d * dLatPerM, lng: -61.5, acc: opts.acc ?? 5 });
  return pts;
}

describe('bad-point rule', () => {
  it('drops fixes worse than 30 m accuracy, out-of-order times, and jumps faster than 12 m/s', () => {
    const a = { t: 0, lat: 10.6, lng: -61.5, acc: 5 };
    expect(keepPoint(null, a)).toBe(true);
    expect(keepPoint(a, { ...a, t: 2000, lat: 10.60003, acc: 31 })).toBe(false); // poor accuracy
    expect(keepPoint(a, { ...a, t: 0, lat: 10.60003 })).toBe(false); // time not after
    expect(keepPoint(a, { ...a, t: 2000, lat: 10.6005 })).toBe(false); // ~55 m in 2 s = 28 m/s
    expect(keepPoint(a, { ...a, t: 2000, lat: 10.60005 })).toBe(true); // ~5.6 m in 2 s = 2.8 m/s
  });
});

describe('run summary', () => {
  it('5 km at 5:00 /km: distance, moving time, pace, 5 splits of ~300 s', () => {
    const s = summarise(straightRun(5010, 1000 / 300), { startedAt: 0, now: 1_503_000 }); // last fix just past 5 km
    expect(Math.abs(s.distanceM - 5005)).toBeLessThan(15);
    expect(Math.abs(s.movingS - 1502)).toBeLessThan(10);
    expect(Math.abs(s.avgPaceSPerKm! - 300)).toBeLessThanOrEqual(2);
    expect(s.splits).toHaveLength(5);
    for (const sp of s.splits) expect(Math.abs(sp - 300)).toBeLessThanOrEqual(2);
  });
  it('a GPS jump in the middle is ignored', () => {
    const pts = straightRun(1000, 3);
    pts.splice(100, 0, { t: pts[99]!.t + 1000, lat: 10.7, lng: -61.5, acc: 5 }); // 11 km away
    const s = summarise(pts, { startedAt: 0, now: 400_000 });
    expect(s.distanceM).toBeLessThan(1020);
  });
  it('a manual pause adds no distance or moving time; total time stays the real time (T-5)', () => {
    const first = straightRun(500, 3);
    const lastT = first[first.length - 1]!.t;
    // stand still 60 s (paused), then 500 m more from the same spot
    const second = straightRun(500, 3, { startT: lastT + 60_000 }).map((p) => ({ ...p, lat: p.lat + 500 / 111_195 }));
    const s = summarise([...first, ...second], { startedAt: 0, now: second[second.length - 1]!.t, pauses: [[lastT + 1, lastT + 59_999]] });
    expect(Math.abs(s.distanceM - 1000)).toBeLessThan(15);
    expect(s.elapsedS).toBe(Math.round(second[second.length - 1]!.t / 1000));
    expect(s.missingS).toBe(0); // a pause is not a missing position
    expect(s.movingS).toBeLessThan(s.elapsedS - 55);
  });
  for (const pauseS of [20, 40]) {
    it(`B1: a ${pauseS} s manual pause wholly between two fixes is not a gap and its time is not counted`, () => {
      const first = straightRun(500, 3);
      const lastT = first[first.length - 1]!.t;
      const p0 = lastT + 5_000; // Pause 5 s after the last fix, Resume pauseS later, next fix 5 s after Resume
      const p1 = p0 + pauseS * 1000;
      const second = straightRun(500, 3, { startT: p1 + 5_000 }).map((p) => ({ ...p, lat: p.lat + 500 / 111_195 }));
      const all = [...first, ...second];
      const end = all[all.length - 1]!.t;
      for (const autoPause of [true, false]) {
        const s = summarise(all, { startedAt: 0, now: end, pauses: [[p0, p1]], autoPause });
        expect(s.gaps).toEqual([]);
        expect(Math.abs(s.distanceM - 1000)).toBeLessThan(15);
        expect(s.elapsedS).toBe(Math.round(end / 1000));
        if (!autoPause) expect(s.movingS).toBe(Math.round((end - pauseS * 1000) / 1000));
      }
      // the same stretch without the pause is a recording gap (pause time excluded, not the whole interval)
      const unpaused = summarise(all, { startedAt: 0, now: end, autoPause: false });
      expect(unpaused.gaps).toHaveLength(pauseS + 10 > GAP_MS / 1000 ? 1 : 0);
    });
  }
  it('auto-pause: standing at a junction for a minute adds no moving time; turning it off counts it', () => {
    const run = straightRun(400, 3);
    const end = run[run.length - 1]!;
    for (let i = 1; i <= 30; i++) run.push({ ...end, t: end.t + i * 2000, lat: end.lat + (i % 2) * 0.000002 }); // ~0.1 m/s jitter
    const after = straightRun(400, 3, { startT: end.t + 62_000 }).map((p) => ({ ...p, lat: p.lat + 400 / 111_195 }));
    const all = [...run, ...after];
    const on = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t });
    const off = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t, autoPause: false });
    expect(off.movingS - on.movingS).toBeGreaterThan(40);
  });
  it('auto-pause resume (external review T7): the fix that ends a pause adds only its own few seconds and metres', () => {
    const run = straightRun(400, 3);
    const end = run[run.length - 1]!;
    for (let i = 1; i <= 30; i++) run.push({ ...end, t: end.t + i * 2000, lat: end.lat + (i % 2) * 0.000002 });
    const after = straightRun(400, 3, { startT: end.t + 62_000 }).map((p) => ({ ...p, lat: p.lat + 400 / 111_195 }));
    const all = [...run, ...after];
    const on = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t });
    const movingBothLegs = (end.t - run[0]!.t + (after[after.length - 1]!.t - after[0]!.t)) / 1000;
    // Without the minute at the junction: at most the 10 s before auto-pause starts plus one resume step (a few s).
    expect(on.movingS).toBeGreaterThanOrEqual(Math.floor(movingBothLegs) - 2);
    expect(on.movingS).toBeLessThanOrEqual(Math.ceil(movingBothLegs) + AUTO_PAUSE.afterMs / 1000 + 4);
    // True path: 396 m + 4 m + 396 m = 796 m. The pause must not add distance (never more than the true path).
    expect(on.distanceM).toBeLessThanOrEqual(796);
    expect(on.distanceM).toBeGreaterThan(780);
  });
});

// Owner phone test 11 Dec 2026 (Redmi): B5.3 timer stuck at 6 s with auto-pause off; B5.6 swipe-away.
describe('short walks: pace from 0.05 km (Phase 6 carry-over)', () => {
  it('a 60 m walk at 1.25 m/s shows pace (about 13:20 /km); under 50 m it shows –:–', () => {
    expect(PACE_FROM_M).toBe(50);
    const walk = straightRun(60, 1.25);
    const s = summarise(walk, { startedAt: 0, now: walk[walk.length - 1]!.t });
    expect(s.distanceM).toBeGreaterThanOrEqual(50);
    expect(s.avgPaceSPerKm).not.toBeNull();
    expect(Math.abs(s.avgPaceSPerKm! - 800)).toBeLessThan(40);
    expect(formatPace(s.avgPaceSPerKm)).toMatch(/^1[23]:\d\d$/);
    const tiny = straightRun(40, 1.25);
    const t = summarise(tiny, { startedAt: 0, now: tiny[tiny.length - 1]!.t });
    expect(t.distanceM).toBeLessThan(50);
    expect(t.avgPaceSPerKm).toBeNull();
    expect(formatPace(t.avgPaceSPerKm)).toBe('–:–');
    expect(shownPace(60, 48, null)).toBe(800); // walk saved before the rule
    expect(shownPace(40, 32, null)).toBeNull();
    expect(shownPace(60, 48, 790)).toBe(790);
  });
});

describe('real-phone timing: auto-pause off, recording gaps (B5.3, B5.6)', () => {
  const still = (from: TrackPoint, seconds: number, jitterM = 0): TrackPoint[] =>
    Array.from({ length: seconds / 2 }, (_, i) => ({ ...from, t: from.t + (i + 1) * 2000, lat: from.lat + ((i % 2) * jitterM) / 111_195 }));

  it('the OS sends fixes while standing still (no distance filter), so the app can tell "still" from "not recording"', () => {
    expect(SAMPLING.distanceIntervalM).toBe(0);
    expect(SAMPLING.timeIntervalMs).toBeLessThanOrEqual(2000);
  });
  it('B5.3: auto-pause off, standing still for 60 s after 6 s of walking: time keeps counting, distance does not grow', () => {
    const walk = straightRun(8, 1.4); // ~6 s of walking
    const all = [...walk, ...still(walk[walk.length - 1]!, 60, 1)]; // 1 m GPS jitter while standing
    const s = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t, autoPause: false });
    expect(s.movingS).toBeGreaterThanOrEqual(64);
    expect(s.distanceM).toBeLessThan(15);
    expect(s.gaps).toHaveLength(0);
  });
  it('R3 (12 Dec, Redmi): live timer is wall-clock time from Start, whatever the GPS does', () => {
    const walk = straightRun(20, 1.4);
    const last = walk[walk.length - 1]!.t;
    const at = (ms: number) => summarise(walk, { startedAt: 0, now: last + ms, autoPause: false, live: true }).movingS;
    expect(at(0)).toBe(Math.round(last / 1000));
    expect(at(1000)).toBe(at(0) + 1);
    expect(at(60_000)).toBe(at(0) + 60); // late or batched fixes never freeze the live timer
    expect(summarise([], { startedAt: 0, now: 5000, autoPause: false, live: true }).movingS).toBe(5); // counts before the first fix
    // manual pause: no time while paused
    expect(summarise(walk, { startedAt: 0, now: last + 60_000, pauses: [[last, last + 60_000]], autoPause: false, live: true }).movingS).toBe(at(0));
  });
  it('R3 and BR-6 saved run: up to GAP_MS after the last fix is moving time; longer is missing, whole', () => {
    const walk = straightRun(20, 1.4);
    const last = walk[walk.length - 1]!.t;
    const s = summarise(walk, { startedAt: 0, now: last + 120_000, autoPause: false });
    expect(s.movingS).toBe(Math.round(last / 1000));
    expect(s.missingS).toBe(120);
    const short = summarise(walk, { startedAt: 0, now: last + 30_000, autoPause: false });
    expect([short.movingS, short.missingS]).toEqual([Math.round((last + 30_000) / 1000), 0]);
  });
  it('auto-pause on: standing still is still auto-paused (no moving time)', () => {
    const run = straightRun(400, 3);
    const all = [...run, ...still(run[run.length - 1]!, 60, 1)];
    const on = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t });
    expect(on.movingS).toBeLessThan(140 + 12);
  });
  it('emulator check (f): standing still shows as auto-paused (the screen said "Running" while the time had stopped)', () => {
    const run = straightRun(100, 3);
    const end = run[run.length - 1]!;
    const at = (seconds: number) => {
      const all = [...run, ...still(end, seconds, 1)];
      return summarise(all, { startedAt: 0, now: all[all.length - 1]!.t, live: true });
    };
    expect(at(6).autoPaused).toBe(false); // under AUTO_PAUSE.afterMs: not yet
    expect(at(40).autoPaused).toBe(true);
    // 20 Dec (message 2026-12-20-01): the timer runs until auto-pause starts (AUTO_PAUSE.afterMs after stopping), then
    // holds still; it never goes back to take those seconds off.
    expect(at(40).movingS).toBe(at(80).movingS); // no time while auto-paused
    expect(at(40).movingS - at(6).movingS).toBe(AUTO_PAUSE.afterMs / 1000 - 6);
    // moving again clears it
    const all = [...run, ...still(end, 40, 1)];
    const more = straightRun(20, 3).map((p) => ({ ...p, t: all[all.length - 1]!.t + p.t + 1000, lat: end.lat + (p.lat - run[0]!.lat) + 2e-5 }));
    expect(summarise([...all, ...more], { startedAt: 0, now: more[more.length - 1]!.t, live: true }).autoPaused).toBe(false);
    // auto-pause off never reports auto-paused
    const off = [...run, ...still(end, 40, 1)];
    expect(summarise(off, { startedAt: 0, now: off[off.length - 1]!.t, autoPause: false, live: true }).autoPaused).toBe(false);
  });
  it('gap rule: 2 min with no fixes (app killed): no straight line and no moving time, both modes; total time keeps it (T-5)', () => {
    const first = straightRun(300, 3);
    const lastT = first[first.length - 1]!.t;
    // recording resumes 120 s later, 400 m further on (a plausible running speed, so only the gap rule stops a line)
    const second = straightRun(300, 3, { startT: lastT + 120_000 }).map((p) => ({ ...p, lat: p.lat + 700 / 111_195 }));
    const all = [...first, ...second];
    for (const autoPause of [true, false]) {
      const s = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t, autoPause });
      expect(Math.abs(s.distanceM - 600)).toBeLessThan(15);
      expect(s.movingS).toBeLessThan(215);
      expect(s.gaps).toEqual([[lastT, lastT + 120_000]]);
      expect(s.elapsedS).toBe(Math.round(all[all.length - 1]!.t / 1000));
      expect(s.missingS).toBe(120);
    }
    expect(GAP_MS).toBe(30_000);
  });
  it("T-5 (owner's walk): 65 minutes with 24 without positions: total time is real, the missing time is said, pace is not better", () => {
    const at = (fromS: number, toS: number) => straightRun((toS - fromS) * 1.4, 1.4, { startT: fromS * 1000 }).map((p) => ({ ...p, lat: p.lat + (fromS * 1.4) / 111_195 }));
    const pts = [...at(0, 1200), ...at(1200 + 24 * 60, 3900)];
    const s = summarise(pts, { startedAt: 0, now: 3_900_000, autoPause: false });
    expect(s.elapsedS).toBe(3900);
    expect(Math.abs(s.missingS - 24 * 60)).toBeLessThan(10);
    expect(Math.abs(s.elapsedS - s.movingS - s.missingS)).toBeLessThan(2);
    expect(Math.abs(s.avgPaceSPerKm! - 1000 / 1.4)).toBeLessThan(10); // the pace walked, not a faster one
    expect(s.routeBreaks).toHaveLength(1);
    // The same walk without the gap is no slower.
    expect(s.avgPaceSPerKm!).toBeGreaterThanOrEqual(summarise(at(0, 3900), { startedAt: 0, now: 3_900_000, autoPause: false }).avgPaceSPerKm! - 5);
    // Positions still missing at Stop count too, less a pause inside that time.
    const end = pts[pts.length - 1]!.t;
    expect(summarise(pts, { startedAt: 0, now: end + 600_000, pauses: [[end + 60_000, end + 120_000]], autoPause: false }).missingS - s.missingS).toBe(540);
    expect(missingTimeText(1440)).toBe('No position for 24 min. Distance may be too short.');
    expect(missingTimeText(45)).toBe('No position for 45 seconds. Distance may be too short.');
    expect(missingTimeText(1440, true)).toMatch(/counts in Total time, but not in Moving time or pace/);
    expect(missingTimeText(0)).toBeNull();
    expect(missingTimeText(null)).toBeNull();
  });
  it('BR-6: missing time and moving time never share a second: at the end, at the start, around a pause, with no position at all', () => {
    const from = (startS: number, endS: number) => straightRun((endS - startS) * 1.4, 1.4, { startT: startS * 1000 });
    const min30 = 1_800_000;
    for (const autoPause of [true, false]) {
      // 30 minutes, the last 10 without a position.
      const pts = from(0, 1200);
      const lastS = Math.round(pts[pts.length - 1]!.t / 1000);
      const end = summarise(pts, { startedAt: 0, now: min30, autoPause });
      expect(end.missingS).toBe(1800 - lastS);
      expect(end.movingS + end.missingS).toBe(1800);
      // 30 minutes, the first position after 20.
      const start = summarise(from(1200, 1800), { startedAt: 0, now: min30, autoPause });
      expect(start.missingS).toBe(1200);
      expect(start.movingS + start.missingS).toBe(1800);
      expect(Math.abs(start.avgPaceSPerKm! - 1000 / 1.4)).toBeLessThan(12);
      // Stopped while paused, with 5 minutes missing before the pause.
      const paused = summarise(pts, { startedAt: 0, now: min30, pauses: [[1500_000, min30]], autoPause });
      expect(paused.missingS).toBe(1500 - lastS);
      expect(paused.movingS + paused.missingS).toBe(1500);
      // Nothing at all.
      expect(summarise([], { startedAt: 0, now: min30, autoPause })).toMatchObject({ missingS: 1800, movingS: 0, elapsedS: 1800 });
    }
    // The first kilometre does not get the minutes before the first position.
    expect(summarise(from(1200, 2400), { startedAt: 0, now: 2_400_000, autoPause: false }).splits[0]).toBeLessThan(740);
    // A slow GPS start (up to 3 minutes) stays as it was; a pause at the start is not missing time.
    expect(summarise(from(170, 600), { startedAt: 0, now: 600_000, autoPause: false }).missingS).toBe(0);
    expect(summarise(from(400, 600), { startedAt: 0, now: 600_000, pauses: [[10_000, 390_000]], autoPause: false }).missingS).toBe(0);
    expect(FIRST_FIX_MS).toBe(180_000);
  });
  it('a recovered run ends at its last fix: distance and time up to the last point', () => {
    const run = straightRun(600, 3);
    const lastT = run[run.length - 1]!.t;
    const s = summarise(run, { startedAt: 0, now: lastT, autoPause: false });
    expect(s.lastFixAt).toBe(lastT);
    expect(Math.abs(s.distanceM - 600)).toBeLessThan(10);
    expect(s.movingS).toBe(Math.round(lastT / 1000));
  });
  it('auto-pause off: splits use clock time (2 km at 5:00 /km with a 60 s stop in the first km)', () => {
    const a = straightRun(500, 1000 / 300);
    const stop = still(a[a.length - 1]!, 60);
    const b = straightRun(1600, 1000 / 300, { startT: stop[stop.length - 1]!.t + 2000 }).map((p) => ({ ...p, lat: p.lat + 500 / 111_195 }));
    const all = [...a, ...stop, ...b];
    const s = summarise(all, { startedAt: 0, now: all[all.length - 1]!.t, autoPause: false });
    expect(s.splits).toHaveLength(2);
    expect(Math.abs(s.splits[0]! - 362)).toBeLessThanOrEqual(4); // 300 s running + 60 s standing (+ one fix step)
    expect(Math.abs(s.splits[1]! - 300)).toBeLessThanOrEqual(4);
  });
});

describe('formatting, calories, storage, export, privacy', () => {
  it('formats pace and time', () => {
    expect(formatPace(305)).toBe('5:05');
    expect(formatPace(null)).toBe('–:–');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(65)).toBe('1:05');
  });
  it('calories: with a weight on the phone, or a labelled general estimate', () => {
    // ACSM running, 10 km/h = 166.7 m/min: VO2 = 0.2*166.7 + 3.5 = 36.83 ml/kg/min; 60 kg, 60 min: 36.83*60/1000*5*60 = 663
    expect(estimateCalories(10_000, 3600, 60)).toEqual({ kcal: 663, basis: 'weight' });
    // no weight: default 70 kg (setting), labelled general: 36.833*70/1000*5*60 = 773.5
    expect(estimateCalories(10_000, 3600, null)).toEqual({ kcal: 774, basis: 'general' });
    expect(estimateCalories(10_000, 3600, null, 80)).toEqual({ kcal: 884, basis: 'general' });
    // ACSM walking, owner's walk 12 Dec: 1.64 km in 28:13 moving = 58.1 m/min: VO2 = 0.1*58.1 + 3.5 = 9.31; 70 kg: 9.31*70/1000*5*28.22 = 92
    expect(estimateCalories(1640, 1693, 70)).toEqual({ kcal: 92, basis: 'weight' });
    // ACSM reference: walking 80 m/min → VO2 11.5; running 200 m/min → VO2 43.5 (worked examples in the guidelines)
    expect(acsmVo2(80)).toBeCloseTo(11.5, 5);
    expect(acsmVo2(200)).toBeCloseTo(43.5, 5);
    // walking/running switch at 8 km/h (133.3 m/min)
    expect(acsmVo2(133)).toBeCloseTo(16.8, 5);
    expect(acsmVo2(134)).toBeCloseTo(30.3, 5);
    expect(avgSpeedKmh(1640, 1693)).toBeCloseTo(3.49, 2);
    expect(avgSpeedKmh(0, 10)).toBeNull();
  });
  it('encodes and decodes the route', () => {
    const pts = [{ lat: 10.6718, lng: -61.5146 }, { lat: 10.6731, lng: -61.5139 }, { lat: 10.6702, lng: -61.5201 }];
    const back = decodePolyline(encodePolyline(pts));
    back.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(pts[i]!.lat, 5);
      expect(p.lng).toBeCloseTo(pts[i]!.lng, 5);
    });
  });
  it('writes GPX 1.1 with escaped names', () => {
    const gpx = toGpx({ name: 'Run & <test>', startedAt: '2026-11-01T10:00:00.000Z', points: [{ lat: 10.6, lng: -61.5, t: Date.UTC(2026, 10, 1, 10) }] });
    expect(gpx).toContain('<gpx version="1.1" creator="RunLime"');
    expect(gpx).toContain('<name>Run &amp; &lt;test&gt;</name>');
    expect(gpx).toContain('<trkpt lat="10.600000" lon="-61.500000"><time>2026-11-01T10:00:00.000Z</time></trkpt>');
  });
  it('privacy zone hides the first and last 200 m', () => {
    const pts = straightRun(1000, 5).map(({ lat, lng }) => ({ lat, lng }));
    const shown = privacyTrim(pts, 200);
    const start = shown[0]!;
    const end = shown[shown.length - 1]!;
    expect((start.lat - pts[0]!.lat) * 111_195).toBeGreaterThanOrEqual(199);
    expect((pts[pts.length - 1]!.lat - end.lat) * 111_195).toBeGreaterThanOrEqual(199);
    expect(privacyTrim(straightRun(300, 5), 200)).toEqual([]); // shorter than 400 m: nothing shown
  });
});

describe('calories label (owner test B5.1)', () => {
  it('is never shown as exact: says whether it is based on the weight or general', () => {
    expect(caloriesLabel(410, 'weight')).toBe('About 410 kcal · Estimate based on your weight');
    expect(caloriesLabel(360, 'general')).toBe('About 360 kcal · General estimate');
    expect(caloriesLabel(360, null)).toBe('About 360 kcal · General estimate');
    expect(caloriesLabel(null, null)).toBe('');
  });
});

describe('speedStatusLabel (6.1)', () => {
  it('says nothing when a run counts', () => {
    expect(speedStatusLabel('counted')).toBeNull();
    expect(speedStatusLabel('approved')).toBeNull();
    expect(speedStatusLabel(undefined)).toBeNull();
  });
  it('explains review, excluded and rejected, and that the run is kept', () => {
    for (const s of ['review', 'excluded', 'rejected'] as const) expect(speedStatusLabel(s)).toMatch(/saved/);
    expect(speedStatusLabel('review')).toMatch(/waiting/);
  });
});

describe('parseRaceTime (6.2)', () => {
  it('reads mm:ss and h:mm:ss', () => {
    expect(parseRaceTime('25:30')).toBe(1530);
    expect(parseRaceTime(' 1:05:30 ')).toBe(3930);
    expect(parseRaceTime('59:59')).toBe(3599);
  });
  it('rejects anything that is not a plausible time', () => {
    for (const t of ['', '25', '25:3', '25:60', '1:60:00', 'abc', '0:30', '25:00:01']) expect(parseRaceTime(t)).toBeNull();
  });
});

describe('GPX keeps point times after upload (external review T3)', () => {
  it('stores whole seconds from the start and puts <time> back on each point', () => {
    const started = Date.parse('2026-12-12T10:00:00Z');
    const route = straightRun(20, 3, { startT: started });
    const times = routeTimes(route, started);
    expect(times.slice(0, 3)).toEqual([0, 2, 4]);
    const decoded = decodePolyline(encodePolyline(route));
    const gpx = toGpx({ name: 'Walk', startedAt: '2026-12-12T10:00:00Z', points: withTimes(decoded, '2026-12-12T10:00:00Z', times) });
    expect(gpx).toContain('<time>2026-12-12T10:00:00.000Z</time></trkpt>');
    expect(gpx).toContain('<time>2026-12-12T10:00:04.000Z</time></trkpt>');
    expect((gpx.match(/<trkpt /g) ?? []).length).toBe(route.length);
  });
  it('older runs without times (or a mismatch) export without <time>, as before', () => {
    const pts = [{ lat: 10.6, lng: -61.5 }, { lat: 10.61, lng: -61.5 }];
    expect(withTimes(pts, '2026-12-12T10:00:00Z', null)).toEqual(pts);
    expect(withTimes(pts, '2026-12-12T10:00:00Z', [0])).toEqual(pts);
  });
});

describe('C1: auto-pause switched during a run (owner retest, message 2026-12-13-02)', () => {
  // 0–200 s moving at 3 m/s, 200–400 s standing still, 400–600 s moving again; a fix every 2 s.
  const M_PER_DEG = 111_320;
  const pts: TrackPoint[] = [];
  let lat = 10.6;
  for (let t = 0; t <= 600_000; t += 2000) {
    const moving = t <= 200_000 || t > 400_000;
    if (moving && t > 0) lat += 6 / M_PER_DEG;
    pts.push({ t, lat, lng: -61.5, acc: 5 });
  }
  const changesAt = (now: number, all: [number, boolean][]) => all.filter(([ct]) => ct <= now);
  const live = (now: number, all: [number, boolean][]) =>
    summarise(pts.filter((p) => p.t <= now), { startedAt: 0, now, autoPause: true, autoPauseChanges: changesAt(now, all), live: true });

  it('on → off → on: time already counted never changes; each stretch uses the mode that was on then', () => {
    const switches: [number, boolean][] = [[300_000, false], [500_000, true]];
    let prev = 0;
    for (let now = 1000; now <= 600_000; now += 1000) {
      const m = live(now, switches).movingS;
      expect(m).toBeGreaterThanOrEqual(prev); // never goes back (owner: "toggled it back on: it went back")
      expect(m - prev).toBeLessThanOrEqual(3); // never jumps (owner: "toggled it off: the time jumped")
      prev = m;
    }
    // Before the switch-off, standing still from 200 s was auto-paused: about 200 s counted at 300 s.
    expect(live(299_000, switches).movingS).toBeLessThan(215);
    // Off from 300 s: clock time counts while standing; on again from 500 s (moving): segments count.
    const end = live(600_000, switches).movingS;
    expect(end).toBeGreaterThanOrEqual(495);
    expect(end).toBeLessThanOrEqual(515); // ~200 (on: moving 0–200, standing auto-paused) + 200 (off, 300–500) + 100 (on, moving 500–600)
  });

  it('off from the start, never switched: same as before (wall clock minus pauses)', () => {
    const s = summarise(pts, { startedAt: 0, now: 600_000, autoPause: false, live: true });
    const same = summarise(pts, { startedAt: 0, now: 600_000, autoPause: false, autoPauseChanges: [], live: true });
    expect(s.movingS).toBe(600);
    expect(same).toEqual(s);
  });

  it('switching on while standing still: auto-paused only after the usual delay, measured from the switch', () => {
    const switches: [number, boolean][] = [[0 + 1, false], [300_000, true]];
    // Off from the start (switch at 1 ms), on at 300 s while standing: not auto-paused straight away.
    expect(summarise(pts.filter((p) => p.t <= 302_000), { startedAt: 0, now: 302_000, autoPause: true, autoPauseChanges: switches, live: true }).autoPaused).toBe(false);
    expect(summarise(pts.filter((p) => p.t <= 330_000), { startedAt: 0, now: 330_000, autoPause: true, autoPauseChanges: switches, live: true }).autoPaused).toBe(true);
  });

  it('the saved run keeps the same split of modes', () => {
    const switches: [number, boolean][] = [[300_000, false], [500_000, true]];
    const saved = summarise(pts, { startedAt: 0, now: 600_000, autoPause: true, autoPauseChanges: switches });
    expect(Math.abs(saved.movingS - live(600_000, switches).movingS)).toBeLessThanOrEqual(2);
    expect(saved.distanceM).toBeGreaterThan(1150);
  });
});

describe('personalBests (Tracked, counted runs only)', () => {
  const run = (id: string, splits: number[], speedStatus: SpeedStatus | null = 'counted') => ({ id, started_at: `2026-12-0${id.length}T06:00:00Z`, splits, speedStatus });
  it('finds the fastest whole-km stretch inside longer runs', () => {
    const pbs = personalBests([run('a', [330, 320, 300, 300, 300, 300, 300, 340]), run('bb', [310, 310, 310, 310, 310])]);
    expect(pbs.find((p) => p.km === 1)).toMatchObject({ seconds: 300, runId: 'a' });
    expect(pbs.find((p) => p.km === 5)).toMatchObject({ seconds: 1500, runId: 'a' });
    expect(pbs.find((p) => p.km === 10)).toBeUndefined();
  });
  it('ignores runs waiting for review, excluded, rejected or not yet checked', () => {
    for (const s of ['review', 'excluded', 'rejected', null] as const) expect(personalBests([run('a', [200, 200, 200, 200, 200], s)])).toEqual([]);
    expect(personalBests([run('a', [400], 'approved')])).toEqual([{ km: 1, seconds: 400, runId: 'a', startedAt: '2026-12-01T06:00:00Z' }]);
  });
  it('skips runs with broken splits', () => {
    expect(personalBests([run('a', [300, Number.NaN, 300, 300, 300])])).toEqual([]);
  });
});

describe('paceCalc (6.19)', () => {
  it('works out pace from distance and time, with km splits and the finish', () => {
    const r = paceCalc({ distanceKm: 5, timeS: 25 * 60 })!;
    expect(r.paceS).toBe(300);
    expect(r.splits).toEqual([1, 2, 3, 4, 5].map((km) => ({ km, atS: km * 300 })));
  });
  it('works out time from distance and pace (half marathon at 6:00 /km), last split is the finish', () => {
    const r = paceCalc({ distanceKm: 21.0975, paceS: 360 })!;
    expect(r.timeS).toBe(7595);
    expect(r.splits).toHaveLength(22);
    expect(r.splits.at(-1)).toEqual({ km: 21.098, atS: 7595, finish: true });
  });
  it('works out distance from time and pace; needs two values', () => {
    expect(paceCalc({ timeS: 3600, paceS: 300 })!.distanceKm).toBe(12);
    expect(paceCalc({ distanceKm: 5 })).toBeNull();
    expect(paceCalc({ distanceKm: -5, timeS: 100 })).toBeNull();
  });
  it('parses clock text', () => {
    expect(parseClock('25:00')).toBe(1500);
    expect(parseClock('1:45:30')).toBe(6330);
    expect(parseClock('4:30')).toBe(270);
    expect(parseClock('4:75')).toBeNull();
    expect(parseClock('abc')).toBeNull();
    expect(parseClock('0')).toBeNull();
  });
});

describe('spoken updates (6.16)', () => {
  it('announces each km (or half km) once, when it is passed', () => {
    expect(voiceMark(990, 1004, 'km')).toBe(1000);
    expect(voiceMark(1004, 1500, 'km')).toBeNull();
    expect(voiceMark(480, 505, 'half')).toBe(500);
    expect(voiceMark(990, 1004, 'off')).toBeNull();
    expect(voiceMark(0, 0, 'km')).toBeNull();
    expect(voiceMark(1500, 1400, 'km')).toBeNull();
  });
  it('says distance, time and pace in words', () => {
    expect(voiceText(1000, 330, 330)).toBe('1 kilometre. Time 5 minutes 30 seconds. Average pace 5 minutes 30 seconds per kilometre.');
    expect(voiceText(2500, 3725, null)).toBe('2.5 kilometres. Time 1 hour 2 minutes 5 seconds.');
  });
});

describe('C1b: auto-pause on from Start (owner Phase 6 test, messages 2026-12-19-02 and 2026-12-20-01)', () => {
  // A fix every 2 s. still(from, to): standing at the start point; then moving north at 3 m/s.
  const M_PER_DEG = 111_320;
  const track = (stillUntilS: number, moveUntilS: number, stillAgainUntilS = moveUntilS): TrackPoint[] => {
    const pts: TrackPoint[] = [];
    let lat = 10.6;
    for (let t = 0; t <= stillAgainUntilS * 1000; t += 2000) {
      if (t > stillUntilS * 1000 && t <= moveUntilS * 1000) lat += 6 / M_PER_DEG;
      pts.push({ t, lat, lng: -61.5, acc: 5 });
    }
    return pts;
  };
  const live = (pts: TrackPoint[], now: number, changes: [number, boolean][] = [], autoPause = true) =>
    summarise(pts.filter((p) => p.t <= now), { startedAt: 0, now, autoPause, autoPauseChanges: changes.filter(([t]) => t <= now), live: true });

  it('on from Start, standing still: the timer runs from Start and the run is not auto-paused', () => {
    const pts = track(60, 60);
    for (const s of [1, 5, 15, 30, 60]) {
      const l = live(pts, s * 1000);
      expect(l.movingS).toBe(s); // was 0:00 on APK 611ab294
      expect(l.autoPaused).toBe(false); // header "Running", not "Auto-paused"
    }
  });

  it('on from Start, standing 20 s, then moving: the 20 s count, and the saved time matches the screen', () => {
    const pts = track(20, 200);
    expect(live(pts, 20_000).movingS).toBe(20);
    expect(live(pts, 200_000).movingS).toBe(200);
    const saved = summarise(pts, { startedAt: 0, now: 200_000, autoPause: true });
    expect(saved.movingS).toBe(200);
    expect(Math.abs(saved.distanceM - 540)).toBeLessThan(10); // 180 s at 3 m/s
  });

  it('moving, then standing with no new fixes at all: auto-paused 10 s after the last route point; saved, the whole stretch is missing', () => {
    // Emulator part D (20 Dec): a phone standing still may send few or no new fixes. The timer must not keep running.
    const pts = track(0, 60); // moving 0–60 s, then nothing
    for (const s of [65, 69]) expect(live(pts, s * 1000).movingS).toBe(s);
    for (const s of [70, 90, 150]) {
      const l = live(pts, s * 1000);
      expect(l.movingS).toBe(70);
      expect(l.autoPaused).toBe(true);
    }
    // BR-6: 90 s without a position are said as missing, so none of them is in Moving time.
    expect(summarise(pts, { startedAt: 0, now: 150_000, autoPause: true })).toMatchObject({ movingS: 60, missingS: 90 });
    expect(summarise(pts, { startedAt: 0, now: 85_000, autoPause: true })).toMatchObject({ movingS: 70, missingS: 0 }); // up to 30 s: as on the screen
    // A late batch that shows the runner kept moving counts that time after all.
    const late = [...pts, { t: 100_000, lat: pts[pts.length - 1]!.lat + 120 / M_PER_DEG, lng: -61.5, acc: 5 }];
    expect(live(late, 100_000).movingS).toBe(100);
  });

  it('on from Start, standing 30 s, switched off: no reset to 0:01, the time keeps counting from the real elapsed time', () => {
    const pts = track(90, 90);
    const off: [number, boolean][] = [[30_000, false]];
    let prev = 0;
    for (let now = 1000; now <= 90_000; now += 1000) {
      const m = live(pts, now, off).movingS;
      expect(m).toBe(Math.round(now / 1000)); // never 0:01 after the switch
      expect(m - prev).toBe(1);
      prev = m;
    }
    expect(summarise(pts, { startedAt: 0, now: 90_000, autoPause: true, autoPauseChanges: off }).movingS).toBe(90);
  });

  it('off from Start, switched on while moving, then a stop: auto-paused after the usual delay, time holds, no jumps', () => {
    const pts = track(0, 100, 160); // moving 0–100 s, standing 100–160 s
    const on: [number, boolean][] = [[50_000, true]];
    let prev = 0;
    for (let now = 1000; now <= 160_000; now += 1000) {
      const m = live(pts, now, on, false).movingS;
      expect(m).toBeGreaterThanOrEqual(prev);
      expect(m - prev).toBeLessThanOrEqual(1);
      prev = m;
    }
    const end = live(pts, 160_000, on, false);
    expect(end.autoPaused).toBe(true);
    expect(Math.abs(end.movingS - (100 + AUTO_PAUSE.afterMs / 1000))).toBeLessThanOrEqual(2);
    const saved = summarise(pts, { startedAt: 0, now: 160_000, autoPause: false, autoPauseChanges: on });
    expect(Math.abs(saved.movingS - end.movingS)).toBeLessThanOrEqual(2);
  });
});

describe('IR-03: a reached auto-pause stays out of moving time after resuming', () => {
  // Reviewer fixture (independent review, owner message 2026-12-21-15): equatorial fixes every 2 s, accuracy 3 m,
  // 4 m/s to t = 10, standing still to t = 22, then 4 m/s again; points through each observation time.
  const pts = (T: number) => {
    const a = [];
    for (let t = 0; t <= T; t += 2) a.push({ t: t * 1000, lat: 0, lng: (4 * Math.min(t, 10) + 4 * Math.max(0, t - 22)) / 111195, acc: 3 });
    return a;
  };
  const at = (T: number, live: boolean) => summarise(pts(T), { startedAt: 0, now: T * 1000, autoPause: true, live });

  it('20 s at t = 20 and 22 (auto-paused), about 22 s at t = 24, never going back; live and saved match', () => {
    expect(at(20, true).movingS).toBe(20);
    expect(at(22, true).movingS).toBe(20);
    expect(at(24, true).movingS).toBe(22);
    expect(at(24, true).autoPaused).toBe(false);
    let prev = 0;
    for (let T = 2; T <= 40; T += 2) {
      const live = at(T, true);
      expect(live.movingS).toBeGreaterThanOrEqual(prev);
      prev = live.movingS;
      expect(at(T, false).movingS).toBe(live.movingS);
    }
    expect(at(40, true).movingS).toBe(38); // 0–20 and 22–40
  });

  it('a stop shorter than the auto-pause time is still counted as moving', () => {
    const p = [];
    for (let t = 0; t <= 30; t += 2) p.push({ t: t * 1000, lat: 0, lng: (4 * Math.min(t, 10) + 4 * Math.max(0, t - 16)) / 111195, acc: 3 });
    expect(summarise(p, { startedAt: 0, now: 30_000, autoPause: true, live: true }).movingS).toBe(30);
  });
});

describe('IR-04: paused stretches are left out of the map and GPX, one line per segment', () => {
  // Reviewer fixture (owner message 2026-12-21-15): 8 equatorial fixes at 0..14 s, 3 m/s, accuracy 3 m, manual pause
  // 3.5 s to 10.5 s, auto-pause off.
  const fixes = Array.from({ length: 8 }, (_, i) => ({ t: i * 2000, lat: 0, lng: (3 * i * 2) / 111195, acc: 3 }));
  const s = summarise(fixes, { startedAt: 0, now: 14_000, pauses: [[3500, 10_500]], autoPause: false });

  it('points recorded during the pause are not in the route; the line breaks at the pause', () => {
    expect(s.route.map((p) => p.t / 1000)).toEqual([0, 2, 12, 14]);
    expect(s.routeBreaks).toEqual([2]);
    expect(splitRoute(s.route, s.routeBreaks).map((seg) => seg.map((p) => p.t / 1000))).toEqual([[0, 2], [12, 14]]);
    expect(s.distanceM).toBe(12); // 0–2 s and 12–14 s only
    expect(s.movingS).toBe(7);
  });

  it('GPX has one trkseg per segment with no paused points', () => {
    const gpx = toGpx({ name: 'Run', startedAt: '2026-12-21T06:00:00Z', points: withTimes(s.route, '2026-12-21T06:00:00Z', routeTimes(s.route, 0)), breaks: s.routeBreaks });
    expect(gpx.match(/<trkseg>/g)).toHaveLength(2);
    expect(gpx.match(/<trkpt /g)).toHaveLength(4);
    expect(gpx).toContain('<time>2026-12-21T06:00:12.000Z</time>');
    expect(gpx).not.toContain('<time>2026-12-21T06:00:06.000Z</time>');
  });

  it('a recording gap also starts a new segment', () => {
    const g = [...straightRun(100, 3), ...straightRun(100, 3, { startT: 100_000 }).map((p) => ({ ...p, lat: p.lat + 0.01 }))];
    const r = summarise(g, { startedAt: 0, now: 140_000, autoPause: false });
    expect(r.gaps.length).toBe(1);
    expect(r.routeBreaks.length).toBe(1);
    expect(splitRoute(r.route, r.routeBreaks)).toHaveLength(2);
  });

  it('older runs (no breaks, or bad ones) still display as one line; GPX unchanged', () => {
    const pts = [{ lat: 1, lng: 1 }, { lat: 1.001, lng: 1 }, { lat: 1.002, lng: 1 }];
    expect(splitRoute(pts, null)).toEqual([pts]);
    expect(splitRoute(pts, [0, 3, 99, -1, 1.5])).toEqual([pts]);
    expect(splitRoute(pts, [1, 1])).toEqual([[pts[0]], [pts[1], pts[2]]]);
    expect(toGpx({ name: 'x', startedAt: 'y', points: pts }).match(/<trkseg>/g)).toHaveLength(1);
  });
});

describe('IR-07: the pace calculator always shows the finish', () => {
  it('the last row is always the total time, also for tiny fractions of a km', () => {
    for (const km of [0.0001, 0.001, 0.5, 1.0004, 4.9999, 5.0001, 5.0009, 5.001, 21.0975, 200.0004, 250.5]) {
      const r = paceCalc({ distanceKm: km, paceS: 600 })!;
      expect(r.splits.at(-1)!.atS, `${km}`).toBe(r.timeS);
      expect(new Set(r.splits.map((x) => x.km)).size, `${km}`).toBe(r.splits.length);
    }
  });
  const at = (km: number) => paceCalc({ distanceKm: km, paceS: 360 })!;
  const finish = (km: number) => at(km).splits.filter((s) => s.finish);

  it('199 and 200 km: every km, the last row is the finish time, no note', () => {
    for (const km of [199, 200]) {
      const r = at(km);
      expect(r.splits).toHaveLength(km);
      expect(r.splits.at(-1)).toEqual({ km, atS: km * 360 });
      expect(r.shownKm).toBeNull();
    }
  });
  it('201 and 250 km: the first 200 km, then the finish, and "Showing the first 200 km"', () => {
    for (const km of [201, 250]) {
      const r = at(km);
      expect(r.splits).toHaveLength(201);
      expect(r.splits[199]).toEqual({ km: 200, atS: 72_000 });
      expect(finish(km)).toEqual([{ km, atS: km * 360, finish: true }]);
      expect(r.shownKm).toBe(200);
    }
  });
  it('250.5 km: the first 200 km and the finish at 250.5', () => {
    const r = at(250.5);
    expect(r.splits).toHaveLength(201);
    expect(r.splits.at(-1)).toEqual({ km: 250.5, atS: Math.round(250.5 * 360), finish: true });
    expect(r.shownKm).toBe(200);
  });
  it('5K and half marathon unchanged', () => {
    const five = paceCalc({ distanceKm: 5, timeS: 25 * 60 })!;
    expect(five.splits.map((s) => s.atS)).toEqual([300, 600, 900, 1200, 1500]);
    expect(five.splits.some((s) => s.finish)).toBe(false);
    const half = paceCalc({ distanceKm: 21.0975, paceS: 360 })!;
    expect(half.splits).toHaveLength(22);
    expect(half.splits.at(-1)).toEqual({ km: 21.098, atS: 7595, finish: true });
    expect(half.shownKm).toBeNull();
  });
});

describe('Q1: accuracy ring around the map dot', () => {
  it('is a closed ring at the given distance in every direction, at the equator and in Trinidad', () => {
    for (const lat of [0, 10.65]) {
      const ring = accuracyRing({ lat, lng: -61.5 }, 25);
      expect(ring[0]).toEqual(ring.at(-1));
      for (const [lng, y] of ring) {
        const north = (y - lat) * 111_195;
        const east = (lng + 61.5) * 111_195 * Math.cos((lat * Math.PI) / 180);
        expect(Math.hypot(north, east)).toBeCloseTo(25, 1);
      }
    }
  });
});
