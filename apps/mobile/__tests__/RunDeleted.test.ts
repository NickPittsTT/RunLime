import { deleteRun, loadRuns, syncRuns, UPLOAD_TIMEOUT_MS } from '@/lib/runSync';
import { localRuns, runDb, saveRun, setRunOwner, signOutRuns, wipeAccountRuns } from '@/lib/runDb';

// IR13-02 (independent review, 26 Dec 2026): a deleted run never comes back. The real store and upload queue run here, against a
// server that does what upsert_run and delete_run do; each request reaches it, and is answered, when the test says so.
jest.mock('expo-sqlite', () => jest.requireActual('../test-utils/nodeSqlite'));
jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('@/lib/config', () => ({ config: {} }));
type Call = { fn: string; id: string; user: string; arrive: () => void; answer: (r?: object) => void };
const mockServer = new Map<string, string>();
const mockCalls: Call[] = [];
let mockAuto = true;
let mockUser: string | null = 'alice';
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: mockUser ? { user: { id: mockUser }, access_token: mockUser } : null } }) },
    rpc: (fn: string, args: { p_run?: { id: string }; p_id?: string }) => {
      let user = mockUser!;
      const id = args.p_run?.id ?? args.p_id!;
      const sent = new Promise((resolve) => {
        const call: Call = {
          fn, id, user,
          arrive: () => { if (fn === 'upsert_run') mockServer.set(id, user); else if (mockServer.get(id) === user) mockServer.delete(id); },
          answer: (r = { data: null, error: null, status: 200 }) => resolve(r),
        };
        mockCalls.push(call);
        if (mockAuto) { call.arrive(); call.answer(); }
      });
      return Object.assign(sent, { setHeader: (_: string, v: string) => { user = v.replace('Bearer ', ''); return sent; } });
    },
    from: () => ({ select: () => ({ order: () => ({ limit: async () => ({
      data: [...mockServer].filter(([, u]) => u === mockUser).map(([id]) => ({ ...run(id), check_in_id: null, events: null })), error: null,
    }) }) }) }),
  },
}));
const run = (id: string) => ({
  id, started_at: '2026-12-26T10:00:00Z', ended_at: '2026-12-26T10:30:00Z', distance_m: 5000, moving_seconds: 1500, elapsed_seconds: 1600, avg_pace_sec_per_km: 300, splits: [], steps: null,
  calories_est: null, calories_basis: null, route_polyline: '', point_count: 2, event_id: null,
});
const offline = { data: null, error: { message: 'Network request failed' }, status: 0 };
const tick = () => jest.advanceTimersByTimeAsync(1);
const last = (fn: string) => mockCalls.filter((c) => c.fn === fn).at(-1)!;
const shown = async () => (await loadRuns()).runs.map((r) => r.id);
/** RunLime was closed: only what is stored is left. */
const restart = () => { setRunOwner(mockUser); };
beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-12-26T12:00:00Z') });
  runDb().execSync('DELETE FROM runs; DELETE FROM meta;');
  mockServer.clear();
  mockCalls.length = 0;
  mockAuto = true;
  mockUser = 'alice';
  setRunOwner('alice');
  saveRun(run('r1'));
});
afterEach(() => jest.useRealTimers());

it('waiting in a queue that has read it already: it is not sent any more', async () => {
  saveRun({ ...run('r0'), started_at: '2026-12-25T10:00:00Z' });
  mockAuto = false;
  const pass = syncRuns();
  await tick();
  expect(last('upsert_run').id).toBe('r0');
  mockAuto = true;
  expect(await deleteRun('r1')).toBe('deleted');
  last('upsert_run').arrive();
  last('upsert_run').answer();
  await pass;
  expect([...mockServer.keys()]).toEqual(['r0']);
  expect(await shown()).toEqual(['r0']);
});
it('uploading: the server saves it after the delete, and it is deleted once more when that is known', async () => {
  mockAuto = false;
  const pass = syncRuns();
  await tick();
  const upload = last('upsert_run');
  mockAuto = true;
  expect(await deleteRun('r1')).toBe('waiting'); // the server had nothing to delete yet
  upload.arrive();
  expect(await shown()).toEqual([]);
  upload.answer();
  await pass;
  await tick();
  expect(mockServer.size).toBe(0);
  expect(await shown()).toEqual([]);
});
it('a reply long after the time limit', async () => {
  mockAuto = false;
  const pass = syncRuns();
  await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS + 10);
  await pass;
  const upload = last('upsert_run');
  mockAuto = true;
  expect(await deleteRun('r1')).toBe('waiting');
  upload.arrive();
  upload.answer();
  await tick();
  expect(mockServer.size).toBe(0);
});
it('RunLime was closed while it was uploading: the wish stays until nothing of that upload can still arrive', async () => {
  mockAuto = false;
  void syncRuns();
  await tick();
  const upload = last('upsert_run');
  mockAuto = true;
  await deleteRun('r1');
  restart();
  upload.arrive(); // no reply: that RunLime is gone
  await jest.advanceTimersByTimeAsync(5 * 60_000);
  await syncRuns();
  expect(mockServer.size).toBe(0);
  const n = mockCalls.length;
  await syncRuns();
  expect(mockCalls).toHaveLength(n); // done: nothing more to ask
});
it('without a connection: gone from the phone at once, and from the server after a restart with a connection', async () => {
  await syncRuns();
  expect(mockServer.size).toBe(1);
  mockAuto = false;
  const job = deleteRun('r1');
  await tick();
  last('delete_run').answer(offline);
  expect(await job).toBe('waiting');
  expect(localRuns()).toEqual([]);
  expect(await shown()).toEqual([]); // the server still has it
  restart();
  mockAuto = true;
  await syncRuns();
  expect(mockServer.size).toBe(0);
});
it('the wish belongs to its account: another one neither sends nor loses it; the first one back does it', async () => {
  await syncRuns();
  mockAuto = false;
  const job = deleteRun('r1');
  await tick();
  last('delete_run').answer(offline);
  await job;
  signOutRuns();
  mockAuto = true;
  mockCalls.length = 0;
  mockUser = 'bob';
  setRunOwner('bob');
  await syncRuns();
  expect(mockCalls).toEqual([]);
  wipeAccountRuns('bob');
  mockUser = 'alice';
  setRunOwner('alice');
  await syncRuns();
  expect(mockServer.size).toBe(0);
});
it('a delete that the phone cannot remember is not called deleted', async () => {
  const { phone } = jest.requireActual<typeof import('../test-utils/nodeSqlite')>('../test-utils/nodeSqlite');
  phone.full = /INSERT/;
  try {
    await expect(deleteRun('r1')).rejects.toThrow('full');
  } finally {
    phone.full = null;
  }
  expect(localRuns()).toHaveLength(1);
});
