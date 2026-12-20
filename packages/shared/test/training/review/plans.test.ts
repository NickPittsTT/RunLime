import { expect, it } from 'vitest';
import { adaptPlan, generatePlan } from '../../../src/training/review/plans';
import type { Session } from '../../../src/training/plans';

const input = { today: '2024-03-02', raceDate: '2024-03-31', distanceKm: 5,
  level: 'beginner', runsPerWeek: 2, recent: { weeklyMinutes: 14 } } as const;
function run(id:string,date:string,seconds:number) {
  return {id,date,endedAt:new Date(Date.parse(date)+seconds*1000).toISOString(),
    type:'run' as const,movingS:seconds,elapsedS:seconds,distanceM:seconds*2};
}
const load = (week: Session[]) => week.reduce((n, s) => n + (s.type === 'race' ? 0 : s.durationS), 0);

it.each([2, 3, 4, 5])('CX-01 respects all seven starts at %i outings per week', runsPerWeek => {
  for (let d = 1; d <= 7; d++) {
    const today = '2024-03-0' + d;
    const plan = generatePlan({ ...input, today, runsPerWeek });
    const [first, full] = plan.weeks;
    expect(first![0]!.date).toBe(today);
    expect(load(first!)).toBeLessThanOrEqual(840 * first!.length / 7);
    if (first!.length > 1) expect(load(first!)).toBeGreaterThan(0);
    if (first!.length < 7) {
      expect(first!.at(-1)?.type).toBe('rest');
      expect(load(full!)).toBeLessThanOrEqual(840);
      const missed = adaptPlan(plan, [], full![0]!.date);
      if (first!.length > 1) expect(load(missed.weeks[1]!)).toBeLessThanOrEqual(588);
    }
    for (let i = 2; i < plan.weeks.length; i++) {
      expect(load(plan.weeks[i]!)).toBeLessThanOrEqual(1.1 * load(plan.weeks[i - 1]!));
    }
  }
});
it('CX-01 gives Saturday an easy start and reduces after some missed opening dates', () => {
  expect(generatePlan(input).weeks[0]![0]).toMatchObject({ type: 'easy', durationS: 240 });
  const plan = generatePlan({ ...input, runsPerWeek: 5, today: '2024-03-05' });
  const done=run('opening','2024-03-05T10:00:00Z',144);
  const next = adaptPlan(plan,[done,done],'2024-03-11',{'2024-03-05':'opening'});
  expect(load(next.weeks[1]!)).toBeLessThanOrEqual(840 / 5);
  expect(next.weeks[0]).toEqual(plan.weeks[0]);
});
it('CX-01 distinguishes unknown, low and zero baseline and keeps race day', () => {
  expect(generatePlan({ ...input, recent: undefined }).baselineS).toBeGreaterThan(0);
  const low = generatePlan({ ...input, recent: { weeklyMinutes: 1 } });
  expect(load(low.weeks[1]!)).toBeLessThanOrEqual(60);
  const zero = generatePlan({ ...input, recent: { weeklyMinutes: 0 } });
  expect(zero.needsBaseline).toBe(true);
  expect(load(zero.weeks.flat())).toBe(0);
  expect(zero.weeks.flat().at(-1)?.type).toBe('race');
});
it('CX-01 retains the taper after missed dates and never adds a catch-up outing', () => {
  const plan = generatePlan(input);
  const result = adaptPlan(plan, [], '2024-03-04');
  expect(load(result.weeks.at(-1)!)).toBeLessThanOrEqual(load(result.weeks.at(-2)!) / 2);
  expect(result.weeks.flat().filter(s => s.type !== 'rest').map(s => s.date))
    .toEqual(plan.weeks.flat().filter(s => s.type !== 'rest').map(s => s.date));
  const short = generatePlan({ ...input, today: '2024-03-25' });
  expect(short.raceReady).toBe(true);
  expect(load(short.weeks[0]!)).toBe(420);
});

const full = generatePlan({...input,today:'2024-03-04'});
const monday = '2024-03-04';
const thursday = '2024-03-07';
const first = run('a',monday+'T11:00:00Z',100);
it('CX-02 uses measured partial time only, with no make-up after a missed run',()=>{
  const plan=adaptPlan(full,[first],'2024-03-11',{[monday]:'a'});
  expect(plan.outcomes[monday]).toMatchObject({status:'partial',actualS:100});
  expect(plan.outcomes[thursday]).toMatchObject({status:'missed',actualS:null});
  expect(plan.loads[0]).toEqual({actualS:100,offPlanS:0,unknown:false});
  expect(load(plan.weeks[1]!)).toBeLessThanOrEqual(108);
  expect(load(plan.weeks[1]!)).toBeGreaterThan(0);
  expect(load(plan.weeks.at(-1)!)).toBeLessThanOrEqual(load(plan.weeks.at(-2)!)/2);
});
it('CX-02 never substitutes elapsed time or a date for an unknown duration',()=>{
  const plan=adaptPlan(full,[{...first,movingS:null}],'2024-03-11',{[monday]:'a',[thursday]:'lost'});
  expect(plan.loads[0]).toEqual({actualS:0,offPlanS:0,unknown:true});
  for (const d of [monday,thursday]) expect(plan.outcomes[d]).toMatchObject({status:'unknown',actualS:null});
  expect(adaptPlan(full,[],'2024-03-11',{},true).outcomes[monday]?.status).toBe('unknown');
  expect(load(plan.weeks[1]!)).toBeLessThanOrEqual(588);
});
it('CX-02 deduplicates IDs and overlapping recordings and never credits the same run twice',()=>{
  const overlap=run('b',monday+'T11:00:35Z',240);
  const plan=adaptPlan(full,[overlap,first,first],'2024-03-11',{[thursday]:'a',[monday]:'a'});
  expect(plan.loads[0]?.actualS).toBe(100);
  expect(plan.outcomes[thursday]?.status).toBe('unknown');
  const conflict=adaptPlan(full,[first,{...first,movingS:90}],'2024-03-11');
  expect(conflict.loads[0]?.actualS).toBe(0);
  expect(conflict.outcomes[monday]?.status).toBe('unknown');
  expect(adaptPlan(full,[],'2024-03-11').outcomes[monday]?.status).toBe('missed');
});
it('CX-02 charges a moved run only on its recorded TT date, including across blocks',()=>{
  const late=run('move','2024-03-12T03:59:00Z',480);
  const plan=adaptPlan(full,[late],'2024-03-12',{[thursday]:'move'});
  expect(plan.outcomes[thursday]).toMatchObject({status:'partial',targetS:504,actualS:480,recordedDate:'2024-03-11'});
  expect(plan.loads[0]?.actualS).toBe(0);
  expect(plan.loads[1]).toMatchObject({actualS:480,offPlanS:0});
  expect(plan.outcomes['2024-03-11']?.status).toBe('missed');
  expect(plan.outcomes['2024-03-14']!.targetS).toBeLessThanOrEqual(108);
});
it('CX-02 spends off-plan running time once without raising the ceiling or adding sessions',()=>{
  const extra=run('extra','2024-03-05T10:30:00Z',750);
  const plan=adaptPlan(full,[extra,extra],'2024-03-06');
  expect(plan.loads[0]?.offPlanS).toBe(750);
  expect(plan.outcomes[thursday]!.targetS).toBeLessThanOrEqual(90);
  const heavy=adaptPlan(full,[run('extra',extra.date,4000)],'2024-03-06');
  expect(heavy.outcomes[thursday]?.status).toBe('rest');
  expect(load(heavy.weeks[1]!)).toBeLessThanOrEqual(840*1.08);
  expect(heavy.weeks.flat().map(s=>s.date)).toEqual(full.weeks.flat().map(s=>s.date));
});
it('CX-02 ignores impossible, future, pre-plan and non-running records',()=>{
  const entries=[{...first,movingS:101},{...first,distanceM:5000},{...first,movingS:-8},
    {...first,type:'walk'},{...first,speedStatus:'rejected'},run('old','2024-02-29T10:00:00Z',600),
    run('future','2024-03-08T10:00:00Z',600)];
  for (const r of entries) expect(adaptPlan(full,[r as typeof first],'2024-03-07').recordings).toEqual([]);
});
it('CX-02 recognises a full session and an early move without a second start',()=>{
  const early=run('early','2024-03-05T12:00:00Z',504);
  const plan=adaptPlan(full,[early],'2024-03-06',{[thursday]:early.id});
  expect(plan.outcomes[thursday]).toMatchObject({status:'complete',targetS:504,actualS:504,recordedDate:'2024-03-05'});
  expect(plan.loads[0]?.offPlanS).toBe(0);
  expect(load(plan.weeks[1]!)).toBeLessThanOrEqual(545);
});
it('CX-02 flags uncertain evidence and excludes pending and rejected reviews from credit',()=>{
  for (const speedStatus of ['excluded','review'] as const) {
    const p=adaptPlan(full,[{...first,speedStatus}],'2024-03-11',{[monday]:first.id});
    expect(p.loads[0]).toMatchObject({unknown:true,actualS:0});
    expect(p.outcomes[monday]?.status).toBe('unknown');
  }
  expect(adaptPlan(full,[{...first,movingS:101}],'2024-03-11').loads[0]?.unknown).toBe(true);
});
