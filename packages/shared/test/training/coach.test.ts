import { expect,it } from 'vitest';
import { coachWeek,coachProfile,coachMonday,type CoachProfile } from '../../src/training/coach';
import { dateOf } from '../../src/training/calendar';

const profile:CoachProfile={goal:'consistency',activity:'walk',previousSundayRested:true,baselineMinutes:60,availableMinutes:25,days:[0,1,2,4]};
const manual={profile,owner:'a',now:'2026-12-14T18:00:00Z',paused:false,raceActive:false,useHistory:false};
function row(id:string,start:string,minutes:number,activity_type='walk') {
  return {id,user_id:'a',started_at:start,ended_at:new Date(Date.parse(start)+minutes*60000).toISOString(),
    activity_type,moving_seconds:minutes*60,elapsed_seconds:minutes*60,speed_status:'counted'};
}
const prior=row('prior','2026-12-08T13:00:00Z',60);
const walk=row('w','2026-12-14T10:00:00Z',10);
const run=row('r','2026-12-14T11:00:00Z',20,'run');
const saved={...manual,useHistory:true,source:{owner:'a',complete:true,rows:[prior,walk,walk,run]}};
const times=(input:Parameters<typeof coachWeek>[0])=>coachWeek(input).week.map(s=>s.minutes);
it('uses TT Monday even over New Year, including devices with other offsets',()=>{
  expect(dateOf(coachMonday('2027-01-04T03:59:59Z'))).toBe('2026-12-28');
  expect(dateOf(coachMonday('2027-01-04T13:00:00+09:00'))).toBe('2027-01-04');
});
it('preserves rest, availability and weekly limits with no increase for easy feedback',()=>{
  expect(times(manual)).toEqual([20,0,20,0,20,0,0]);
  expect(times({...manual,profile:{...profile,difficulty:'easy',availableMinutes:8}})).toEqual([8,0,8,0,8,0,0]);
  expect(times({...manual,profile:{...profile,difficulty:'hard'}})).toEqual([10,0,10,0,10,0,0]);
  expect(times({...manual,now:'2026-12-16T08:00:00Z'})).toEqual([0,0,20,0,20,0,0]);
});
it('rejects extra fields, ambiguous goals and invalid time or days',()=>{
  for (const patch of [{weight:70},{height:150},{activity:'run'},{days:[]},{days:[7]},{availableMinutes:-3}])
    expect(coachProfile.safeParse({...profile,...patch}).success).toBe(false);
});
it('moves, shortens and skips without stacking or restoring the difference',()=>{
  const from='2026-12-18';
  expect(times({...manual,edits:[{action:'move',from,to:'2026-12-17'}]})).toEqual(times(manual));
  expect(times({...manual,edits:[{action:'move',from,to:'2026-12-19'},{action:'shorten',from:'2026-12-19'},
    {action:'skip',from:'2026-12-16'}]})).toEqual([20,0,0,0,0,10,0]);
});
it('counts actual seconds once by type and date, flags partial, removes deleted records',()=>{
  expect(coachWeek(saved).totals).toEqual({walk:600,run:1200,activeDays:1});
  expect(coachWeek(saved).week[0]).toMatchObject({status:'partial',actualSeconds:600});
  expect(times(saved)).toEqual([0,0,20,0,10,0,0]);
  const deleted={...saved,source:{...saved.source,rows:[prior,run]}};
  expect(coachWeek(deleted).totals?.activeDays).toBe(0);
  const moved={...saved,now:'2026-12-16T14:00:00Z',source:{...saved.source,rows:[prior,row('w','2026-12-16T03:55:00Z',10)]}};
  expect(coachWeek(moved).week[1]?.actualSeconds).toBe(600);
  expect(times(moved)[2]).toBe(0);
});
it('matches only running minutes in maintenance and avoids automatic restart after a break',()=>{
  const running:CoachProfile={...profile,goal:'maintenance',activity:'run'};
  expect(times({...saved,profile:running}).every(n=>!n)).toBe(true);
  expect(coachWeek({...saved,profile:running,source:{...saved.source,rows:[{...prior,activity_type:'run'},run,walk]}}).week[0]?.status).toBe('complete');
});
it('withholds conflicting, incomplete, overlapping, foreign or invalid snapshots',()=>{
  for (const extra of [{...walk,moving_seconds:5},{...walk,id:'copy'},{...walk,user_id:'b'},
    {...walk,speed_status:'review'},{...walk,moving_seconds:700},{...walk,moving_seconds:null},row('future','2026-12-14T19:00:00Z',1)]) {
    const result=coachWeek({...saved,source:{...saved.source,rows:[prior,walk,extra]}});
    expect(result.totals).toBeNull();
    expect(result.week.every(s=>s.status==='unknown' && !s.minutes)).toBe(true);
  }
  expect(coachWeek({...saved,source:{...saved.source,complete:false}}).totals).toBeNull();
});
it('discards history on withdrawal, race priority, pause and account switch',()=>{
  expect(coachWeek({...saved,useHistory:false})).toEqual(coachWeek(manual));
  for (const change of [{raceActive:true},{paused:true},{owner:'b'}]) {
    const result=coachWeek({...saved,...change});
    expect(result.totals).toBeNull();
    expect(result.week.every(s=>!s.minutes)).toBe(true);
  }
});
it('cannot redistribute an already reduced slot after skipping a session',()=>{
  expect(times({...saved,edits:[{action:'skip',from:'2026-12-16'}]})).toEqual([0,0,0,0,10,0,0]);
});
it('CX-31 only accepts the draft fixture range and never schedules a zero baseline',()=>{
  expect(coachProfile.safeParse(profile).success).toBe(true);
  for (const patch of [{baselineMinutes:61},{baselineMinutes:10080},{availableMinutes:26},{availableMinutes:1440}])
    expect(coachProfile.safeParse({...profile,...patch}).success).toBe(false);
  expect(times({...manual,profile:{...profile,baselineMinutes:0}})).toEqual(Array(7).fill(0));
});
it('CX-31 protects TT Sunday to Monday rest across repeats, moves and activity types',()=>{
  const previous={...manual,now:'2026-12-13T14:00:00Z',profile:{...profile,days:[6]}};
  expect(times(previous)[6]).toBe(25);
  for (const previousSundayRested of [false,undefined]) {
    const next={...manual,profile:{...profile,previousSundayRested}};
    expect(times(next)).toEqual([0,0,20,0,20,0,0]);
    const move={...next,profile:{...next.profile,days:[3]}};
    expect(times({...move,edits:[{from:'2026-12-17',action:'move',to:'2026-12-14'}]})).toEqual(times(move));
  }
  const sunday=row('late','2026-12-14T03:20:00Z',10,'run');
  expect(times({...saved,source:{...saved.source,rows:[prior,sunday]}})[0]).toBe(0);
  expect(times({...saved,source:{...saved.source,rows:[prior]}})[0]).toBe(20);
});
