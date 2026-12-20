import { z } from 'zod';
import { dateOf, day } from '../calendar';
import { limits, predict } from '../performance';
import { personalStats as aggregate } from '../stats';
import { comparable, evidence, ratio, type Effort } from './estimates';

export function personalStats(runs: Effort[], today: string, settings?: z.input<typeof limits>, maxRatio?: number) {
  const now = day.parse(today);
  const policy = limits.parse(settings);
  const bound = ratio.parse(maxRatio);
  const records = z.array(evidence).parse(runs);
  const { weekly, monthly, years, zones, streak, predictions: targets } = aggregate(runs, today, settings);
  const predictions = targets.map(({ distanceM }) => {
    let estimate: { seconds: number; sourceDate: string; sourceM: number } | null = null;
    for (const run of records) {
      if (!comparable(run, distanceM, bound)) continue;
      const seconds = predict(run, now, distanceM, policy);
      if (seconds !== null && (!estimate || seconds < estimate.seconds)) {
        estimate = { seconds, sourceDate: dateOf(run.date), sourceM: run.distanceM };
      }
    }
    return { distanceM, estimate };
  });
  const runCount = zones.reduce((n, band) => n + band.runs, 0);
  const paceBands = runCount < 3 ? [] : zones;
  return { weekly, monthly, years, predictions, runCount, paceBands,
    streak: { throughCurrentWeek: streak.current, activeThisWeek: Boolean(weekly.at(-1)?.runs || weekly.at(-1)?.walks), longest: streak.longest } };
}
