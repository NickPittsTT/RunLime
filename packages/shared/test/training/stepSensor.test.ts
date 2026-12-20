import { it, expect } from 'vitest';
import { pruneSamples, sensorDays, stepHistory, stepWindow } from '../../src/training';

// TT is UTC-4 all year: 04:00Z is TT midnight.
const BOOT = Date.parse('2026-12-01T00:00:00Z');
const s = (iso: string, counter: number, boot = BOOT) => ({ at: Date.parse(iso), counter, boot });

it('counts the difference between readings on the same TT day, and marks the first day partial', () => {
  const r = sensorDays([s('2026-12-18T12:00:00Z', 1000), s('2026-12-18T14:00:00Z', 4000), s('2026-12-18T20:00:00Z', 6500)], ['2026-12-18']);
  expect(r.rows).toEqual([{ date: '2026-12-18', count: 5500 }]);
  expect(r.partial).toEqual(['2026-12-18']);
});
it('a full day between readings is exact; order of input does not matter', () => {
  const r = sensorDays([s('2026-12-19T03:50:00Z', 900), s('2026-12-18T03:50:00Z', 100), s('2026-12-19T04:10:00Z', 950), s('2026-12-18T04:10:00Z', 150)],
    ['2026-12-19', '2026-12-18']);
  // 18 Dec TT runs 04:00Z 18th to 04:00Z 19th: 150 → 900 inside it (750) plus 100 → 150 across its start (goes to 18th).
  // 900 → 950 crosses into 19 Dec (50 steps there).
  expect(r.rows).toEqual([{ date: '2026-12-19', count: 50 }, { date: '2026-12-18', count: 800 }]);
  expect(r.partial).toContain('2026-12-18');
  expect(sensorDays([s('2026-12-19T03:50:00Z', 900), s('2026-12-19T04:10:00Z', 950)], ['2026-12-19']).rows)
    .toEqual([{ date: '2026-12-19', count: 50 }]);
});
it('across one TT midnight the steps go to the later day and both days are partial', () => {
  const r = sensorDays([s('2026-12-18T03:00:00Z', 0), s('2026-12-18T05:00:00Z', 700)], ['2026-12-18', '2026-12-17']);
  expect(r.rows).toEqual([{ date: '2026-12-18', count: 700 }]);
  expect(r.partial).toEqual(['2026-12-18', '2026-12-17']);
});
it('readings more than one midnight apart attribute nothing; the days between stay unknown', () => {
  const r = sensorDays([s('2026-12-15T12:00:00Z', 0), s('2026-12-18T12:00:00Z', 30000)], ['2026-12-18', '2026-12-17', '2026-12-16', '2026-12-15']);
  expect(r.rows).toEqual([]);
  expect(r.partial).toEqual(['2026-12-18', '2026-12-15']);
});
it('a restart (lower counter or new boot time) loses only that interval', () => {
  const later = Date.parse('2026-12-18T13:00:00Z');
  const lower = sensorDays([s('2026-12-18T12:00:00Z', 5000), s('2026-12-18T14:00:00Z', 200), s('2026-12-18T15:00:00Z', 900)], ['2026-12-18']);
  expect(lower.rows).toEqual([{ date: '2026-12-18', count: 700 }]);
  const reboot = sensorDays([s('2026-12-18T12:00:00Z', 5000), s('2026-12-18T14:00:00Z', 5200, later), s('2026-12-18T15:00:00Z', 5300, later)], ['2026-12-18']);
  expect(reboot.rows).toEqual([{ date: '2026-12-18', count: 100 }]);
  expect(reboot.partial).toEqual(['2026-12-18']);
  // Clock jitter in the estimated start time is not a restart.
  expect(sensorDays([s('2026-12-18T12:00:00Z', 0), s('2026-12-18T13:00:00Z', 10, BOOT + 900)], ['2026-12-18']).rows)
    .toEqual([{ date: '2026-12-18', count: 10 }]);
});
it('rejects impossible jumps instead of counting them', () => {
  const r = sensorDays([s('2026-12-18T12:00:00Z', 0), s('2026-12-18T12:01:00Z', 1000), s('2026-12-18T12:02:00Z', 1100)], ['2026-12-18']);
  expect(r.rows).toEqual([{ date: '2026-12-18', count: 100 }]);
  expect(() => sensorDays([{ at: 1, counter: -5, boot: 1 }], ['2026-12-18'])).toThrow();
  expect(() => sensorDays([{ at: 1, counter: Infinity, boot: 1 }], ['2026-12-18'])).toThrow();
  expect(() => sensorDays([{ at: 1, counter: 1, boot: 1, lat: 10 }], ['2026-12-18'])).toThrow();
});
it('handles 29 February and feeds stepHistory with no conflicting rows', () => {
  const dates = stepWindow('2024-03-01T12:00:00Z', 2);
  const r = sensorDays([s('2024-02-29T12:00:00Z', 0, 1), s('2024-02-29T23:00:00Z', 4000, 1), s('2024-03-01T12:00:00Z', 4000, 1)], dates);
  expect(r.rows).toEqual([{ date: '2024-03-01', count: 0 }, { date: '2024-02-29', count: 4000 }]);
  const history = stepHistory(r.rows, dates, '2024-03-01T12:00:00Z');
  expect(history.daily.map(d => d.count)).toEqual([0, 4000]);
});
it('no readings means unknown, never zero', () => {
  expect(sensorDays([], ['2026-12-18'])).toEqual({ rows: [], partial: [] });
  expect(sensorDays([s('2026-12-18T12:00:00Z', 50)], ['2026-12-18'])).toEqual({ rows: [], partial: ['2026-12-18'] });
});
it('prunes readings older than the window plus one day', () => {
  const kept = pruneSamples([s('2026-11-10T12:00:00Z', 1), s('2026-11-18T12:00:00Z', 2), s('2026-12-18T12:00:00Z', 3)], '2026-12-18T12:00:00Z', 30);
  expect(kept.map(k => k.counter)).toEqual([2, 3]);
});
