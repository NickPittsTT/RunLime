/**
 * IR12-02 at the root (owner, 25 Dec 2026): the pause is apart from ordinary saves. The two reviewers' cases (2026-12-25-02-
 * followup-02 and -claude-03), and random steps against a plain model of the rule. Written so that it also runs on 02589e6.
 */
import { Alert } from 'react-native';
import { coachSetup, day } from '@runlime/shared/training';
import { moveThemed, startThemed } from '@/lib/coachJourney';
import type { CoachData } from '@/lib/coachStore';

const mockStore = new Map<string, string>();
let mockReadFails = false;
/** How many more pieces can be written before the phone refuses. */
let mockWrites = Infinity;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => { if (mockReadFails) throw new Error('keystore'); return mockStore.get(k) ?? null; },
  setItemAsync: async (k: string, v: string) => { if (mockWrites-- <= 0) throw new Error('full'); mockStore.set(k, v); },
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
type Store = typeof import('@/lib/coachStore');
let store: Store;
/** RunLime closed and opened again: only what is on the phone is left. */
const reopen = () => jest.isolateModules(() => { store = require('@/lib/coachStore') as Store; }); // eslint-disable-line @typescript-eslint/no-require-imports
const paused = async (user = 'a') => store.painPaused(await store.loadCoach(user));
/** The Resume button on a screen that shows this copy. 02589e6 saved a whole resumed copy. */
const resume = async (seen: CoachData, user = 'a') => ('resumePain' in store ? store.resumePain(user, seen.pain.n) : (store as Store).saveCoach(user, (store as Store).resumeCoach(seen)));

beforeAll(() => {
  jest.useFakeTimers({
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); });
const at = (time: string) => jest.setSystemTime(new Date(time));
beforeEach(() => {
  mockStore.clear();
  mockReadFails = false; mockWrites = Infinity;
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  at('2026-12-25T15:00:00Z');
  reopen();
});

describe('the independent reviewer’s fixture (2026-12-25-02-followup-02)', () => {
  async function run({ rollback, oldSave }: { rollback: boolean; oldSave: boolean }) {
    const h = rollback ? ['14:00:00', '14:01:00', '14:10:00', '14:10:10'] : ['15:10:00', '15:11:00', '15:20:00', '15:20:10'];
    await store.saveCoach('a', store.acceptCaveat(store.emptyCoach()));
    await store.saveCoach('b', store.acceptCaveat(store.emptyCoach()));
    at('2026-12-25T15:00:00Z'); await store.reportPain('a');
    at('2026-12-25T15:01:00Z'); await resume(await store.loadCoach('a'));
    const r1 = await store.loadCoach('a');
    at(`2026-12-25T${h[0]}Z`); await store.reportPain('a');
    at(`2026-12-25T${h[1]}Z`); await resume(await store.loadCoach('a'));
    const r2 = await store.loadCoach('a');
    if (oldSave) await store.saveCoach('a', store.recordFeel(r1, '2026-12-24', 'easy'));
    at(`2026-12-25T${h[2]}Z`); await store.reportPain('a');
    expect(await paused()).toBe(true);
    at(`2026-12-25T${h[3]}Z`); await store.saveCoach('a', store.recordFeel(r2, '2026-12-25', 'manageable'));
    reopen();
    expect(await paused()).toBe(true);
    expect(await paused('b')).toBe(false);
    await resume(await store.loadCoach('a'));
    reopen();
    expect(await paused()).toBe(false);
  }
  it('the clock set back, with the old save: paused', () => run({ rollback: true, oldSave: true }));
  it('control, the clock moves on, with the old save: paused', () => run({ rollback: false, oldSave: true }));
  it('control, the clock set back, no old save: paused', () => run({ rollback: true, oldSave: false }));
});

it('the Main Reviewer’s four steps (2026-12-25-02-claude-03), normal clock: paused', async () => {
  await store.saveCoach('a', store.acceptCaveat(store.emptyCoach()));
  await store.reportPain('a');
  const p = await store.loadCoach('a');
  at('2026-12-25T15:01:00Z'); await resume(p);
  const r = await store.loadCoach('a');
  at('2026-12-25T15:02:00Z'); await store.saveCoach('a', p);
  const cameBack = await paused();
  at('2026-12-25T15:03:00Z'); await store.reportPain('a');
  at('2026-12-25T15:04:00Z'); await store.saveCoach('a', r);
  reopen();
  expect(await paused()).toBe(true);
  expect(cameBack).toBe(false); // after step 2: the resumed pause does not come back either
});

const MONDAY = day.parse('2026-12-21');
const planned = () => store.beginPlan(store.acceptCaveat(store.emptyCoach()), coachSetup.parse({ goal: 'walk_more', level: 'walk_30', days: 3, sessionMinutes: 30, readiness: {} }), MONDAY);

describe('the goal plan', () => {
  it('an old copy can neither stop nor start it', async () => {
    const before = planned();
    await store.saveCoach('a', before);
    await store.reportPain('a');
    const p = await store.loadCoach('a');
    expect(p.state!.status).toBe('paused');
    await store.saveCoach('a', before);
    expect((await store.loadCoach('a')).state!.status).toBe('paused');
    await resume(await store.loadCoach('a'));
    await store.saveCoach('a', p);
    expect((await store.loadCoach('a')).state!.status).toBe('active');
  });
  it('Resume works also when the phone’s clock was set back to before the plan began', async () => {
    await store.saveCoach('a', planned());
    await store.reportPain('a');
    at('2026-12-10T15:00:00Z');
    await resume(await store.loadCoach('a'));
    reopen();
    expect(await store.loadCoach('a')).toMatchObject({ pain: { on: false }, state: { status: 'active', week: 1 } });
  });
  it('a pain answer that was resumed does not pause the plan again when its week closes', async () => {
    await store.saveCoach('a', store.recordFeel(planned(), '2026-12-25', 'pain'), 'pain');
    await resume(await store.loadCoach('a'));
    const next = store.advance(await store.loadCoach('a'), MONDAY + 7);
    expect(next.state!.week).toBe(2);
    await store.saveCoach('a', next);
    reopen();
    expect(await paused()).toBe(false);
  });
});

const input = { today: '2026-12-25', raceDate: '2027-05-01', distance: '10k' as const, ability: 'expert' as const, days: 4 };
const setup = () => coachSetup.parse({ goal: 'walk_more', level: 'walk_30', days: 3, sessionMinutes: 30, readiness: {} });
const routes: Record<string, (d: CoachData) => CoachData> = {
  'a new goal plan': (d) => store.beginPlan(d, setup(), MONDAY),
  'a new goal plan from the level reached': (d) => store.beginPlan(d, setup(), MONDAY, true),
  'a new race plan': (d) => store.beginEvent(d, input),
  'the race plan ended': (d) => store.endEvent(d),
  'the race cancelled': (d) => store.applyRaceChange(d, { date: '2027-05-01', status: 'cancelled' }).data,
  'the race moved': (d) => store.applyRaceChange(d, { date: '2027-06-05', status: 'postponed' }).data,
  'a focus programme': (d) => startThemed(d, 'walk-further', MONDAY),
  'a focus programme ended': (d) => moveThemed(startThemed(d, 'walk-further', MONDAY), 'end', MONDAY),
  'weeks that passed': (d) => store.advance(d, MONDAY + 35),
  'an empty copy': () => store.emptyCoach(),
  'a copy that says it is not paused': (d) => ({ ...d, ...('pain' in d ? { pain: { n: 99, on: false } } : { painAt: undefined }), state: { ...d.state!, status: 'active' } }),
};
it.each(Object.entries(routes))('%s, from a copy from before or during the pause: does not end it, nor bring it back after Resume', async (_, change) => {
  const before = store.beginEvent(planned(), input);
  await store.saveCoach('a', before);
  await store.reportPain('a');
  const during = await store.loadCoach('a');
  for (const copy of [before, during]) {
    await store.saveCoach('a', change(copy));
    expect(await paused()).toBe(true);
  }
  await resume(await store.loadCoach('a'));
  await store.saveCoach('a', change(during));
  expect(await paused()).toBe(false);
});

it('after the plan was deleted, a Resume from before does not end a new pause', async () => {
  await store.reportPain('a');
  const p = await store.loadCoach('a');
  await store.clearCoach('a');
  await store.reportPain('a');
  await resume(p);
  expect(await paused()).toBe(true);
});
it('a pain answer that could not be saved, before anything was read, still counts as the newest', async () => {
  await store.reportPain('a');
  const p = await store.loadCoach('a');
  reopen();
  mockReadFails = true;
  await expect(store.reportPain('a')).rejects.toThrow();
  mockReadFails = false;
  await resume(p);
  expect(await paused()).toBe(true);
  await resume(await store.loadCoach('a'));
  expect(await paused()).toBe(false);
});

it('a pause that cannot be understood is no "not paused": the whole Coach data counts as unreadable (choice A)', async () => {
  await store.reportPain('a');
  const piece = [...mockStore.keys()].find((k) => /\.[ab]\.0$/.test(k))!;
  mockStore.set(piece, mockStore.get(piece)!.replace(/"pain":\{[^}]*\}/, '"pain":{"n":"x"}'));
  reopen();
  await expect(store.loadCoach('a')).rejects.toBeInstanceOf(store.CoachUnreadable);
  await expect(store.saveCoach('a', store.emptyCoach())).rejects.toBeInstanceOf(store.CoachUnreadable);
});

/** The rule itself, next to the store: `seen` numbers the pain answers. */
type Model = { on: boolean; seen: number; /** answered, but not saved */ held?: number };
type Copy = { data: CoachData; on: boolean; seen: number };
function random(seed: number) {
  let x = seed;
  const next = () => { x = (x + 0x6d2b79f5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { chance: (p: number) => next() < p, below: (n: number) => Math.floor(next() * n), of: <T>(list: T[]): T => list[Math.floor(next() * list.length)]! };
}
it.each([1, 2, 3, 4])('random steps, seed %i: no lost pause, no refused Resume, no resumed pause that comes back', async (seed) => {
  const STEPS = 8000;
  const r = random(seed);
  const users = ['a', 'b'];
  const model: Record<string, Model> = {};
  const copies: Record<string, Copy[]> = {};
  const count = { pain: 0, painFailed: 0, resumed: 0, oldResume: 0, resumeFailed: 0, saved: 0, oldPaused: 0, oldResumed: 0, saveFailed: 0, reopened: 0, deleted: 0 };
  const faults = { lost: 0, refused: 0, back: 0, plan: 0, number: 0, /** refused although the phone worked */ failed: 0 };
  let answers = 0;
  const now = (u: string) => { const m = model[u]!; return m.held === undefined ? { on: m.on, seen: m.seen } : { on: true, seen: m.held }; };
  const settle = (u: string) => { model[u] = now(u); }; // a save that worked also saves what was held
  for (const u of users) {
    model[u] = { on: false, seen: 0 };
    await store.saveCoach(u, planned());
    copies[u] = [{ data: await store.loadCoach(u), on: false, seen: 0 }];
  }
  const last: Record<string, number> = { a: 0, b: 0 };
  const date = () => `2026-12-${20 + r.below(10)}`;
  for (let i = 0; i < STEPS; i++) {
    const u = r.of(users);
    if (r.chance(0.3)) jest.setSystemTime(Date.parse('2026-12-25T15:00:00Z') + (r.below(41) - 20) * r.of([1, 1000, 3_600_000, 86_400_000]));
    const copy = r.of(copies[u]!);
    const broken = r.chance(0.12);
    if (broken) { if (r.chance(0.3)) mockReadFails = true; else mockWrites = r.below(3); }
    const act = r.below(100);
    const before = now(u);
    if (act < 22) {
      const how = r.below(4);
      const job = how === 0 ? store.reportPain(u) : how === 1 ? store.linkCoachOuting(u, date(), `r${i}`, 'pain')
        : how === 2 ? store.saveCoach(u, store.recordFeel(copy.data, date(), 'pain'), 'pain') : store.saveCoach(u, store.recordWeek(copy.data, 1, 'pain', undefined), 'pain');
      const ok = await job.then(() => true, () => false);
      answers++;
      if (!ok && !broken) faults.failed++;
      if (ok) model[u] = { on: true, seen: answers }; else model[u]!.held = answers;
      count[ok ? 'pain' : 'painFailed']++;
    } else if (act < 45) {
      // The button is there only on a copy that shows a pause; mostly the newest one.
      const from = r.chance(0.6) ? copies[u]!.at(-1)! : copy;
      if (from.on) {
        const ok = await resume(from.data, u).then(() => true, () => false);
        if (!ok && !broken) faults.failed++;
        const right = before.on && before.seen === from.seen;
        if (ok && right) model[u] = { on: false, seen: before.seen };
        count[!ok ? 'resumeFailed' : right ? 'resumed' : 'oldResume']++;
      }
    } else if (act < 96) {
      const d = copy.data;
      const kind = r.below(5);
      const data = kind === 0 ? d : kind === 1 ? store.recordFeel(d, date(), 'easy') : kind === 2 ? store.joinSeason(d, { id: 'carnival-ready', year: 2027 })
        : kind === 3 ? store.advance(d) : store.recordWeek(d, 1, 'easy', 80);
      const ok = await store.saveCoach(u, data).then(() => true, () => false);
      if (ok) settle(u);
      else if (!broken) faults.failed++;
      count[ok ? 'saved' : 'saveFailed']++;
      if (ok && copy.seen !== before.seen) count[copy.on ? 'oldPaused' : 'oldResumed']++;
    } else if (act < 98) {
      mockReadFails = false; mockWrites = Infinity;
      await store.clearCoach(u);
      await store.saveCoach(u, planned());
      model[u] = { on: false, seen: before.seen };
      last[u] = 0;
      count.deleted++;
    } else if (r.chance(0.25)) {
      reopen(); // a pause that could not be saved is gone (the person was told), and so are the screens' copies
      for (const v of users) {
        if (model[v]!.held !== undefined) last[v] = 0; // its number was never on the phone
        delete model[v]!.held;
        copies[v] = [];
      }
      count.reopened++;
    }
    mockReadFails = false; mockWrites = Infinity;
    for (const v of users) {
      if (v !== u && copies[v]!.length) continue;
      const d = await store.loadCoach(v);
      const want = now(v);
      const is = store.painPaused(d);
      if (want.on && !is) faults.lost++;
      if (!want.on && is) faults[before.on ? 'refused' : 'back']++;
      if (d.state && ['active', 'paused'].includes(d.state.status) && (d.state.status === 'paused') !== is) faults.plan++;
      if ('pain' in d) { if (d.pain.n < last[v]!) faults.number++; last[v] = d.pain.n; }
      copies[v]!.push({ data: d, ...want });
      if (copies[v]!.length > 8) copies[v]!.splice(r.below(7), 1);
      // A difference is counted once, then the model goes on from there.
      if (is !== want.on) { model[v] = { on: is, seen: want.seen }; copies[v]!.at(-1)!.on = is; }
    }
  }
  expect(faults).toEqual({ lost: 0, refused: 0, back: 0, plan: 0, number: 0, failed: 0 });
  for (const [what, n] of Object.entries(count)) expect([what, n > 5]).toEqual([what, true]); // each kind really happened
}, 120_000);
