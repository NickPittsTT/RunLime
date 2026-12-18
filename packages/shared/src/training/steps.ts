import { z } from 'zod';
import { day, dateOf } from './calendar';

export const stepGoal = z.int().positive();
const aggregate = z.strictObject({ date:z.iso.date(), count:z.int().nonnegative().nullable() });
export type StepDay = z.infer<typeof aggregate>;

export function stepWindow(now: string, days: number) {
  const today = day.parse(now);
  // The platform's ordinary read permission covers the preceding 30 days.
  return Array.from({ length:z.int().min(1).max(30).parse(days) }, (_,i) => dateOf(today-i));
}

export function stepHistory(raw: unknown, dates: string[], now: string) {
  const rows = new Map<string,number|null>();
  for (const {date,count} of z.array(aggregate).parse(raw)) {
    if (!dates.includes(date) || (rows.has(date) && rows.get(date) !== count)) {
      throw new Error('Expected one platform aggregate per day');
    }
    rows.set(date,count);
  }
  const daily = dates.map(date => ({ date,count:rows.get(date) ?? null }));
  const today = dateOf(day.parse(now));
  function group(month: boolean) {
    const groups = new Map<string,{ count:number|null; available:number; expected:number }>();
    for (const {date,count} of daily) {
      const d = day.parse(date);
      const key = month ? date.slice(0,7) : dateOf(d-((d+3)%7+7)%7);
      const expected = month ? new Date(Date.parse(key+'-01')+32*86400000) : null;
      const size = expected ? new Date(Date.UTC(expected.getUTCFullYear(),expected.getUTCMonth(),0)).getUTCDate() : 7;
      const item = groups.get(key) ?? { count:null, available:0, expected:size };
      if (count !== null) {
        item.count = z.int().nonnegative().parse((item.count ?? 0)+count);
        item.available++;
      }
      groups.set(key,item);
    }
    return Array.from(groups,([date,g]) => ({ date,count:g.count,
      partial:g.available !== g.expected || (month ? today.startsWith(date) : day.parse(today)-day.parse(date)<7) }));
  }
  return { daily, weekly:group(false), monthly:group(true), stale:dates[0] !== today };
}

export function stepProgress(total:number, goal:number) {
  const n = z.int().nonnegative().parse(total);
  const target = stepGoal.parse(goal);
  return { remaining:Math.max(0,target-n), percent:Math.min(100,Math.floor(n/target*100)) };
}
