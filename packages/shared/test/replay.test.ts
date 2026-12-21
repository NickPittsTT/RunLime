import { describe, expect, it } from 'vitest';
import { REPLAY_MAX_POINTS, replayFrame, replayPlan, turnTowards, type LngLatPair } from '../src/runs';

const east = (n: number, from = -61.5, lat = 10.65): LngLatPair[] => Array.from({ length: n }, (_, i) => [from + i * 0.0005, lat]); // about 55 m apart
describe('route replay (21-07)', () => {
  it('starts at the start, ends with the whole route', () => {
    const plan = replayPlan(east(21))!;
    expect(plan.total).toBeGreaterThan(1080);
    expect(plan.total).toBeLessThan(1105);
    expect(replayFrame(plan, 0).head).toEqual([-61.5, 10.65]);
    const half = replayFrame(plan, 0.5);
    expect(half.head[0]).toBeCloseTo(-61.495, 5);
    expect(half.done).toBeCloseTo(plan.total / 2, 3);
    expect(half.bearing).toBeCloseTo(90, 1);
    const end = replayFrame(plan, 1);
    expect(end.lines[0]!.at(-1)![0]).toBeCloseTo(-61.49, 6);
    expect(replayFrame(plan, 7).done).toBe(plan.total);
  });
  it('a pause or recording gap is never drawn or counted', () => {
    const plan = replayPlan([...east(11), ...east(11, -61.4)], [11])!;
    expect(plan.total).toBeLessThan(1105);
    const after = replayFrame(plan, 0.75);
    expect(after.lines).toHaveLength(2);
    expect(after.lines[0]!.at(-1)![0]).toBeCloseTo(-61.495, 6);
    expect(after.lines[1]![0]).toEqual([-61.4, 10.65]);
  });
  it('12 to 30 seconds; long routes use fewer points and a wider view', () => {
    const short = replayPlan(east(3))!;
    const long = replayPlan(east(5000))!;
    expect(short.ms).toBeGreaterThanOrEqual(12_000);
    expect(short.zoom).toBe(16.5);
    expect(long.ms).toBe(30_000);
    expect(long.zoom).toBeGreaterThanOrEqual(14.5);
    expect(long.zoom).toBeLessThan(16);
    expect(long.legs[0]!.points.length).toBeLessThanOrEqual(REPLAY_MAX_POINTS + 1);
    expect(long.legs[0]!.points.at(-1)).toEqual(east(5000).at(-1));
  });
  it('no replay without movement', () => {
    for (const r of [[], east(1), [[-61.5, 10.65], [-61.5, 10.65]] as LngLatPair[]]) expect(replayPlan(r)).toBeNull();
  });
  it('repeated points and a bad break never give NaN', () => {
    const plan = replayPlan([[-61.5, 10.65], [-61.5, 10.65], ...east(5), [-61.498, 10.65]], [0, 99, -1])!;
    for (let t = 0; t <= 1; t += 0.05) {
      const f = replayFrame(plan, t);
      expect([...f.head, f.bearing, f.done].every(Number.isFinite)).toBe(true);
    }
  });
  it('turns the short way round north', () => {
    expect(turnTowards(350, 10, 0.5)).toBeCloseTo(0, 6);
    expect(turnTowards(10, 350, 0.5)).toBeCloseTo(0, 6);
    expect(turnTowards(90, 90)).toBe(90);
  });
});
