import { z } from 'zod';

const session = z.object({ start:z.number(),end:z.number(),metres:z.number().nonnegative(),
  type:z.enum(['run','walk']),samples:z.array(z.int().positive()) }).refine(s => s.end > s.start);
export function importWatch(raw: unknown, edges: unknown) {
  const bounds = z.array(z.int().positive()).min(1)
    .refine(values => values.every((v,i) => !i || v>values[i-1]!)).parse(edges);
  // Prefer the longest complete session in an overlap. Never merge readings across sources.
  const chosen: z.infer<typeof session>[] = [];
  return z.array(session).parse(raw).sort((a,b) =>
    (b.end-b.start)-(a.end-a.start) || b.samples.length-a.samples.length || b.metres-a.metres
  ).filter(s => {
    if (chosen.some(r => r.start<s.end && r.end>s.start)) return false;
    chosen.push(s);
    return true;
  }).sort((a,b) => b.start-a.start).map(({ samples,...s }) => {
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
