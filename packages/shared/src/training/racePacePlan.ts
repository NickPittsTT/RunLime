import { z } from 'zod';
import { distanceM } from '../location';
import { heatBandsSchema, heatGuide, slowedPace } from '../runs/heat';
import { day } from './calendar';
import { activity, limits, predict } from './performance';

const request = z.object({
  points: z.array(z.object({
    lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
    elevation: z.number().nullish(),
  })).min(2),
  targetS: z.number().positive().optional(),
  best: z.object({ run: activity, today: day }).optional(),
  heat: z.union([z.number().min(0).max(100), z.object({
    tempC: z.number(), dewPointC: z.number(), bands: heatBandsSchema.optional(),
  })]).optional(),
  limits,
}).refine(value => (value.targetS === undefined) !== (value.best === undefined));
export type RacePaceInput = z.input<typeof request>;

export function racePacePlan(input: RacePaceInput) {
  const { points, heat, targetS, best, limits: policy } = request.parse(input);
  const evenSplits = points.some(p => p.elevation == null);
  const chunks: { distanceM: number; weight: number }[] = [];
  let totalM = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    let length = distanceM(a.lat, a.lng, b.lat, b.lng);
    if (!length) continue;
    // Weight every segment, including climbs that descend again within a kilometre.
    const grade = evenSplits ? 0 : (b.elevation! - a.elevation!) / length;
    const factor = 1 + Math.max(-0.15, Math.min(0.3, grade * (grade > 0 ? 4 : 2)));
    totalM += length;
    while (length > 0) {
      let chunk = chunks.at(-1);
      if (!chunk || chunk.distanceM === 1000) {
        chunk = { distanceM: 0, weight: 0 };
        chunks.push(chunk);
      }
      const part = Math.min(length, 1000 - chunk.distanceM);
      chunk.distanceM += part;
      chunk.weight += part * factor;
      length -= part;
    }
  }
  // Great-circle round-off at an exact km must not create a phantom final split.
  if (chunks.length > 1 && chunks.at(-1)!.distanceM < 1e-6) {
    const tail = chunks.pop()!;
    chunks.at(-1)!.distanceM += tail.distanceM;
    chunks.at(-1)!.weight += tail.weight;
  }
  if (totalM < 1) throw new RangeError('Course too short');
  const base = best ? predict(best.run, best.today, totalM, policy) : targetS!;
  const floor = totalM * policy.fastestSPerKm / 1000;
  if (base === null || base + 1e-9 < floor) throw new RangeError('Check the target or tracked best');
  const guide = typeof heat === 'object' ? heatGuide(heat.tempC, heat.dewPointC, heat.bands) : null;
  const heatPct = guide ? (guide.band.minPct + guide.band.maxPct) / 2 : Number(heat ?? 0);
  const totalS = heatPct ? Math.max(base, slowedPace(base, heatPct)) : base;
  if (!Number.isFinite(totalS)) throw new RangeError('Check the finish time');
  const weight = chunks.reduce((sum, s) => sum + s.weight, 0);
  // Distribute only spare seconds so a downhill target cannot breach the speed floor.
  let atS = 0;
  const splits = chunks.map((chunk, i) => {
    const seconds = i === chunks.length - 1 ? totalS - atS :
      chunk.distanceM * policy.fastestSPerKm / 1000 + (totalS - floor) * (chunk.weight / weight);
    atS += seconds;
    return { distanceM: chunk.distanceM, seconds, atS, paceSPerKm: seconds * 1000 / chunk.distanceM };
  });
  return { splits, baseS:base, totalS, totalM, evenSplits, heatPct, guide };
}
