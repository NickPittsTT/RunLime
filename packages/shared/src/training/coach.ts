import { z } from 'zod';
import { dateOf, day } from './calendar';

// Review fixtures only. No pilot activation or automatic increases.
export const coachVersion = 'habits-draft-2';
// The largest examples in the trainer pack. These bound synthetic review, not exercise safety.
export const reviewLimits = { weekly:60, outing:25 } as const;
export const coachProfile = z.strictObject({
  goal: z.enum(['consistency','maintenance']),
  activity: z.enum(['walk','run']),
  baselineMinutes: z.int().min(0).max(reviewLimits.weekly),
  availableMinutes: z.int().positive().max(reviewLimits.outing),
  days: z.array(z.int().min(0).max(6)).min(1).max(7),
  previousSundayRested:z.boolean().optional(),
  difficulty: z.enum(['easy','manageable','hard']).optional(),
}).refine(p => p.goal !== 'consistency' || p.activity === 'walk');
export type CoachProfile = z.infer<typeof coachProfile>;
const outing = z.object({
  id:z.string().trim().min(1), user_id:z.string().min(1),
  started_at:z.iso.datetime({offset:true}), ended_at:z.iso.datetime({offset:true}),
  activity_type:z.enum(['walk','run']), moving_seconds:z.int().positive(),
  elapsed_seconds:z.int().positive(), speed_status:z.enum(['counted','approved']),
});
export type CoachSource = { owner:string; complete:boolean; rows:unknown[] };
export type CoachEdit = { from:string; action:'move'; to:string } | { from:string; action:'skip'|'shorten' };
type Input = {
  now:string; owner:string; profile:CoachProfile; raceActive:boolean; paused:boolean;
  useHistory:boolean; source?:CoachSource; edits?:CoachEdit[];
};
export function coachMonday(now:string) {
  const today = day.parse(now);
  return today - ((today + 3) % 7 + 7) % 7;
}

// Recompute from the latest snapshot. Never retain credit for a deleted row.
function evidence(input:Input, monday:number) {
  const source = input.useHistory ? input.source : undefined;
  if (!source || !input.owner || source.owner !== input.owner || !source.complete) return;
  const unique = new Map<string,z.infer<typeof outing>>();
  for (const raw of source.rows) {
    const parsed = outing.safeParse(raw);
    if (!parsed.success) return;
    const r = parsed.data;
    const end = Date.parse(r.ended_at);
    if (r.user_id !== input.owner || end > Date.parse(input.now) ||
        r.moving_seconds > r.elapsed_seconds ||
        Math.round((end-Date.parse(r.started_at))/1000) < r.elapsed_seconds) return;
    const prior = unique.get(r.id);
    if (prior && JSON.stringify(prior) !== JSON.stringify(r)) return;
    unique.set(r.id,r);
  }
  const byDay = new Map<number,{walk:number;run:number}>();
  let lastEnd = -Infinity;
  const occupied = new Set<number>();
  for (const r of [...unique.values()].sort((a,b)=>Date.parse(a.started_at)-Date.parse(b.started_at))) {
    if (Date.parse(r.started_at) < lastEnd) return;
    lastEnd = Date.parse(r.ended_at);
    const d = day.parse(r.started_at);
    if (d < monday-7) continue;
    const seconds = byDay.get(d) ?? { walk:0,run:0 };
    seconds[r.activity_type] += r.moving_seconds;
    byDay.set(d,seconds);
    for (let i=d; i<=day.parse(r.ended_at); i++) occupied.add(i);
  }
  return { byDay, occupied };
}

export function coachWeek(input:Input) {
  const p = coachProfile.parse(input.profile);
  const today = day.parse(z.iso.datetime({offset:true}).parse(input.now));
  const monday = coachMonday(input.now);
  const days = Array.from({length:7},(_,i)=>monday+i);
  const blocked = !input.owner || input.raceActive || input.paused;
  const history = blocked ? undefined : evidence(input,monday);
  const uncertain = input.useHistory && !history;
  const totals = { walk:0,run:0,activeDays:0 };
  let previous = 0;
  for (const [d,s] of history?.byDay ?? []) {
    if (d < monday) previous += s[p.activity];
    else {
      totals.walk += s.walk;
      totals.run += s.run;
      if (s[p.activity]) totals.activeDays++;
    }
  }
  const reasons:string[] = [];
  let budget = p.baselineMinutes*60;
  if (blocked || uncertain) {
    budget = 0;
    reasons.push(input.raceActive ? 'Your race plan takes priority.' : blocked ? 'Suggestions paused.' :
      'History is incomplete or conflicting. Check your outings or choose manual planning.');
  } else {
    reasons.push('Choose only comfortable activity. Leave a rest day between outings.');
    if (history && previous < budget) {
      budget = previous;
      reasons.push('Last week’s recorded time limits this week. After a break, review your baseline.');
    }
    if (p.difficulty === 'hard') {
      budget = Math.floor(budget/2);
      reasons.push('You found it hard. Preview a lighter week or pause.');
    }
    if (!budget) reasons.push('Review your routine before planning activity.');
  }
  // Allocate before removing past slots. Missed time never increases later sessions.
  const slots = new Map<number,number>();
  for (const d of days) {
    if (p.days.includes(d-monday) && !slots.has(d-1)) slots.set(d,0);
  }
  const minutes = Math.min(p.availableMinutes,Math.floor(budget/60/slots.size));
  for (const d of slots.keys()) slots.set(d,minutes);
  // Missing records cannot certify rest. The same check applies to a moved outing.
  const holdMonday = p.previousSundayRested!==true || !!history?.occupied.has(monday-1);
  if (holdMonday && today===monday && !blocked && !uncertain)
    reasons.push('Monday is reserved for rest unless last Sunday was a rest day.');
  const free = (d:number) => !(d===monday && holdMonday) &&
    ![d-1,d,d+1].some(i=>history?.occupied.has(i));
  // Cap each future slot before edits. Skipping cannot increase a later outing.
  let remaining = Math.max(0,Math.floor((budget-totals.run-totals.walk)/60));
  for (const d of slots.keys()) {
    if (d<today || !free(d)) continue;
    const reserved = Math.min(remaining,minutes);
    slots.set(d,reserved);
    remaining -= reserved;
  }
  const skipped = new Set<number>();
  for (const edit of input.edits ?? []) {
    const d = day.parse(z.iso.date().parse(edit.from));
    const amount = slots.get(d);
    if (!amount || d<today || !free(d)) continue;
    if (edit.action==='move') {
      const to = day.parse(z.iso.date().parse(edit.to));
      if (!days.includes(to) || to<today || !free(to) || skipped.has(to) ||
          [...slots.keys()].some(i=>i!==d && Math.abs(i-to)<2)) continue;
      slots.delete(d);
      slots.set(to,amount);
    } else if (edit.action==='skip') {
      skipped.add(d);
      slots.delete(d);
    } else if (amount>1) slots.set(d,Math.floor(amount/2));
  }
  if (totals.walk+totals.run) reasons.push('All recorded time reduces the remaining budget. Only matching activity counts towards your goal.');
  const week = days.map(d=>{
    const target = slots.get(d) ?? 0;
    const actual = history?.byDay.get(d)?.[p.activity] ?? 0;
    const planned = d>=today && free(d) ? target : 0;
    const status = blocked ? 'paused' : uncertain ? 'unknown' : skipped.has(d) ? 'skipped' :
      actual ? !target ? 'additional' : actual<target*60 ? 'partial' : 'complete' :
      !target ? 'rest' : d<today ? history ? 'unrecorded' : 'unknown' : planned ? 'planned' : 'rest';
    return { date:dateOf(d),status,minutes:planned,actualSeconds:history ? actual : null };
  });
  return { version:coachVersion,week,reasons,totals:history ? totals : null };
}
