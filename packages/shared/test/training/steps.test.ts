import { it, expect } from 'vitest';
import { stepHistory,stepProgress,stepWindow } from '../../src/training';

it('resets at TT midnight independently of device offset and includes leap day', () => {
  expect(stepWindow('2024-03-01T03:59:59Z',1)).toEqual(['2024-02-29']);
  expect(stepWindow('2024-03-01T13:00:00+09:00',2)).toEqual(['2024-03-01','2024-02-29']);
  expect(stepWindow('2026-01-01T04:00:00Z',2)[1]).toBe('2025-12-31');
});
it('keeps Monday weeks across the year and marks truncated months and stale snapshots', () => {
  const dates=stepWindow('2026-01-04',8);
  const data=dates.map(date => ({ date,count:1 }));
  const result=stepHistory(data,dates,'2026-01-05');
  expect(result.stale).toBe(true);
  expect(result.weekly).toEqual([{ date:'2025-12-29',count:7,partial:false },{ date:'2025-12-22',count:1,partial:true }]);
  expect(result.monthly.map(m => [m.count,m.partial])).toEqual([[4,true],[4,true]]);
  const leap=stepWindow('2024-03-01',30);
  expect(stepHistory(leap.map(date=>({date,count:0})),leap,leap[0]!).monthly[1]?.partial).toBe(false);
});
it('keeps empty days unknown and never adds duplicate or conflicting source totals', () => {
  const date='2026-12-18';
  const row={date,count:0};
  expect(stepHistory([], [date],date).daily[0]?.count).toBeNull();
  expect(stepHistory([row,row],[date],date).daily[0]?.count).toBe(0);
  expect(() => stepHistory([row,{date,count:45}],[date],date)).toThrow();
  expect(() => stepHistory([{date,count:-1}],[date],date)).toThrow();
});
it('validates the chosen goal and caps displayed progress', () => {
  for (const invalid of [0,-1,NaN,1.2,Infinity]) expect(() => stepProgress(0,invalid)).toThrow();
  expect(stepProgress(0,1)).toEqual({ remaining:1,percent:0 });
  expect(stepProgress(3,4)).toEqual({ remaining:1,percent:75 });
  expect(stepProgress(5,4)).toEqual({ remaining:0,percent:100 });
});
