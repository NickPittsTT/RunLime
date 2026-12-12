/**
 * Route for the live map (message 2026-12-12-03): long runs must not slow the Running screen down. Keeps a point only
 * when it is at least `minStepM` from the last kept one, then thins evenly to at most `maxPoints`; the last point is
 * always kept so the line reaches the runner. Display only: the saved run keeps every point.
 */
export function displayRoute(points: { lat: number; lng: number }[], minStepM = 8, maxPoints = 400): [number, number][] {
  const kept: { lat: number; lng: number }[] = [];
  for (const p of points) {
    const last = kept[kept.length - 1];
    if (!last || approxMetres(last, p) >= minStepM) kept.push(p);
  }
  const lastPoint = points[points.length - 1];
  if (lastPoint && kept[kept.length - 1] !== lastPoint) kept.push(lastPoint);
  let out = kept;
  if (kept.length > maxPoints) {
    const stride = Math.ceil(kept.length / maxPoints);
    out = kept.filter((_, i) => i % stride === 0);
    if (out[out.length - 1] !== kept[kept.length - 1]) out.push(kept[kept.length - 1]!);
  }
  return out.map((p) => [p.lng, p.lat]);
}

function approxMetres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const x = ((b.lng - a.lng) * Math.PI) / 180 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const y = ((b.lat - a.lat) * Math.PI) / 180;
  return Math.sqrt(x * x + y * y) * 6_371_000;
}
