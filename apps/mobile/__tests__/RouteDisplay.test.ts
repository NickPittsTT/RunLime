// Message 2026-12-12-03: the live map gets a simplified line so long runs keep the Running screen responsive.
import { displayRoute } from '@/lib/routeDisplay';

const line = (n: number, stepM: number) => Array.from({ length: n }, (_, i) => ({ lat: 10.65 + (i * stepM) / 111_195, lng: -61.5 }));

describe('displayRoute', () => {
  it('drops points closer than 8 m and always keeps the last point', () => {
    const out = displayRoute(line(101, 4)); // 400 m in 4 m steps
    expect(out.length).toBeGreaterThanOrEqual(34); // about one point per 8 m (101 fixes → 34–51)
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out[out.length - 1]).toEqual([-61.5, 10.65 + 400 / 111_195]);
  });

  it('a 2-hour run (7200 fixes) is thinned to at most about 400 points', () => {
    const out = displayRoute(line(7200, 4));
    expect(out.length).toBeLessThanOrEqual(401);
    expect(out[0]).toEqual([-61.5, 10.65]);
    expect(out[out.length - 1]![1]).toBeCloseTo(10.65 + (7199 * 4) / 111_195, 8);
  });

  it('empty and single-point routes', () => {
    expect(displayRoute([])).toEqual([]);
    expect(displayRoute([{ lat: 1, lng: 2 }])).toEqual([[2, 1]]);
  });
});
