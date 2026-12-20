import { z } from 'zod';
import { dateOf, day } from './calendar';
import { activity, limits, pace, predict, type Activity } from './performance';

const empty = () => ({ runs: 0, walks: 0, distanceM: 0, movingS: 0 });
type Totals = ReturnType<typeof empty>;
type RecordDay = z.output<typeof activity>;
const monday = (d: number) => d - ((d + 3) % 7 + 7) % 7;
const month = (d: number) => dateOf(d).slice(0, 7) + '-01';
function add(total: Totals, item: RecordDay) {
  if (item.type === 'run') total.runs++;
  else total.walks++;
  total.distanceM += item.distanceM;
  total.movingS += item.movingS;
}

function history(items: RecordDay[], today: number, weekly: boolean) {
  const period = weekly ? monday : (d: number) => day.parse(month(d));
  const buckets = new Map<number, Totals>();
  for (const item of items) {
    const start = period(item.date);
    const total = buckets.get(start) ?? empty();
    add(total, item);
    buckets.set(start, total);
  }
  const rows = [];
  let previous: Totals | undefined;
  // Jump 31 days from the first of each month, then reset to the first.
  for (let d = period(items[0]?.date ?? today); d <= today; d = weekly ? d + 7 : period(d + 31)) {
    const total = buckets.get(d) ?? empty();
    const change = previous ? {
      distanceM: total.distanceM - previous.distanceM,
      movingS: total.movingS - previous.movingS,
      activities: total.runs + total.walks - previous.runs - previous.walks,
    } : null;
    rows.push({ start: dateOf(d), ...total, change });
    previous = total;
  }
  return rows;
}

export function personalStats(runs: Activity[], today: string, settings?: z.input<typeof limits>) {
  const now = day.parse(today);
  const policy = limits.parse(settings);
  const items = z.array(activity).parse(runs)
    .filter(r => r.date <= now && r.speedStatus !== 'rejected' && Number.isFinite(pace(r)) && pace(r) >= policy.fastestSPerKm)
    .sort((a, b) => a.date - b.date);
  const weekly = history(items, now, true);
  const monthly = history(items, now, false);
  let current = 0;
  let longest = 0;
  for (const row of weekly) {
    if (row === weekly.at(-1) && !row.runs && !row.walks) break;
    current = row.runs + row.walks ? current + 1 : 0;
    longest = Math.max(longest, current);
  }

  const years = new Map<string, Totals & { longestM: number }>();
  for (const item of items) {
    const year = dateOf(item.date).slice(0, 4);
    const summary = years.get(year) ?? { ...empty(), longestM: 0 };
    add(summary, item);
    summary.longestM = Math.max(summary.longestM, item.distanceM);
    years.set(year, summary);
  }

  const paces = items.filter(r => r.type === 'run').map(pace).sort((a, b) => a - b);
  // Split observed whole-run paces into thirds. Equal paces stay together.
  const fast = paces[Math.ceil(paces.length / 3) - 1];
  const steady = paces[Math.ceil(2 * paces.length / 3) - 1];
  const zones = fast === undefined || steady === undefined ? [] : [
    { name: 'faster', upToSPerKm: fast, runs: paces.filter(p => p <= fast).length },
    { name: 'steady', upToSPerKm: steady, runs: paces.filter(p => p > fast && p <= steady).length },
    { name: 'slower', upToSPerKm: null, runs: paces.filter(p => p > steady).length },
  ];
  const predictions = [5000, 10000, 21100].map(distanceM => {
    let best: { seconds: number; sourceDate: string; sourceM: number } | null = null;
    for (const run of items) {
      const seconds = predict(run, now, distanceM, policy);
      if (seconds !== null && (!best || seconds < best.seconds)) {
        best = { seconds, sourceDate: dateOf(run.date), sourceM: run.distanceM };
      }
    }
    return { distanceM, estimate: best };
  });
  return { weekly, monthly, years: Object.fromEntries(years), streak: { current, longest }, zones, predictions };
}
