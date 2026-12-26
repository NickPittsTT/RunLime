const mockRpc = jest.fn();
const mockSelect = jest.fn();
const mockHeader = jest.fn();
let mockOwner: string | null = 'A';
let mockSession: { user: { id: string }; access_token: string } | null = null;
const signIn = (id: string | null) => {
  mockOwner = id;
  mockSession = id ? { user: { id }, access_token: `token-${id}` } : null;
};
jest.mock('@/lib/supabase', () => ({
  supabase: {
    // As supabase-js: the request goes out when awaited, with the headers set on it.
    rpc: (...a: unknown[]) => {
      const sent = mockRpc(...a) as Promise<unknown>;
      return Object.assign(sent, { setHeader: (k: string, v: string) => (mockHeader(k, v), sent) });
    },
    auth: { getSession: async () => ({ data: { session: mockSession } }) },
    from: () => ({ select: () => ({ order: () => ({ limit: () => mockSelect() }) }) }),
  },
}));
let mockLocal: Record<string, unknown>[] = [];
const mockMark = jest.fn();
// The phone's store, as runDb keeps it: saved runs leave the outbox; a refused run keeps its reason (IR-02).
jest.mock('@/lib/runDb', () => ({
  runOwner: () => mockOwner,
  unsyncedRuns: () => mockLocal.filter((r) => !r.synced && (r.owner ?? 'A') === mockOwner),
  localRuns: () => mockLocal,
  markSynced: (id: string) => { mockMark(id); mockLocal = mockLocal.map((r) => (r.id === id ? { ...r, synced: true, attention: null } : r)); },
  markPhoneOnly: (id: string, on: boolean) => { mockLocal = mockLocal.map((r) => (r.id === id ? { ...r, phone_only: on } : r)); },
  markAttention: (id: string, reason: string | null) => { mockLocal = mockLocal.map((r) => (r.id === id ? { ...r, attention: reason } : r)); },
  deletionsOf: () => [], // deleted runs: RunDeleted.test.ts
  uploadSent: () => () => undefined,
  NOT_LINKED: 'none',
}));
jest.mock('react-native', () => ({ Platform: { OS: 'ios' } }));
jest.mock('@/lib/config', () => ({ config: { appVersion: '1.2.3' } }));

// eslint-disable-next-line import/first
import { LOAD_TIMEOUT_MS, UPLOAD_TIMEOUT_MS, classifyUploadError, loadRuns, pendingRuns, plainReason, retryRun, syncRuns } from '@/lib/runSync';

const run = (id: string, synced = false) => ({ id, started_at: `2026-10-3${id}T10:00:00Z`, ended_at: `2026-10-3${id}T10:30:00Z`, distance_m: 5000, moving_seconds: 1500, elapsed_seconds: 1600, avg_pace_sec_per_km: 300, splits: [], steps: null, calories_est: 350, calories_basis: 'general', route_polyline: 'abc', point_count: 3, event_id: null, synced });

beforeEach(() => {
  jest.clearAllMocks();
  signIn('A');
});

describe('run upload queue (works offline, uploads later)', () => {
  it('uploads waiting runs and marks them synced; never sends a weight', async () => {
    mockLocal = [run('0'), run('1')];
    mockRpc.mockResolvedValue({ data: 'x', error: null });
    expect(await syncRuns()).toEqual({ uploaded: 2, waiting: 0, attention: 0 });
    expect(mockMark.mock.calls.map((c) => c[0])).toEqual(['0', '1']);
    const sent = mockRpc.mock.calls[0]![1].p_run;
    expect(sent.id).toBe('0');
    expect(sent).not.toHaveProperty('weight');
    expect(sent).not.toHaveProperty('synced');
  });
  it('sends the "Link this run to [race]" choice: race id, switched off (null), or nothing (server links by time)', async () => {
    mockLocal = [{ ...run('0'), event_id: 'race-1' }, { ...run('1'), event_id: 'none' }, run('2')];
    mockRpc.mockResolvedValue({ data: 'x', error: null });
    await syncRuns();
    const sent = mockRpc.mock.calls.map((c) => c[1].p_run);
    expect(sent[0].link_event_id).toBe('race-1');
    expect(sent[1]).toHaveProperty('link_event_id', null);
    expect(sent[2]).not.toHaveProperty('link_event_id');
    expect(sent.every((r: Record<string, unknown>) => !('event_id' in r))).toBe(true);
  });
  it('offline: stops at the first failure and keeps the rest for the next try', async () => {
    mockLocal = [run('0'), run('1')];
    mockRpc.mockResolvedValue({ data: null, error: { message: 'Network request failed' } });
    expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 2, attention: 0 });
    expect(mockMark).not.toHaveBeenCalled();
  });
  it('a lost reply never freezes the queue: the upload times out and the run waits for the next try', async () => {
    jest.useFakeTimers();
    mockLocal = [run('0')];
    mockRpc.mockReturnValue(new Promise(() => undefined));
    const p = syncRuns();
    await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS + 1);
    expect(await p).toEqual({ uploaded: 0, waiting: 1, attention: 0 });
    expect(mockMark).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
  it('§3.5: a reply that arrives after the phone stopped waiting still marks the run saved (sent once)', async () => {
    jest.useFakeTimers();
    mockLocal = [run('0')];
    let answer: (v: unknown) => void = () => undefined;
    mockRpc.mockReturnValue(new Promise((r) => (answer = r)));
    const p = syncRuns();
    await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS + 1);
    expect(await p).toEqual({ uploaded: 0, waiting: 1, attention: 0 });
    expect(mockMark).not.toHaveBeenCalled();
    answer({ data: 'x', error: null }); // the late reply: the server saved it
    await Promise.resolve();
    await Promise.resolve();
    expect(mockMark).toHaveBeenCalledWith('0');
    expect(mockRpc).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });
  it('§3.5: a late error reply does not mark the run saved', async () => {
    jest.useFakeTimers();
    mockLocal = [run('0')];
    let answer: (v: unknown) => void = () => undefined;
    mockRpc.mockReturnValue(new Promise((r) => (answer = r)));
    const p = syncRuns();
    await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS + 1);
    await p;
    answer({ data: null, error: { message: 'refused' } });
    await Promise.resolve();
    await Promise.resolve();
    expect(mockMark).not.toHaveBeenCalled();
    jest.useRealTimers();
  });
  it('waits as long as the request limit (30 s) before giving up on an upload', () => {
    expect(UPLOAD_TIMEOUT_MS).toBe(30_000);
  });
  it('calls made while an upload is running share it (a run is never sent twice at once)', async () => {
    mockLocal = [run('0')];
    let answer: (v: unknown) => void = () => undefined;
    mockRpc.mockReturnValue(new Promise((r) => (answer = r)));
    const a = syncRuns();
    const b = syncRuns();
    answer({ data: 'x', error: null });
    expect(await a).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(await b).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(mockRpc).toHaveBeenCalledTimes(1);
  });
  it('history falls back to the phone when the server is too slow', async () => {
    jest.useFakeTimers();
    mockLocal = [run('1')];
    mockSelect.mockReturnValue(new Promise(() => undefined));
    const p = loadRuns();
    await jest.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS + 1);
    const r = await p;
    expect(r.offline).toBe(true);
    expect(r.runs.map((x) => x.id)).toEqual(['1']);
    jest.useRealTimers();
  });
  it('history merges server runs with runs still waiting on this phone (no duplicates); offline shows the phone\'s runs', async () => {
    mockLocal = [run('1'), run('0', true)];
    mockSelect.mockResolvedValue({ data: [{ ...run('0', true), events: { name: 'Savannah 5K' } }], error: null });
    const r = await loadRuns();
    expect(r.runs.map((x) => x.id)).toEqual(['1', '0']);
    expect(r.runs[1]!.raceName).toBe('Savannah 5K');
    mockSelect.mockResolvedValue({ data: null, error: { message: 'offline' } });
    expect((await loadRuns()).offline).toBe(true);
  });
});

// IR-02 (independent review, owner message 2026-12-21-15): a refused record never blocks the queue.
describe('IR-02: a refused run never blocks the upload queue', () => {
  const refused = { data: null, error: { message: 'Run distance is not valid', code: '22023' }, status: 400 };
  it('A refused + B fine: B uploads, A needs attention with the reason; counts 1 uploaded, 1 waiting, 1 attention', async () => {
    mockLocal = [run('0'), run('1')];
    mockRpc.mockImplementation((_f: string, a: { p_run: { id: string } }) => Promise.resolve(a.p_run.id === '0' ? refused : { data: 'x', error: null, status: 200 }));
    expect(await syncRuns()).toEqual({ uploaded: 1, waiting: 1, attention: 1 });
    expect(mockLocal.find((r) => r.id === '0')).toMatchObject({ synced: false, attention: 'Run distance is not valid' });
    expect(mockLocal.find((r) => r.id === '1')).toMatchObject({ synced: true });
    // The next pass skips A (no loop on a record the server always refuses) and sends nothing.
    mockRpc.mockClear();
    expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 1, attention: 1 });
    expect(mockRpc).not.toHaveBeenCalled();
  });
  it('Try again clears the mark and sends it once more; still refused → back to needs attention, never a duplicate', async () => {
    mockLocal = [{ ...run('0'), attention: 'Run distance is not valid' }];
    mockRpc.mockResolvedValue(refused);
    expect(await retryRun('0')).toEqual({ uploaded: 0, waiting: 1, attention: 1 });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    mockRpc.mockResolvedValue({ data: 'x', error: null, status: 200 });
    expect(await retryRun('0')).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(mockLocal[0]).toMatchObject({ synced: true, attention: null });
  });
  it('offline, timeout, 5xx and an expired session stop the pass without marking anything (all retried later)', async () => {
    for (const res of [
      { data: null, error: { message: 'TypeError: Network request failed', code: '' }, status: 0 },
      { data: null, error: { message: 'upstream', code: '' }, status: 503 },
      { data: null, error: { message: 'JWT expired', code: 'PGRST301' }, status: 401 },
      { data: null, error: { message: 'Not signed in', code: '28000' }, status: 400 },
    ]) {
      mockLocal = [run('0'), run('1')];
      mockRpc.mockClear();
      mockRpc.mockResolvedValue(res);
      expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 2, attention: 0 });
      expect(mockRpc).toHaveBeenCalledTimes(1);
      expect(mockLocal.every((r) => !r.attention)).toBe(true);
    }
  });
  it('a delayed success after a timeout is reconciled by run id (marked saved, not sent twice)', async () => {
    jest.useFakeTimers();
    mockLocal = [run('0'), run('1')];
    let answer: (v: unknown) => void = () => undefined;
    mockRpc.mockReturnValueOnce(new Promise((r) => (answer = r)));
    const p = syncRuns();
    await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS + 1);
    expect(await p).toEqual({ uploaded: 0, waiting: 2, attention: 0 }); // a timeout stops the pass: B waits too
    answer({ data: 'x', error: null, status: 200 });
    await Promise.resolve(); await Promise.resolve();
    expect(mockLocal.find((r) => r.id === '0')).toMatchObject({ synced: true });
    jest.useRealTimers();
  });
  it('sorts errors: record refusals (22xxx, 23xxx, P0xxx, 42501, 4xx with a code) against everything else', () => {
    expect(classifyUploadError({ message: 'x', code: '22023' }, 400)).toBe('refused');
    expect(classifyUploadError({ message: 'x', code: '23505' }, 409)).toBe('refused');
    expect(classifyUploadError({ message: 'x', code: 'P0002' }, 400)).toBe('refused');
    expect(classifyUploadError({ message: 'x', code: '42501' }, 403)).toBe('refused');
    expect(classifyUploadError({ message: 'x', code: 'PGRST202' }, 404)).toBe('refused');
    expect(classifyUploadError({ message: 'timeout' })).toBe('stop');
    expect(classifyUploadError({ message: 'x', code: '' }, 0)).toBe('stop');
    expect(classifyUploadError({ message: 'x', code: '' }, 502)).toBe('stop');
    expect(classifyUploadError({ message: 'x', code: '' }, 429)).toBe('stop');
    expect(classifyUploadError({ message: 'x', code: '57014' }, 400)).toBe('stop');
    expect(classifyUploadError({ message: 'x', code: '' }, 400)).toBe('stop'); // unknown: never lose a run to a guess
  });
  it('MR-IR-08: uploads say which platform and app version sent them (here iOS 1.2.3), not a fixed "runlime-android"', async () => {
    mockLocal = [run('0')];
    mockRpc.mockResolvedValue({ data: 'x', error: null, status: 200 });
    await syncRuns();
    expect(mockRpc.mock.calls[0]![1].p_run.device_meta).toEqual({ app: 'runlime-ios', platform: 'ios', version: '1.2.3' });
  });
});

describe('MR7-10: keep a refused run on the phone only', () => {
  it('is never sent, never counted as waiting (nor in the sign-out question); trying again sends it once', async () => {
    mockLocal = [{ ...run('0'), attention: 'Run duration is not valid', phone_only: true }, run('1')];
    mockRpc.mockResolvedValue({ data: 'x', error: null, status: 200 });
    expect(pendingRuns()).toBe(1);
    expect(await syncRuns()).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(mockRpc.mock.calls.map((c) => c[1].p_run.id)).toEqual(['1']);
    mockRpc.mockClear();
    expect(await retryRun('0')).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc.mock.calls[0]![1].p_run).not.toHaveProperty('phone_only');
  });
  it('gives the reason in plain words, and a general sentence for anything unknown', () => {
    expect(plainReason('Run distance is not valid')).toMatch(/distance is longer/);
    expect(plainReason('Run times are not valid')).toMatch(/date and time on this phone/);
    expect(plainReason('new row violates row-level security policy for table "runs"')).toMatch(/not allowed to save/);
    expect(plainReason('null value in column "x" violates not-null constraint')).toBe('Something in this run did not pass RunLime’s checks.');
  });
});

describe('MR7-15 (IR-01 retest): the queue belongs to one account', () => {
  const tick = () => new Promise((r) => setImmediate(r));
  type Reply = (v: unknown) => void;
  /** Every upload waits for its reply; `sent` is what reached the server: which run, with whose sign-in. */
  function hold() {
    const replies: Reply[] = [];
    mockRpc.mockImplementation(() => new Promise((r) => replies.push(r)));
    const sent = () => mockRpc.mock.calls.map((c, i) => `${c[1].p_run.id} as ${String(mockHeader.mock.calls[i]?.[1]).replace('Bearer token-', '')}`);
    return { replies, sent };
  }
  const ok = { data: 'x', error: null, status: 200 };

  it('two accounts: A changes to B while A\'s first run is uploading; A\'s second run is not sent, B\'s own run goes as B', async () => {
    mockLocal = [{ ...run('0'), owner: 'A' }, { ...run('1'), owner: 'A' }, { ...run('2'), owner: 'B' }];
    const { replies, sent } = hold();
    const a = syncRuns();
    await tick();
    expect(sent()).toEqual(['0 as A']);
    signIn(null);
    signIn('B');
    const b = syncRuns(); // B does not wait for, or share, A's pass
    await tick();
    expect(sent()).toEqual(['0 as A', '2 as B']);
    replies[0]!(ok);
    replies[1]!(ok);
    expect(await a).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(await b).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(sent()).toEqual(['0 as A', '2 as B']); // run 1 never left the phone
    expect(mockLocal.find((r) => r.id === '1')).toMatchObject({ synced: false, owner: 'A' });
    // A signs back in: the waiting run goes, as A.
    signIn('A');
    const again = syncRuns();
    await tick();
    replies[2]!(ok);
    expect(await again).toEqual({ uploaded: 1, waiting: 0, attention: 0 });
    expect(sent()).toEqual(['0 as A', '2 as B', '1 as A']);
  });

  it('the session changes before the phone\'s run store hears of it: nothing is sent', async () => {
    mockLocal = [{ ...run('0'), owner: 'A' }];
    mockSession = { user: { id: 'B' }, access_token: 'token-B' };
    mockRpc.mockResolvedValue(ok);
    expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 1, attention: 0 });
    mockSession = null; // expired and not renewed
    expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 1, attention: 0 });
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('signed out: nothing is sent', async () => {
    mockLocal = [{ ...run('0'), owner: 'A' }];
    signIn(null);
    expect(await syncRuns()).toEqual({ uploaded: 0, waiting: 0, attention: 0 });
    expect(mockRpc).not.toHaveBeenCalled();
  });
});
