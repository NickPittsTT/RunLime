import { activePoints, appendPoints, getState, localRuns, runDb, runOwner, setRunOwner, setState, signOutRuns, unsyncedRuns, wipeAccountRuns } from '@/lib/runDb';
import { activeRun, endRecordingForSignOut, keepLeftRecordings, liveSummary, startRun } from '@/lib/tracker';
import { phone } from '../test-utils/nodeSqlite';

// IR13-03 (independent review, 26 Dec 2026): the phone is full when someone signs out during a walk. The walk is not deleted with the
// sign-out: it stays for that account only, and is saved once. The real store and tracker run here, on Node's own SQLite.
jest.mock('expo-sqlite', () => jest.requireActual('../test-utils/nodeSqlite'));
jest.mock('@/lib/planStore', () => ({ linkRun: async () => undefined }));
jest.mock('@/lib/config', () => ({ config: { webUrl: '' } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('expo-location', () => ({
  stopLocationUpdatesAsync: async () => undefined, startLocationUpdatesAsync: async () => undefined, hasStartedLocationUpdatesAsync: async () => true,
  requestForegroundPermissionsAsync: async () => ({ status: 'granted' }), hasServicesEnabledAsync: async () => true, Accuracy: { High: 4 }, ActivityType: { Fitness: 3 },
}));
jest.mock('expo-task-manager', () => ({ defineTask: jest.fn(), isTaskRegisteredAsync: async () => true }));
let mockId = 0;
jest.mock('expo-crypto', () => ({ randomUUID: () => `run-${++mockId}` }));
jest.mock('@/lib/settings', () => ({ readPublicSetting: async (_k: string, f: unknown) => f }));
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { currentState: 'active' } }));

const START = Date.parse('2026-12-26T10:00:00Z');
const STOP = START + 1_800_000;
const walk = (from = START) => {
  appendPoints([0, 300, 600].map((s, i) => ({ t: from + s * 1000, lat: 10.65 + i * 0.004, lng: -61.5, acc: 5 })));
};
const full = /INTO runs/;
/** What the session does at the Sign out button, and when an account signs in. */
const signOut = async () => { await endRecordingForSignOut(); try { signOutRuns(); } catch { /* as in session.tsx */ } };
const signIn = (user: string) => { setRunOwner(user); keepLeftRecordings(); };
beforeEach(() => {
  jest.useFakeTimers({ now: STOP, doNotFake: ['setTimeout', 'clearTimeout', 'setImmediate', 'clearImmediate', 'queueMicrotask', 'nextTick'] });
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  phone.full = null;
  runDb().execSync('DELETE FROM runs; DELETE FROM meta; DELETE FROM active_points; DELETE FROM run_state;');
  mockId = 0;
  signIn('alice');
  setState('active', { id: 'walk', owner: 'alice', startedAt: START, pauses: [], pausedSince: null, autoPause: false, activity: 'walk', link: { eventId: 'race', name: 'Race' } });
  walk();
});
afterEach(() => { phone.full = null; jest.useRealTimers(); });

it('kept through the sign-out and another account, and saved once for its own account', async () => {
  phone.full = full;
  await signOut();
  expect(runOwner()).toBeNull(); // signed out all the same
  jest.setSystemTime(STOP + 3600_000);
  signIn('bob'); // still full
  expect(activeRun()).toBeNull();
  expect(liveSummary()).toBeNull();
  expect(localRuns()).toEqual([]);
  signOutRuns();
  phone.full = null;
  signIn('alice');
  expect(unsyncedRuns()).toEqual([expect.objectContaining({ id: 'walk', activity_type: 'walk', event_id: 'race', ended_at: new Date(STOP).toISOString(), point_count: 3 })]);
  expect(activeRun()).toBeNull();
  signIn('alice');
  expect(localRuns()).toHaveLength(1);
});
it('there is room again while another account is signed in: saved then, never shown to that account', async () => {
  phone.full = full;
  await signOut();
  phone.full = null;
  signIn('bob');
  expect([activeRun(), localRuns(), unsyncedRuns()]).toEqual([null, [], []]);
  signOutRuns();
  signIn('alice');
  expect(unsyncedRuns().map((r) => r.id)).toEqual(['walk']);
});
it('another account records a run of its own meanwhile: both are kept, each for its account', async () => {
  phone.full = full;
  await signOut();
  signIn('bob');
  expect(await startRun(false)).toEqual({ ok: true });
  expect(activeRun()).toMatchObject({ id: 'run-1', owner: 'bob' });
  expect(activePoints()).toEqual([]);
  walk(Date.now());
  phone.full = null;
  await signOut();
  signIn('alice');
  expect(localRuns().map((r) => [r.id, r.point_count])).toEqual([['walk', 3]]);
  signOutRuns();
  signIn('bob');
  expect(localRuns().map((r) => r.id)).toEqual(['run-1']);
});
it('nothing at all can be written: the walk is still there afterwards', async () => {
  phone.full = /INSERT|DELETE/;
  await signOut();
  expect(activeRun()?.owner).not.toBe('bob');
  phone.full = null;
  signIn('bob');
  expect(activeRun()).toBeNull();
  expect(localRuns()).toEqual([]);
  signOutRuns();
  signIn('alice');
  expect(localRuns().map((r) => r.id)).toEqual(['walk']);
});
it('the other account deletes itself: the walk stays; its own account deletes itself: it goes', async () => {
  phone.full = full;
  await signOut();
  signIn('bob');
  wipeAccountRuns('bob');
  expect(getState('active')).toMatchObject({ owner: 'alice' });
  wipeAccountRuns('alice');
  expect([getState('active'), activePoints()]).toEqual([null, []]);
});
it('a recording that goes on is left alone when the same account comes in again', () => {
  setState('active', { ...getState<object>('active'), id: 'going-on' });
  signIn('alice');
  expect(activeRun()).toMatchObject({ id: 'going-on' });
  expect(localRuns()).toEqual([]);
});
