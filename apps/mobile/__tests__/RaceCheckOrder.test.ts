import AsyncStorage from '@react-native-async-storage/async-storage';
import { coachRules } from '@runlime/shared/training';
import { applyRaceChange, beginEvent, emptyCoach, loadCoach, painPaused, recordFeel, reportPain, saveCoach, type CoachData } from '@/lib/coachStore';
import { checkRaceDate } from '@/lib/raceCheck';

// IR13-01 (independent review, 26 Dec 2026): two checks of the same race overlap. An older answer never undoes a newer one, in the plan
// or in the copy of the race on this phone. The real fetchRace runs here, with replies held back one by one.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockAlert = jest.fn();
jest.mock('@/lib/coachAlerts', () => ({ coachAlert: (...a: unknown[]) => mockAlert(...a) }));
jest.mock('@/lib/coachWeather', () => ({ forgetRain: async () => undefined }));
jest.mock('@/lib/useCoach', () => ({ phoneRuns: () => [] }));
jest.mock('@/lib/planStore', () => ({ oldPlans: async () => [] }));
jest.mock('@/lib/config', () => ({ config: {} }));
type Reply = { data: unknown; error: unknown };
const mockAsked: ((r: Reply) => void)[] = [];
jest.mock('@/lib/supabase', () => {
  const q: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'in']) q[m] = () => q;
  q.maybeSingle = () => new Promise((resolve) => { mockAsked.push(resolve as never); });
  return { supabase: { from: () => q } };
});
const { fetchRace } = jest.requireActual<typeof import('@/lib/raceDetail')>('@/lib/raceDetail');

const RACE = '11111111-1111-4111-8111-111111111111';
const row = (x: object = {}) => ({
  id: RACE, slug: 'savannah', name: 'Savannah 10K', description: '', starts_at: '2027-06-13T06:00:00-04:00', original_starts_at: null, timezone: 'America/Port_of_Spain', status: 'published',
  listing_source: 'runlime', region_id: 'pos', venue_name: 'Savannah', start_lat: 10.6, start_lng: -61.5, walk_friendly: false, fee_min: 0, fee_max: null, currency: 'TTD', cause: null,
  distances: [{ distance_km: 10, label: '10K' }], ...x,
});
const moved = row({ starts_at: '2027-07-04T06:00:00-04:00', original_starts_at: '2027-06-13T06:00:00-04:00', status: 'postponed' });
const cancelled = row({ status: 'cancelled' });
const plan = (): CoachData => recordFeel(beginEvent({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-03-01T10:00:00Z' } },
  { today: '2027-03-03', raceDate: '2027-06-13', distance: '10k', ability: 'novice', days: 4 }, { id: RACE, name: 'Savannah 10K' }), '2027-03-03', 'manageable');
const tick = () => new Promise((r) => setTimeout(r, 5));
const reply = async (i: number, race: unknown, error: unknown = null) => { mockAsked[i]!({ data: race, error }); await tick(); };
/** Answers whatever is asked from now on, one request at a time, until both checks are done. */
const rest = async (from: number, race: unknown, done: Promise<unknown>) => {
  let on = true;
  void done.then(() => { on = false; });
  for (let i = from; on && i < from + 20; await tick()) if (mockAsked[i]) await reply(i++, race);
  await done;
};
const saved = async () => (await loadCoach('alice')).event?.input.raceDate;
const kept = async () => (JSON.parse((await AsyncStorage.getItem(`runlime.race.v1.${RACE}`))!) as { race: { status: string; starts_at: string } }).race;
beforeEach(async () => {
  mockStore.clear();
  mockAsked.length = 0;
  mockAlert.mockClear();
  await AsyncStorage.clear();
  jest.useFakeTimers({ now: new Date('2027-03-04T15:00:00Z'), doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick'] });
  await saveCoach('alice', plan());
});
afterEach(() => jest.useRealTimers());

it.each([['an older date', row()], ['an older "cancelled"', cancelled]])('%s on its way when a second check starts changes nothing', async (_, old) => {
  const a = checkRaceDate('alice');
  await tick();
  const b = checkRaceDate('alice');
  await tick();
  // The second question gets its answer first when both are out; when only one is, the old one comes first.
  if (mockAsked[1]) await reply(1, moved);
  await reply(0, old);
  await rest(1, moved, Promise.all([a, b]));
  expect(await saved()).toBe('2027-07-04');
  expect((await loadCoach('alice')).sessions).toEqual({ '2027-03-03': 'manageable' });
  expect(mockAlert).toHaveBeenCalledTimes(1);
  expect(mockAlert.mock.calls[0]![1]).toMatch(/4 July 2027/);
  expect((await kept()).starts_at).toBe(moved.starts_at);
});
it('never two questions about the same race at the same time', async () => {
  const all = [checkRaceDate('alice'), checkRaceDate('alice'), checkRaceDate('alice')];
  await tick();
  expect(mockAsked).toHaveLength(1);
  await rest(0, moved, Promise.all(all));
  expect(mockAsked.length).toBeLessThanOrEqual(2); // the last question counts for everyone who came after the first
  expect(await saved()).toBe('2027-07-04');
});
it('the newer question got no answer: the older answer changes nothing; the next check does it', async () => {
  const a = checkRaceDate('alice');
  await tick();
  const b = checkRaceDate('alice');
  await tick();
  await reply(0, cancelled);
  await reply(1, null, { message: 'Network request failed' });
  expect(await Promise.all([a, b])).toEqual([false, false]);
  expect(await saved()).toBe('2027-06-13');
  expect(mockAlert).not.toHaveBeenCalled();
  await rest(2, moved, checkRaceDate('alice'));
  expect(await saved()).toBe('2027-07-04');
});
it('a newer "cancelled" ends the plan once, and a pain pause stays', async () => {
  await reportPain('alice');
  const a = checkRaceDate('alice');
  await tick();
  const b = checkRaceDate('alice');
  await tick();
  await reply(0, moved);
  await rest(1, cancelled, Promise.all([a, b]));
  const now = await loadCoach('alice');
  expect(now.event).toBeUndefined();
  expect(painPaused(now)).toBe(true);
  expect(now.extras.map((x) => x.date)).toEqual(applyRaceChange(plan(), { date: null, status: 'cancelled' }).data.extras.map((x) => x.date));
  expect(mockAlert).toHaveBeenCalledTimes(1);
});
it('the screen that asked first was left: the check of RunLime itself still counts', async () => {
  let here = true;
  const a = checkRaceDate('alice', () => here);
  await tick();
  const b = checkRaceDate('alice');
  here = false;
  await reply(0, moved);
  await rest(1, moved, Promise.all([a, b]));
  expect(await saved()).toBe('2027-07-04');
});
it('the race page: an older answer is not shown and does not replace the copy on this phone', async () => {
  const a = fetchRace(RACE);
  const b = fetchRace(RACE);
  await reply(1, moved);
  await reply(0, cancelled);
  expect((await b).race?.status).toBe('postponed');
  expect((await a).race?.status).toBe('postponed');
  expect((await kept()).status).toBe('postponed');
});
