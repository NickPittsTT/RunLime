// Phase 5 run tracker maths (shared by the app and tests). Pure functions only; no I/O.
import { distanceM } from '../location';

export interface TrackPoint {
  /** epoch ms */
  t: number;
  lat: number;
  lng: number;
  /** reported horizontal accuracy in metres */
  acc: number | null;
}

/**
 * Location sampling (owner: "sensible battery settings"): GPS at "High" accuracy, one fix about every 2 s, also when
 * standing still (no distance filter in the OS). A steady stream of fixes is how the app knows recording is alive:
 * a stretch with no fixes for more than GAP_MS is a recording gap (the app or its service was stopped), never
 * "standing still". The route itself still keeps a point only every MIN_STEP_M (see summarise), as the old 5 m OS
 * filter did, so distance is unchanged. The foreground service stops the moment the run is stopped.
 */
export const SAMPLING = { timeIntervalMs: 2000, distanceIntervalM: 0 } as const;
/** Route points are at least this far apart (software filter; same effect on distance as the old 5 m OS filter). */
export const MIN_STEP_M = 5;
/**
 * Gap rule (owner, 31 Oct 2026; kept 11 Dec): more than 30 s with no GPS fix while not paused counts as a pause:
 * no distance (no straight line across it) and no time.
 */
export const GAP_MS = 30_000;
/** No position at all from Start for longer than this is missing time too (BR-6); below it is a slow GPS start. */
export const FIRST_FIX_MS = 180_000;
/** Average pace shows from this distance (owner, Phase 6 carry-over: short walks from 0.05 km). Below it a few metres of
 * GPS drift would swing the figure wildly, so the app shows –:– until then. */
export const PACE_FROM_M = 50;

/**
 * Bad-point rule: drop a fix if its reported accuracy is worse than 30 m, if its time is not after the last kept fix,
 * or if reaching it from the last kept fix would need more than 12 m/s (43 km/h, impossible on foot): GPS jumps.
 */
export const FILTER = { maxAccuracyM: 30, maxSpeedMps: 12 } as const;

export function keepPoint(prev: TrackPoint | null, p: TrackPoint, opts: { maxAccuracyM: number; maxSpeedMps: number } = FILTER): boolean {
  if (p.acc !== null && p.acc > opts.maxAccuracyM) return false;
  if (!prev) return true;
  if (p.t <= prev.t) return false;
  const v = distanceM(prev.lat, prev.lng, p.lat, p.lng) / ((p.t - prev.t) / 1000);
  return v <= opts.maxSpeedMps;
}

/** Auto-pause (on by default; the runner can turn it off): pause after 10 s below 0.5 m/s, resume above 1.0 m/s. */
export const AUTO_PAUSE = { pauseBelowMps: 0.5, resumeAboveMps: 1.0, afterMs: 10_000 } as const;

export interface RunSummary {
  distanceM: number;
  movingS: number;
  /** T-5: real time from Start to Stop (or now), pauses and recording gaps included. */
  elapsedS: number;
  /** T-5: seconds without any position (recording gaps, a long wait for the first one, and the time since the last fix once it is a gap);
   *  no pauses. In a saved run none of it is in `movingS` (BR-6). */
  missingS: number;
  /** null until 100 m have been covered */
  avgPaceSPerKm: number | null;
  /** seconds per completed km (moving time) */
  splits: number[];
  /** kept points (the route) */
  route: TrackPoint[];
  autoPaused: boolean;
  /** time of the last GPS fix of any quality (null before the first fix) */
  lastFixAt: number | null;
  /** recording gaps (more than GAP_MS without a fix, outside manual pauses), as [from, to] */
  gaps: [number, number][];
  /**
   * IR-04: indexes into `route` where a new line starts (after a manual pause or a recording gap), ascending, never 0.
   * Points recorded during a manual pause are left out of the route, so the map and GPX never draw them.
   */
  routeBreaks: number[];
}

/**
 * Builds the run from raw fixes. Manual pauses are [startMs, endMs] ranges: no distance or moving time inside them,
 * and the line is broken across them. Recording gaps (GAP_MS) are treated like pauses. With auto-pause, slow stretches
 * add neither distance nor moving time. With auto-pause off, moving time is clock time from Start minus manual pauses;
 * the saved run (not `live`) also drops recording gaps and time more than GAP_MS after the last fix.
 */
export function summarise(
  raw: TrackPoint[],
  opts: {
    startedAt: number;
    now: number;
    pauses?: [number, number][];
    autoPause?: boolean;
    live?: boolean;
    /**
     * C1 (owner retest, message 2026-12-13-02): auto-pause switched during the run, as [time, on] in time order. Each
     * stretch uses the mode that was on then, so switching never changes time already counted. Without it (or empty),
     * `autoPause` applies to the whole run, as before.
     */
    autoPauseChanges?: [number, boolean][];
  },
): RunSummary {
  const pauses = opts.pauses ?? [];
  const inPause = (t: number) => pauses.some(([a, b]) => t >= a && t <= b);
  // B1 (owner 2026-12-12-03 §2f): a pause can fall wholly between two fixes, so intervals are checked for overlap,
  // not only their end points. pausedWithin = ms of [a, b] covered by manual pauses (pauses never overlap each other).
  const pausedWithin = (a: number, b: number) =>
    pauses.reduce((s, [p0, p1]) => s + Math.max(0, Math.min(b, p1) - Math.max(a, p0)), 0);
  const overlapsPause = (a: number, b: number) => pauses.some(([p0, p1]) => p0 <= b && p1 >= a);
  const fixes = [...raw].sort((a, b) => a.t - b.t).filter((p, i, arr) => i === 0 || p.t > arr[i - 1]!.t);
  // Auto-pause mode over time: [from, on] stretches from Start (C1). modeAt(t) is the mode in force at time t.
  const changes = [...(opts.autoPauseChanges ?? [])].filter(([ct]) => ct > opts.startedAt).sort((a, b) => a[0] - b[0]);
  const modes: [number, boolean][] = [[opts.startedAt, opts.autoPause !== false], ...changes];
  const modeAt = (t: number) => {
    let on = modes[0]![1];
    for (const [from, m] of modes) if (from <= t) on = m;
    return on;
  };
  // Recording gaps: consecutive fixes of any quality more than GAP_MS apart once manual pause time is taken out.
  const gaps: [number, number][] = [];
  for (let i = 1; i < fixes.length; i++) {
    const a = fixes[i - 1]!.t;
    const b = fixes[i]!.t;
    if (b - a - pausedWithin(a, b) > GAP_MS) gaps.push([a, b]);
  }
  // BR-6: no position for a long time from Start is missing time too, up to the first fix or, with none at all, until now.
  const firstFixAt = fixes[0]?.t ?? opts.now;
  const missing: [number, number][] = firstFixAt - opts.startedAt - pausedWithin(opts.startedAt, firstFixAt) > FIRST_FIX_MS ? [[opts.startedAt, firstFixAt], ...gaps] : gaps;
  const spansGap = (a: number, b: number) => gaps.some(([g0, g1]) => g0 >= a && g1 <= b);

  // Route: good fixes at least MIN_STEP_M apart; a gap always starts a new stretch (the first fix after it is kept).
  // IR-04: fixes taken during a manual pause are not part of the route; a manual pause or a gap between two kept
  // points starts a new line (routeBreaks), so the map and GPX never join across them.
  const route: TrackPoint[] = [];
  const routeBreaks: number[] = [];
  for (const p of fixes) {
    if (inPause(p.t)) continue;
    const prev = route[route.length - 1] ?? null;
    if (!keepPoint(prev, p)) continue;
    const broken = prev !== null && (spansGap(prev.t, p.t) || overlapsPause(prev.t, p.t));
    if (prev && distanceM(prev.lat, prev.lng, p.lat, p.lng) < MIN_STEP_M && !broken) continue;
    if (broken) routeBreaks.push(route.length);
    route.push(p);
  }

  // Time (owner 2026-12-20-01 §1, C5/C1 with auto-pause on from Start): in both modes the time is clock time from
  // Start minus the stretches that don't count: manual pauses, auto-paused stretches and (saved run only) recording
  // gaps and the tail after the last fix. An auto-paused stretch starts AUTO_PAUSE.afterMs after the runner slowed
  // down, only once the run has been moving (never at second 0), and only while auto-pause is on; it ends when
  // moving again or when auto-pause is switched off. So the timer runs from Start, stops only for real stops, and a
  // switch never resets or jumps it.
  const autoPausedRaw: [number, number][] = [];
  let pausedFrom: number | null = null;
  const lastChangeAtOrBefore = (t: number) => {
    let at = opts.startedAt;
    for (const [from] of modes) if (from <= t) at = from;
    return at;
  };
  /** Clock time in [startedAt, t] outside the given stretches (merged, so overlaps are not taken out twice). */
  const countedUpTo = (t: number, out: [number, number][]) => {
    const parts = out
      .map(([a, b]): [number, number] => [Math.max(a, opts.startedAt), Math.min(b, t)])
      .filter(([a, b]) => b > a)
      .sort((x, y) => x[0] - y[0]);
    let excluded = 0;
    let curA = -Infinity;
    let curB = -Infinity;
    for (const [a, b] of parts) {
      if (a > curB) {
        if (curB > curA) excluded += curB - curA;
        curA = a;
        curB = b;
      } else curB = Math.max(curB, b);
    }
    if (curB > curA) excluded += curB - curA;
    return Math.max(0, t - opts.startedAt - excluded);
  };

  let distance = 0;
  const splits: number[] = [];
  let nextKm = 1000;
  let movingAtLastSplit = 0;
  let slowSince: number | null = null;
  let hasMoved = false;
  let prevOn = modes[0]![1];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1]!;
    const b = route[i]!;
    // Each stretch uses the mode in force when it started (C1); a switch ends any auto-paused stretch.
    const segOn = modeAt(a.t);
    if (segOn !== prevOn) {
      if (pausedFrom !== null) autoPausedRaw.push([pausedFrom, lastChangeAtOrBefore(a.t)]);
      pausedFrom = null;
      slowSince = null;
      prevOn = segOn;
    }
    if (overlapsPause(a.t, b.t) || spansGap(a.t, b.t)) {
      slowSince = null;
      continue;
    }
    const d = distanceM(a.lat, a.lng, b.lat, b.lng);
    // IR-03 (independent review, owner message 2026-12-21-15): standing still adds no route points, so a stop and the
    // first metres after it arrive as one long segment whose average speed can look like moving. The good fixes that
    // stayed near `a` show how long the runner really stood still: an auto-pause reached in that time stays out of
    // moving time, and only the part after the last such fix is judged by speed (live and saved alike).
    let from = a.t;
    if (segOn && hasMoved && b.t - a.t > AUTO_PAUSE.afterMs) {
      let stillUntil = a.t;
      for (const p of fixes) {
        if (p.t <= a.t || p.t >= b.t) continue;
        if (!keepPoint(a, p) || inPause(p.t)) continue;
        if (distanceM(a.lat, a.lng, p.lat, p.lng) < MIN_STEP_M) stillUntil = p.t;
        else break;
      }
      const slowFrom: number | null = pausedFrom !== null ? null : (slowSince ?? a.t);
      if (pausedFrom !== null && stillUntil > a.t) from = stillUntil;
      else if (slowFrom !== null && stillUntil - slowFrom >= AUTO_PAUSE.afterMs) {
        pausedFrom = slowFrom + AUTO_PAUSE.afterMs;
        from = stillUntil;
      }
    }
    const v = d / ((b.t - from) / 1000);
    if (segOn) {
      if (pausedFrom !== null) {
        if (v > AUTO_PAUSE.resumeAboveMps) {
          autoPausedRaw.push([pausedFrom, from]);
          pausedFrom = null;
          slowSince = null;
        } else continue;
      } else if (hasMoved && v < AUTO_PAUSE.pauseBelowMps) {
        slowSince ??= a.t;
        if (b.t - slowSince >= AUTO_PAUSE.afterMs) {
          pausedFrom = slowSince + AUTO_PAUSE.afterMs;
          continue;
        }
      } else slowSince = null;
    }
    if (v >= AUTO_PAUSE.pauseBelowMps) hasMoved = true;
    distance += d;
    while (distance >= nextKm) {
      // the km boundary was crossed inside this segment: interpolate the time
      const over = (distance - nextKm) / d;
      const at = countedUpTo(b.t - over * (b.t - a.t), [...pauses, ...autoPausedRaw, ...missing]) / 1000;
      splits.push(Math.round(at - movingAtLastSplit));
      movingAtLastSplit = at;
      nextKm += 1000;
    }
  }
  // Standing still adds no route points (they're under MIN_STEP_M apart), so the loop above never sees the slow
  // stretch. Emulator check (f), message 2026-12-12-03 §5: the time stopped but the screen still said "Running".
  // AUTO_PAUSE.afterMs near the last route point (good fixes staying close, or none at all) means auto-paused too
  // (once moving).
  const lastKept = route[route.length - 1] ?? null;
  const autoPause = modeAt(opts.now);
  // C1: a switch after the last route point ends an auto-paused stretch that was still open.
  const firstSwitchAfter = lastKept ? modes.find(([from], i) => i > 0 && from > lastKept.t)?.[0] : undefined;
  if (pausedFrom !== null && firstSwitchAfter !== undefined) {
    autoPausedRaw.push([pausedFrom, firstSwitchAfter]);
    pausedFrom = null;
  }
  // Each stretch with auto-pause on after the last route point (the one it falls in, and any switched on later) is
  // auto-paused from AUTO_PAUSE.afterMs after it starts if the fixes stayed near that point; a stretch switched on
  // later is measured from the switch. The stretch ends at the next switch or now.
  let tailPaused = false;
  if (hasMoved && pausedFrom === null && lastKept) {
    for (let i = 0; i < modes.length; i++) {
      if (!modes[i]![1]) continue;
      const e = i + 1 < modes.length ? modes[i + 1]![0] : opts.now;
      if (e <= lastKept.t) continue;
      const from = Math.max(lastKept.t, modes[i]![0]);
      let latest: TrackPoint | null = null;
      for (const p of fixes) if (p.t > lastKept.t && p.t <= e && keepPoint(lastKept, p) && !spansGap(lastKept.t, p.t) && !overlapsPause(lastKept.t, p.t)) latest = p;
      // Owner 2026-12-20-01 (emulator part D): a phone standing still can send few or no new fixes, so no fix since the
      // last route point also means standing still (a late batch that shows movement moves the route on and this
      // stretch with it). Measured to the end of the stretch, not to the last fix.
      const still = latest === null || distanceM(lastKept.lat, lastKept.lng, latest.lat, latest.lng) / ((latest.t - lastKept.t) / 1000) < AUTO_PAUSE.pauseBelowMps;
      if (still && e - from >= AUTO_PAUSE.afterMs) {
        autoPausedRaw.push([from + AUTO_PAUSE.afterMs, e]);
        if (i === modes.length - 1) tailPaused = true;
      }
    }
  }
  if (pausedFrom !== null) autoPausedRaw.push([pausedFrom, opts.now]);
  const autoPaused = autoPause && ((pausedFrom !== null && pausedFrom <= opts.now) || tailPaused);
  // Auto-paused time only ever comes out of stretches with auto-pause on.
  const autoPausedOut: [number, number][] = [];
  for (const [p0, p1] of autoPausedRaw) {
    for (let i = 0; i < modes.length; i++) {
      if (!modes[i]![1]) continue;
      const s = Math.max(p0, modes[i]![0]);
      const e = Math.min(p1, i + 1 < modes.length ? modes[i + 1]![0] : Infinity);
      if (e > s) autoPausedOut.push([s, e]);
    }
  }
  const last = fixes[fixes.length - 1] ?? null;
  const gapMs = missing.reduce((s, [a, b]) => s + (b - a - pausedWithin(a, b)), 0);
  const sinceLastMs = last ? Math.max(0, opts.now - last.t - pausedWithin(last.t, opts.now)) : 0;
  // Owner 2026-12-12-03 (§2c R3): the live timer is refreshed every second whatever the GPS does (late or batched
  // fixes can't freeze it). The saved run also drops every stretch that `missingS` counts, whole (BR-6): no
  // second is ever in both Moving time and the missing time.
  const out: [number, number][] = [...pauses, ...autoPausedOut];
  if (!opts.live) {
    out.push(...missing);
    if (last && sinceLastMs > GAP_MS) out.push([last.t, opts.now]);
  }
  const moving = countedUpTo(opts.now, out) / 1000;
  return {
    distanceM: Math.round(distance),
    movingS: Math.round(moving),
    elapsedS: Math.max(0, Math.round((opts.now - opts.startedAt) / 1000)),
    missingS: Math.round((gapMs + (sinceLastMs > GAP_MS ? sinceLastMs : 0)) / 1000),
    avgPaceSPerKm: distance >= PACE_FROM_M ? Math.round(moving / (distance / 1000)) : null,
    splits,
    route,
    autoPaused,
    lastFixAt: last?.t ?? null,
    gaps,
    routeBreaks,
  };
}

/** Pace for a saved run: the stored value, or worked out from 50 m for walks saved before the 0.05 km rule. */
export function shownPace(distanceM: number, movingS: number, stored: number | null): number | null {
  if (stored !== null) return stored;
  return distanceM >= PACE_FROM_M && movingS > 0 ? Math.round(movingS / (distanceM / 1000)) : null;
}

export function formatPace(sPerKm: number | null): string {
  if (sPerKm === null || !Number.isFinite(sPerKm)) return '–:–';
  const m = Math.floor(sPerKm / 60);
  const s = Math.round(sPerKm % 60);
  return s === 60 ? `${m + 1}:00` : `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * T-5 (owner's walk, 23 Dec 2026): time without a position is said, never taken off in silence. null = nothing missing.
 * `saved`: also why Moving time is shorter than Total time.
 */
export function missingTimeText(missingS: number | null | undefined, saved = false): string | null {
  if (!missingS || missingS <= 0) return null;
  const long = missingS < 60 ? `${Math.round(missingS)} seconds` : `${Math.round(missingS / 60)} min`;
  return `No position for ${long}. Distance may be too short.${saved ? ' That time counts in Total time, but not in Moving time or pace.' : ''}`;
}

export function formatDuration(totalS: number): string {
  const h = Math.floor(totalS / 3600);
  const m = Math.floor((totalS % 3600) / 60);
  const s = Math.floor(totalS % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/**
 * Calories (owner 2026-12-12-03 §2d): ACSM metabolic equations for walking and running on level ground
 * (American College of Sports Medicine, "ACSM's Guidelines for Exercise Testing and Prescription", metabolic
 * calculations chapter). S = speed in m/min, G = grade (0: RunLime has no reliable elevation yet):
 *   walking  VO2 = 0.1·S + 1.8·S·G + 3.5   (ml O2 per kg per min)
 *   running  VO2 = 0.2·S + 0.9·S·G + 3.5
 *   kcal/min = VO2 × kg / 1000 × 5          (about 5 kcal per litre of oxygen)
 * Walking equation below RUNNING_FROM_KMH (ACSM: running above about 134 m/min, 8 km/h), running at or above.
 * Body weight stays on the phone; without it, the default weight (setting runs.default_weight_kg, 70 kg).
 * Gross estimate over moving time; never medical accuracy. Details: docs/phase-5/CALORIES.md.
 */
export const GENERAL_ESTIMATE_KG = 70;
export const RUNNING_FROM_KMH = 8;
/** Slice 6.28: a run uses the running equation from this speed (a jog); slower "runs" and every walk use walking. */
export const JOG_FROM_KMH = 6;
export function acsmVo2(speedMPerMin: number, grade = 0, activity?: 'run' | 'walk'): number {
  const kmh = speedMPerMin * 0.06;
  const running = activity === 'walk' ? false : activity === 'run' ? kmh >= JOG_FROM_KMH : kmh >= RUNNING_FROM_KMH;
  return running ? 0.2 * speedMPerMin + 0.9 * speedMPerMin * grade + 3.5 : 0.1 * speedMPerMin + 1.8 * speedMPerMin * grade + 3.5;
}
export function estimateCalories(
  distanceM: number,
  movingS: number,
  weightKg: number | null,
  defaultKg: number = GENERAL_ESTIMATE_KG,
  activity?: 'run' | 'walk',
): { kcal: number; basis: 'weight' | 'general' } {
  const kg = weightKg && weightKg >= 30 && weightKg <= 250 ? weightKg : null;
  const basis = kg ? 'weight' : 'general';
  if (movingS <= 0 || distanceM <= 0) return { kcal: 0, basis };
  const minutes = movingS / 60;
  const vo2 = acsmVo2(distanceM / minutes, 0, activity);
  return { kcal: Math.round(((vo2 * (kg ?? defaultKg)) / 1000) * 5 * minutes), basis };
}

/** Average speed in km/h over moving time (null before any distance). */
export function avgSpeedKmh(distanceM: number, movingS: number): number | null {
  return movingS > 0 && distanceM > 0 ? distanceM / 1000 / (movingS / 3600) : null;
}

/** Info text for the calories stat (ⓘ). */
export function caloriesInfo(basis: 'weight' | 'general' | null): string {
  return basis === 'weight'
    ? 'Estimated from your weight, pace and distance. Not a medical measurement.'
    : 'Estimated from pace and distance with a standard body weight. Add your weight on the Start run screen for a closer estimate. Not a medical measurement.';
}

/**
 * Owner test B5.1: calories are never shown as exact. With a weight: "Estimate based on your weight"; without:
 * "General estimate".
 */
export function caloriesLabel(kcal: number | null, basis: 'weight' | 'general' | null): string {
  if (kcal === null) return '';
  return `About ${kcal} kcal · ${basis === 'weight' ? 'Estimate based on your weight' : 'General estimate'}`;
}

// Google encoded polyline (precision 5): compact route storage.
export function encodePolyline(points: { lat: number; lng: number }[]): string {
  let out = '';
  let pl = 0;
  let pg = 0;
  const enc = (v: number) => {
    let s = v < 0 ? ~(v << 1) : v << 1;
    while (s >= 0x20) {
      out += String.fromCharCode((0x20 | (s & 0x1f)) + 63);
      s >>= 5;
    }
    out += String.fromCharCode(s + 63);
  };
  for (const p of points) {
    const la = Math.round(p.lat * 1e5);
    const lo = Math.round(p.lng * 1e5);
    enc(la - pl);
    enc(lo - pg);
    pl = la;
    pg = lo;
  }
  return out;
}
export function decodePolyline(str: string): { lat: number; lng: number }[] {
  const pts: { lat: number; lng: number }[] = [];
  let i = 0;
  let lat = 0;
  let lng = 0;
  const dec = () => {
    let r = 0;
    let shift = 0;
    let b: number;
    do {
      b = str.charCodeAt(i++) - 63;
      r |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return r & 1 ? ~(r >> 1) : r >> 1;
  };
  while (i < str.length) {
    lat += dec();
    lng += dec();
    pts.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return pts;
}

/** GPX 1.1 for one run (export per run). Times only when the points carry them. */
/** Each route point's time as whole seconds from the start (review T3: GPX keeps <time> after upload). */
export function routeTimes(route: TrackPoint[], startedAt: number): number[] {
  return route.map((p) => Math.max(0, Math.round((p.t - startedAt) / 1000)));
}
/** Route points with their times again, when the stored times match the route (older runs have none). */
export function withTimes(points: { lat: number; lng: number }[], startedAt: string, times: number[] | null | undefined): { lat: number; lng: number; t?: number }[] {
  const start = Date.parse(startedAt);
  if (!times || times.length !== points.length || Number.isNaN(start)) return points;
  return points.map((p, i) => ({ ...p, t: start + times[i]! * 1000 }));
}

/**
 * IR-04: the route as separate lines, split at `breaks` (indexes where a new line starts). Invalid or missing breaks
 * (older runs) give one line. Lines of a single point are kept (GPX) but draw nothing on a map.
 */
export function splitRoute<T>(points: T[], breaks?: number[] | null): T[][] {
  const cuts = [...new Set((breaks ?? []).filter((b) => Number.isInteger(b) && b > 0 && b < points.length))].sort((a, b) => a - b);
  const out: T[][] = [];
  let from = 0;
  for (const c of cuts) {
    out.push(points.slice(from, c));
    from = c;
  }
  out.push(points.slice(from));
  return out.filter((seg) => seg.length > 0);
}

export function toGpx(run: { name: string; startedAt: string; points: { lat: number; lng: number; t?: number }[]; breaks?: number[] | null }): string {
  const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]!);
  const pts = splitRoute(run.points, run.breaks)
    .map((seg) => seg.map((p) => `      <trkpt lat="${p.lat.toFixed(6)}" lon="${p.lng.toFixed(6)}">${p.t ? `<time>${new Date(p.t).toISOString()}</time>` : ''}</trkpt>`).join('\n'))
    .join('\n    </trkseg>\n    <trkseg>\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RunLime" xmlns="http://www.topografix.com/GPX/1/1">
  <metadata><name>${esc(run.name)}</name><time>${run.startedAt}</time></metadata>
  <trk>
    <name>${esc(run.name)}</name>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}

/**
 * Privacy zone (owner): if a route is ever shown to anyone else, hide the first and last `metres` (setting
 * runs.privacy_zone_m, 200) so a home or workplace can't be read from it. Returns the visible middle part (may be empty).
 */
export function privacyTrim<T extends { lat: number; lng: number }>(points: T[], metres = 200): T[] {
  if (points.length < 2) return [];
  const cum = [0];
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1]! + distanceM(points[i - 1]!.lat, points[i - 1]!.lng, points[i]!.lat, points[i]!.lng));
  const total = cum[cum.length - 1]!;
  if (total <= 2 * metres) return [];
  return points.filter((_, i) => cum[i]! >= metres && cum[i]! <= total - metres);
}

export interface RunTotals {
  runs: number;
  distanceM: number;
  movingS: number;
}
export function totalsOf(runs: { distance_m: number; moving_seconds: number }[]): RunTotals {
  return runs.reduce((t, r) => ({ runs: t.runs + 1, distanceM: t.distanceM + r.distance_m, movingS: t.movingS + r.moving_seconds }), { runs: 0, distanceM: 0, movingS: 0 });
}

/** Phase 6.1 speed checks: what a run's leaderboard status means, for the runner. Nothing to say when it counts. */
export type SpeedStatus = 'counted' | 'review' | 'approved' | 'excluded' | 'rejected';
export function speedStatusLabel(status: SpeedStatus | null | undefined): string | null {
  switch (status) {
    case 'review':
      return 'Leaderboards: waiting for a speed check (some paces were very fast). Your run is saved either way.';
    case 'excluded':
      return 'Leaderboards: not counted after a speed check. Your run is still saved.';
    case 'rejected':
      return 'Leaderboards: not counted (faster than the speed limit). Your run is still saved.';
    default:
      return null;
  }
}

/** Community times (6.2): "25:30" or "1:05:30" → seconds; null when it isn't a time between 1 minute and 24 hours. */
export function parseRaceTime(text: string): number | null {
  const m = /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\s*$/.exec(text);
  if (!m) return null;
  const [h, min, s] = [Number(m[1] ?? 0), Number(m[2]), Number(m[3])];
  if (s > 59 || (m[1] !== undefined && min > 59)) return null;
  const total = h * 3600 + min * 60 + s;
  return total >= 60 && total <= 86400 ? total : null;
}

/**
 * Personal bests (owner 2026-12-11 / IR-002): stats labelled "Tracked", from counted tracked runs only (speed status
 * counted or approved; runs waiting for review, excluded or rejected never count; typed-in times are never runs).
 * The best time for each distance is the fastest run of whole-km splits in a row, so a 5 km best can come from km 3–7
 * of a 10 km run. Not a badge, never ranked.
 */
export type PersonalBest = { km: number; seconds: number; runId: string; startedAt: string };
export const PB_DISTANCES_KM = [1, 5, 10] as const;
export function personalBests(
  runs: { id: string; started_at: string; splits: number[]; speedStatus?: SpeedStatus | null }[],
  distancesKm: readonly number[] = PB_DISTANCES_KM,
): PersonalBest[] {
  const out: PersonalBest[] = [];
  for (const km of distancesKm) {
    let best: PersonalBest | null = null;
    for (const r of runs) {
      if (r.speedStatus !== 'counted' && r.speedStatus !== 'approved') continue;
      const s = r.splits.filter((x) => Number.isFinite(x) && x > 0);
      if (s.length !== r.splits.length || s.length < km) continue;
      let sum = s.slice(0, km).reduce((a, b) => a + b, 0);
      let min = sum;
      for (let i = km; i < s.length; i++) {
        sum += s[i]! - s[i - km]!;
        if (sum < min) min = sum;
      }
      const secs = Math.round(min);
      if (!best || secs < best.seconds) best = { km, seconds: secs, runId: r.id, startedAt: r.started_at };
    }
    if (best) out.push(best);
  }
  return out;
}

/**
 * Slice 6.19 pacing calculator (works offline): give any two of distance, finish time and pace and get the third,
 * plus the clock time at each km (the last split is the finish when the distance isn't a whole number of km).
 */
export type PaceInput = { distanceKm?: number | null; timeS?: number | null; paceS?: number | null };
/**
 * `splits`: whole-km rows (at most PACE_MAX_ROWS) then the finish when it is not already the last row. `finish` marks
 * the finish row (IR-07: always shown). `shownKm`: set when whole-km rows were cut at PACE_MAX_ROWS.
 */
export type PaceResult = { distanceKm: number; timeS: number; paceS: number; splits: { km: number; atS: number; finish?: boolean }[]; shownKm: number | null };
export const PACE_MAX_ROWS = 200;
export const PACE_PRESETS_KM = [5, 10, 15, 21.0975, 42.195] as const;
export function paceCalc(input: PaceInput): PaceResult | null {
  const ok = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;
  let { distanceKm, timeS, paceS } = input;
  if (ok(distanceKm) && ok(timeS)) paceS = timeS / distanceKm;
  else if (ok(distanceKm) && ok(paceS)) timeS = paceS * distanceKm;
  else if (ok(timeS) && ok(paceS)) distanceKm = timeS / paceS;
  else return null;
  if (!ok(distanceKm) || !ok(timeS) || !ok(paceS) || distanceKm > 1000 || timeS > 7 * 86_400) return null;
  // IR-07 (independent review, owner message 2026-12-21-15): the finish is always shown. Beyond PACE_MAX_ROWS whole
  // km: the first PACE_MAX_ROWS rows, then the finish, and the screen says "Showing the first 200 km".
  const whole = Math.floor(distanceKm + 1e-9);
  const splits: PaceResult['splits'] = [];
  for (let k = 1; k <= Math.min(whole, PACE_MAX_ROWS); k++) splits.push({ km: k, atS: Math.round(k * paceS) });
  const cut = whole > PACE_MAX_ROWS;
  // The finish row always shows the total time; less than half a metre over a whole km is that km's own row.
  const km = Math.max(0.001, Math.round(distanceKm * 1000) / 1000);
  if (!cut && km === whole) splits[whole - 1] = { km, atS: Math.round(timeS) };
  else splits.push({ km, atS: Math.round(timeS), finish: true });
  return { distanceKm, timeS: Math.round(timeS), paceS: Math.round(paceS), splits, shownKm: cut ? PACE_MAX_ROWS : null };
}

/** "25:00", "1:45:30" or "4:30" → seconds; null when it can't be read. */
export function parseClock(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}(:\d{1,2}){0,2}$/.test(t)) return null;
  const parts = t.split(':').map(Number);
  if (parts.slice(1).some((p) => p >= 60)) return null;
  const s = parts.reduce((acc, p) => acc * 60 + p, 0);
  return s > 0 ? s : null;
}

/**
 * Slice 6.16 spoken updates (on-device speech only). `voiceMark` says which distance mark (in metres) was just passed
 * between two readings, if any; `voiceText` is what the phone says: distance, time and average pace.
 */
export type VoiceEvery = 'off' | 'km' | 'half';
export function voiceMark(prevM: number, nowM: number, every: VoiceEvery): number | null {
  if (every === 'off' || !(nowM > prevM)) return null;
  const step = every === 'half' ? 500 : 1000;
  const mark = Math.floor(nowM / step) * step;
  return mark > 0 && mark > prevM ? mark : null;
}
function spokenDuration(s: number): string {
  const t = Math.max(0, Math.round(s));
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const sec = t % 60;
  const part = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return [h ? part(h, 'hour') : null, m || h ? part(m, 'minute') : null, part(sec, 'second')].filter(Boolean).join(' ');
}
export function voiceText(markM: number, movingS: number, avgPaceSPerKm: number | null): string {
  const km = markM / 1000;
  const dist = Number.isInteger(km) ? `${km} kilometre${km === 1 ? '' : 's'}` : `${km.toFixed(1)} kilometres`;
  const pace = avgPaceSPerKm && Number.isFinite(avgPaceSPerKm) ? ` Average pace ${spokenDuration(avgPaceSPerKm)} per kilometre.` : '';
  return `${dist}. Time ${spokenDuration(movingS)}.${pace}`;
}

export * from './coach';
export * from './voiceLines';
export * from './heat';

export * from './replay';

/** A closed ring of [lng, lat] about `metres` around a point: how sure the phone is of the position (map dot). */
export function accuracyRing(p: { lat: number; lng: number }, metres: number, corners = 48): [number, number][] {
  const dLat = metres / 111_195;
  const dLng = dLat / Math.max(0.01, Math.cos((p.lat * Math.PI) / 180));
  return Array.from({ length: corners + 1 }, (_, i) => {
    const a = ((i % corners) * 2 * Math.PI) / corners;
    return [p.lng + dLng * Math.cos(a), p.lat + dLat * Math.sin(a)];
  });
}
