// §3.5 (message 2026-12-12-03): no Supabase request may wait forever.
const mockXhrFetch = jest.fn();
jest.mock('whatwg-fetch', () => ({ fetch: (...a: unknown[]) => mockXhrFetch(...a) }));

// eslint-disable-next-line import/first
import { REQUEST_TIMEOUT_MS, STORAGE_TIMEOUT_MS, timedFetch } from '@/lib/http';

/** A request that never answers; it rejects only when aborted (as XMLHttpRequest does). */
const hang = (_url: unknown, init: RequestInit) =>
  new Promise((_r, reject) => init.signal?.addEventListener('abort', () => reject(new Error('Aborted'))));

beforeEach(() => {
  jest.useFakeTimers();
  mockXhrFetch.mockReset();
});
afterEach(() => jest.useRealTimers());

describe('timedFetch', () => {
  it('a request that never answers is aborted after the time limit (it fails, never hangs)', async () => {
    mockXhrFetch.mockImplementation(hang);
    const p = timedFetch('https://x.supabase.co/rest/v1/rpc/upsert_run', { method: 'POST' });
    const settled = jest.fn();
    p.catch(settled);
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS - 1);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledWith(expect.objectContaining({ message: 'Aborted' }));
  });

  it('storage requests get the longer limit; the caller can still abort earlier', async () => {
    mockXhrFetch.mockImplementation(hang);
    const p = timedFetch('https://x.supabase.co/storage/v1/object/avatars/a.jpg');
    const settled = jest.fn();
    p.catch(settled);
    await jest.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    expect(settled).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(STORAGE_TIMEOUT_MS - REQUEST_TIMEOUT_MS);
    expect(settled).toHaveBeenCalled();

    const outer = new AbortController();
    const q = timedFetch('https://x.supabase.co/rest/v1/runs', { signal: outer.signal });
    const qSettled = jest.fn();
    q.catch(qSettled);
    outer.abort();
    await jest.advanceTimersByTimeAsync(0);
    expect(qSettled).toHaveBeenCalled();
  });

  it('a normal reply passes straight through', async () => {
    const res = { ok: true, status: 200 } as Response;
    mockXhrFetch.mockResolvedValue(res);
    await expect(timedFetch('https://x.supabase.co/rest/v1/runs')).resolves.toBe(res);
  });
});

describe('the Supabase client', () => {
  it('uses timedFetch for every call', async () => {
    const sent = jest.fn(async (..._a: unknown[]) => new Response('{}'));
    let used: typeof fetch;
    jest.isolateModules(() => {
      jest.doMock('@/lib/http', () => ({ timedFetch: sent }));
      const createClient = jest.fn(() => ({ auth: { startAutoRefresh: jest.fn(), stopAutoRefresh: jest.fn() } }));
      jest.doMock('@supabase/supabase-js', () => ({ createClient }));
      jest.doMock('expo-secure-store', () => ({}));
      require('@/lib/supabase');
      const opts = (createClient.mock.calls[0] as unknown[])[2] as { global: { fetch: typeof fetch } };
      used = opts.global.fetch;
    });
    for (const url of ['https://x.supabase.co/rest/v1/runs', 'https://x.supabase.co/auth/v1/otp']) await used!(url, { method: 'POST' });
    expect(sent.mock.calls.map((c) => c[0])).toEqual(['https://x.supabase.co/rest/v1/runs', 'https://x.supabase.co/auth/v1/otp']);
  });
});
