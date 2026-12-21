import { displayLines } from '../src/lib/routeDisplay';

// IR-04 (owner message 2026-12-21-15): the live map keeps the line breaks after a pause or a gap while thinning.
const line = (n: number, lat0: number) => Array.from({ length: n }, (_, i) => ({ lat: lat0 + i * 0.0002, lng: -61.5 }));

describe('IR-04: live map lines', () => {
  it('each segment is thinned on its own and the break moves to the thinned index', () => {
    const pts = [...line(600, 10.6), ...line(600, 10.8)];
    const out = displayLines(pts, [600], 8, 400);
    expect(out.breaks).toHaveLength(1);
    expect(out.route.length).toBeLessThanOrEqual(402);
    const b = out.breaks[0]!;
    expect(out.route[b - 1]![1]).toBeCloseTo(10.6 + 599 * 0.0002, 6); // first line ends at its last point
    expect(out.route[b]![1]).toBeCloseTo(10.8, 6); // second line starts at its first point
  });
  it('no breaks: one line, as before', () => {
    expect(displayLines(line(10, 10.6), null).breaks).toEqual([]);
  });
});
