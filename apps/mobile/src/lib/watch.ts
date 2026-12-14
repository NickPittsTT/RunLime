import { z } from 'zod';

const session = z.object({ start:z.number(),end:z.number(),metres:z.number().nonnegative(),
  type:z.enum(['run','walk']),samples:z.array(z.int().positive()) }).refine(s => s.end > s.start);
export function importWatch(raw: unknown, edges: unknown) {
  const bounds = z.array(z.number().positive()).min(1).parse(edges).sort((a,b) => a-b);
  const unique = new Set<string>();
  return z.array(session).parse(raw).filter(s => {
    const key = [s.start,s.end,s.type].join('/');
    if (unique.has(key)) return false;
    unique.add(key);
    return true;
  }).map(({ samples,...s }) => {
    const counts = Array<number>(bounds.length+1).fill(0);
    for (const bpm of samples) {
      const i = bounds.findIndex(n => bpm < n);
      const index = i < 0 ? bounds.length : i;
      counts[index] = counts[index]! + 1;
    }
    return { ...s, bands:counts.map((count,i) => ({
      label:i === 0 ? 'Under '+bounds[0] : i === bounds.length ? bounds[i-1]+'+' : bounds[i-1]+'–'+(bounds[i]!-1), count,
    })) };
  });
}
