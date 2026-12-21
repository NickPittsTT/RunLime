import { distanceM } from '../location';
import { splitRoute } from './index';

/** Owner message 2026-12-21-07: the route replay after a run or walk. Pure maths; the phone draws it from the saved route. */
export type LngLatPair = [number, number];
export interface ReplayPlan {
  /** One per recorded stretch: pauses and recording gaps are never drawn as if they were run (IR-04). */
  legs: { points: LngLatPair[]; at: number[] }[];
  /** Metres along the drawn line, gaps not counted. */
  total: number;
  ms: number;
  zoom: number;
}
export interface ReplayFrame {
  lines: LngLatPair[][];
  head: LngLatPair;
  bearing: number;
  done: number;
}
/** Enough for a smooth line; keeps low-end phones quick on long routes. */
export const REPLAY_MAX_POINTS = 600;

const gap = (a: LngLatPair, b: LngLatPair) => distanceM(a[1], a[0], b[1], b[0]);

export function replayPlan(route: LngLatPair[], breaks?: number[] | null): ReplayPlan | null {
  const step = Math.max(1, Math.ceil(route.length / REPLAY_MAX_POINTS));
  let total = 0;
  const legs: ReplayPlan['legs'] = [];
  for (const seg of splitRoute(route, breaks)) {
    const points = seg.filter((_, i) => i % step === 0 || i === seg.length - 1);
    if (points.length < 2) continue;
    const at = [total];
    for (let i = 1; i < points.length; i++) at.push((total += gap(points[i - 1]!, points[i]!)));
    legs.push({ points, at });
  }
  if (total < 20) return null; // standing still: nothing to replay
  const km = total / 1000;
  return { legs, total, ms: Math.round(Math.min(30_000, 12_000 + 1500 * km)), zoom: Math.max(14.5, 16.5 - Math.max(0, Math.log2(km / 3)) * 0.5) };
}

function pointAt(leg: ReplayPlan['legs'][number], d: number): { p: LngLatPair; i: number } {
  let i = 1;
  while (i < leg.at.length - 1 && leg.at[i]! < d) i++;
  const from = leg.at[i - 1]!;
  const length = leg.at[i]! - from;
  const f = length > 0 ? Math.min(1, Math.max(0, (d - from) / length)) : 1;
  const [a, b] = [leg.points[i - 1]!, leg.points[i]!];
  return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], i };
}

function bearingOf(a: LngLatPair, b: LngLatPair): number {
  const x = (b[0] - a[0]) * Math.cos((((a[1] + b[1]) / 2) * Math.PI) / 180);
  return ((Math.atan2(x, b[1] - a[1]) * 180) / Math.PI + 360) % 360;
}

/** What to draw at `t` (0 to 1). The camera looks along about 80 m of route, so GPS wobble does not shake it. */
export function replayFrame(plan: ReplayPlan, t: number): ReplayFrame {
  const done = Math.min(1, Math.max(0, t)) * plan.total;
  const n = plan.legs.findIndex((l) => done <= l.at.at(-1)!);
  const k = n < 0 ? plan.legs.length - 1 : n;
  const leg = plan.legs[k]!;
  const { p: head, i } = pointAt(leg, done);
  const back = pointAt(leg, Math.max(leg.at[0]!, done - 40)).p;
  const ahead = pointAt(leg, Math.min(leg.at.at(-1)!, done + 40)).p;
  return { lines: [...plan.legs.slice(0, k).map((l) => l.points), [...leg.points.slice(0, i), head]], head, bearing: bearingOf(back, ahead), done };
}

/** Turns the camera a little at a time, always the short way round. */
export function turnTowards(from: number, to: number, share = 0.12): number {
  const d = ((to - from + 540) % 360) - 180;
  return (from + d * share + 360) % 360;
}
