import { describe, expect, it } from 'vitest';
import { approximate, DEFAULT_HEAT_BANDS, heatBandsSchema, heatGuide, HEAT_PLACES, openMeteoCurrentSchema, openMeteoUrl, slowedPace } from '../src/runs';

describe('heat guide (6.15)', () => {
  it('a typical Trinidad morning (28 °C, dew point 23 °C) needs a noticeably slower pace', () => {
    const g = heatGuide(28, 23);
    expect(g.sumF).toBe(156);
    expect(g.band).toMatchObject({ minPct: 6, maxPct: 8 });
    expect(g.level).toBe('high');
    expect(g.hydration).toMatch(/carry water/);
  });
  it('cool and dry: no change', () => {
    expect(heatGuide(10, 0).level).toBe('none');
  });
  it('very hot and humid: hard running not advised', () => {
    const g = heatGuide(34, 27);
    expect(g.level).toBe('very_high');
    expect(g.band.hardRunning).toBe(false);
  });
  it('bands from the setting are used in order, whatever order they are stored in', () => {
    const custom = heatBandsSchema.parse([{ upTo: 999, minPct: 5, maxPct: 5 }, { upTo: 120, minPct: 0, maxPct: 0 }]);
    expect(heatGuide(20, 10, custom).band.maxPct).toBe(0);
    expect(heatGuide(30, 25, custom).band.maxPct).toBe(5);
    expect(heatBandsSchema.safeParse(DEFAULT_HEAT_BANDS).success).toBe(true);
  });
  it('slowed pace: 5:00 /km at 8% is 5:24 /km', () => {
    expect(slowedPace(300, 8)).toBe(324);
  });
  it('only an approximate position is ever sent (0.1°, about 11 km), and no key', () => {
    expect(approximate(10.65432)).toBe(10.7);
    const url = openMeteoUrl(10.65432, -61.51789);
    expect(url).toContain('latitude=10.7');
    expect(url).toContain('longitude=-61.5');
    expect(url).not.toMatch(/key|apikey|10\.65/i);
    for (const p of HEAT_PLACES) expect(approximate(p.lat)).toBe(p.lat);
  });
  it('reads the weather reply', () => {
    expect(openMeteoCurrentSchema.safeParse({ current: { time: '2026-12-14T06:00', temperature_2m: 27.1, relative_humidity_2m: 84, dew_point_2m: 24.2 } }).success).toBe(true);
    expect(openMeteoCurrentSchema.safeParse({ current: { time: 'x' } }).success).toBe(false);
  });
});
