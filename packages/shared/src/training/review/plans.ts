import { z } from 'zod';
import { limits } from '../performance';
import { dateOf, day } from '../calendar';
import { generatePlan as schedule, type PlanInput, type Session } from '../plans';

function load(week: Session[]) {
  return week.reduce((sum, s) => sum + (s.type === 'race' ? 0 : s.durationS), 0);
}

function easy(date: string, durationS: number): Session {
  return { date, type: durationS ? 'easy' : 'rest', durationS };
}

/** Keep the race-aligned calendar. A short opening is a fraction of a baseline week. */
export function generatePlan(input: PlanInput) {
  const plan = schedule(input);
  const first = plan.weeks[0]!;
  const partial = first.length < 7 && plan.weeks.length > 1;
  const recentS = input.recent && Math.floor(input.recent.weeklyMinutes * 60);
  const needsBaseline = recentS !== undefined && recentS < input.runsPerWeek;
  const firstBlock = partial ? 1 : 0;
  const taperOnly = firstBlock === plan.weeks.length - 1;
  const scheduled = load(plan.weeks[firstBlock]!) / (taperOnly ? plan.settings.taper : 1);
  const baselineS = needsBaseline ? 0 : Math.min(recentS ?? Infinity, scheduled);
  if (needsBaseline) {
    plan.weeks = plan.weeks.map(week => week.map(s => s.type === 'race' ? s : easy(s.date, 0)));
  } else if (partial) {
    // Leave the last day free before the next block. A one-day lead-in is rest.
    const count = Math.min(first.length - 1, Math.ceil(first.length * input.runsPerWeek / 7));
    const seconds = count ? Math.floor(baselineS * first.length / (7 * count)) : 0;
    const slots = new Set(Array.from({ length: count }, (_, i) => Math.floor(i * (first.length - 1) / count)));
    plan.weeks[0] = first.map((s, i) => easy(s.date, slots.has(i) ? seconds : 0));
  }
  // Cap the first full block as well, including when rounding tiny targets.
  const original = { ...plan, baselineS, needsBaseline };
  return adaptPlan(original, [], input.today);
}

type Plan = ReturnType<typeof schedule> & { baselineS: number; needsBaseline: boolean };

const recording = z.object({
  id:z.string().trim().min(1), date:z.iso.datetime({offset:true}), endedAt:z.iso.datetime({offset:true}),
  type:z.literal('run'), distanceM:z.number().positive(), movingS:z.int().positive().nullish(),
  elapsedS:z.int().positive(), speedStatus:z.enum(['approved','counted','review','excluded']).optional(),
});
export type Recording = z.input<typeof recording>;
type Entry = { id:string; date:string; startedAt:string; seconds:number|null };
type Outcome = { status:'upcoming'|'missed'|'unknown'|'partial'|'complete'|'rest';
  actualS:number|null; targetS:number; recordedDate?:string };

function recordedRuns(records:Recording[], start:string, race:string, today:string) {
  let uncertain = false;
  const fastest = limits.parse(undefined).fastestSPerKm;
  const entries = new Map<string,Entry>();
  const ids = new Map<string,z.output<typeof recording>>();
  const conflicts = new Set<string>();
  for (const raw of records) {
    const result = recording.safeParse(raw);
    if (!result.success) { uncertain=true; continue; }
    const r = result.data;
    const prior = ids.get(r.id);
    if (prior && (prior.date!==r.date || prior.endedAt!==r.endedAt || prior.movingS!==r.movingS ||
      prior.distanceM!==r.distanceM || prior.elapsedS!==r.elapsedS || prior.speedStatus!==r.speedStatus)) conflicts.add(r.id);
    ids.set(r.id,r);
  }
  // Keep one recording per interval, independent of server/local arrival order.
  const ordered = [...ids.values()].sort((a,b) => Date.parse(a.date)-Date.parse(b.date) || (a.id<b.id ? -1 : 1));
  let end = -Infinity;
  for (const r of ordered) {
    const date = dateOf(day.parse(r.date));
    const from = Date.parse(r.date);
    const to = Date.parse(r.endedAt);
    if (date<start || date>=race || date>today) continue;
    if (conflicts.has(r.id) || from<end || r.speedStatus==='excluded' || r.speedStatus==='review' ||
      dateOf(day.parse(r.endedAt))>today || Math.round((to-from)/1000)<r.elapsedS) { uncertain=true; continue; }
    if (r.movingS != null && (r.movingS>r.elapsedS || r.movingS*1000/r.distanceM < fastest)) { uncertain=true; continue; }
    entries.set(r.id,{id:r.id,date,startedAt:r.date,seconds:r.movingS ?? null});
    end=to;
  }
  return { entries,uncertain };
}

/** Replay the original plan. Only an explicit, one-to-one link marks a slot attempted.
 * All eligible running time consumes budget on its actual TT date, including moved runs. */
export function adaptPlan(plan:Plan, records:Recording[], today:string,
  links:Record<string,string>={}, incomplete=false) {
  const now = dateOf(day.parse(today));
  const {entries:runs,uncertain} = recordedRuns(records,plan.weeks[0]![0]!.date,plan.weeks.at(-1)!.at(-1)!.date,now);
  const linked = new Set<string>();
  const byDate = new Map<string,string>();
  for (const s of plan.weeks.flat()) {
    const id = links[s.date];
    if (s.type==='race' || s.type==='rest' || !id || linked.has(id)) continue;
    linked.add(id);
    byDate.set(s.date,id);
  }
  const outcomes:Record<string,Outcome> = {};
  const loads:{ actualS:number; offPlanS:number; unknown:boolean }[] = [];
  let budget = plan.baselineS;
  let restarting = false;
  const weeks = plan.weeks.map((week,index) => {
    const observed = [...runs.values()].filter(r => r.date>=week[0]!.date && r.date<=week.at(-1)!.date);
    const actualS = observed.reduce((n,r) => n+(r.seconds ?? 0),0);
    const offPlanS = observed.reduce((n,r) => n+(linked.has(r.id) ? 0 : r.seconds ?? 0),0);
    const unknown = incomplete || uncertain || observed.some(r => r.seconds===null) ||
      week.some(s => byDate.has(s.date) && !runs.has(byDate.get(s.date)!));
    loads.push({actualS,offPlanS,unknown});
    const planned = load(week);
    if (!planned) return week.slice();
    const partial = index===0 && week.length<7 && plan.weeks.length>1;
    const final = index===plan.weeks.length-1;
    const cap = Math.min(planned,final ? Math.floor(budget*plan.settings.taper) : budget);
    const target = (s:Session) => s.type==='race' ? 0 : Math.floor(s.durationS*cap/planned);
    const pending = (s:Session) => s.date>=now && !byDate.has(s.date) && !observed.some(r=>r.date===s.date);
    const remaining = week.reduce((n,s) => n+(pending(s) ? target(s) : 0),0);
    const scale = remaining ? Math.min(1,Math.max(0,cap-actualS)/remaining) : 0;
    let futureS = 0;
    const result = week.map((s):Session => {
      if (s.type==='rest' || s.type==='race') return s;
      const id = byDate.get(s.date);
      const r = id ? runs.get(id) : undefined;
      const actual = r?.seconds ?? null;
      const seconds = pending(s) ? Math.floor(target(s)*scale) : target(s);
      const status = id ? actual===null ? 'unknown' : actual<seconds ? 'partial' : 'complete'
        : s.date<now ? incomplete ? 'unknown' : 'missed'
        : pending(s) && seconds>0 ? 'upcoming' : 'rest';
      outcomes[s.date]={status,actualS:actual,targetS:seconds,recordedDate:r?.date};
      if (status==='upcoming') futureS+=seconds;
      if (status==='rest') return easy(s.date,0);
      return s.date<now || seconds===s.durationS ? s : easy(s.date,seconds);
    });
    // Future slots are projections only. Excess load cannot raise the next week's ceiling.
    const projected = Math.min(cap,actualS+futureS);
    if (!projected) {
      if (!restarting) budget=Math.floor(budget*plan.settings.restart);
      restarting=true;
    } else {
      const growth = unknown || index===plan.weeks.length-2 ? 0 : plan.settings.growth;
      budget = partial ? Math.floor(plan.baselineS*projected/planned) : Math.floor(projected*(1+growth));
      restarting=false;
    }
    return result;
  });
  return { ...plan,weeks,outcomes,loads,recordings:[...runs.values()] };
}
