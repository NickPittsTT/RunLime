import { CHUNK_SIZE, createChunkedStorage, MAX_CHUNKS, type KeyValueStore } from '../src/lib/chunkedSecureStore';

function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItemAsync: async (k) => map.get(k) ?? null,
    setItemAsync: async (k, v) => void map.set(k, v),
    deleteItemAsync: async (k) => void map.delete(k),
  };
}

describe('chunked secure storage for the auth session', () => {
  it('round-trips values larger than the SecureStore limit', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    const big = 'x'.repeat(CHUNK_SIZE * 3 + 17);
    await storage.setItem('sb-123-auth-token', big);
    expect(await storage.getItem('sb-123-auth-token')).toBe(big);
    for (const v of mem.map.values()) expect(v.length).toBeLessThanOrEqual(CHUNK_SIZE);
  });

  it('removes every chunk and leaves no stale data when a shorter value is written', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    await storage.setItem('k', 'a'.repeat(CHUNK_SIZE * 2 + 1));
    await storage.setItem('k', 'short');
    expect(await storage.getItem('k')).toBe('short');
    expect(mem.map.size).toBe(2);
    await storage.removeItem('k');
    expect(mem.map.size).toBe(0);
    expect(await storage.getItem('k')).toBeNull();
  });

  it('treats a partially written value as missing', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    await storage.setItem('k', 'b'.repeat(CHUNK_SIZE + 5));
    mem.map.delete([...mem.map.keys()].find((x) => x.endsWith('.1'))!);
    expect(await storage.getItem('k')).toBeNull();
  });

  it.each(['', 'abc', '0', '-1', '2.5', 'NaN', '1e3', '9999', 'c:2', 'a:0', 'a:'])('B8: a corrupt chunk count (%j) reads as signed out (null, never "") and clears every chunk', async (bad) => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    await storage.setItem('k', 'a'.repeat(CHUNK_SIZE * 2 + 1)); // 3 chunks
    mem.map.set('k.n', bad);
    expect(await storage.getItem('k')).toBeNull();
    expect(mem.map.size).toBe(0);
    await storage.setItem('k', 'b'.repeat(CHUNK_SIZE + 1));
    mem.map.set('k.n', bad);
    await storage.removeItem('k');
    expect(mem.map.size).toBe(0);
  });

  // FA-15: the phone may stop at any single step of a save (battery, force stop, storage full).
  const cut = (mem: ReturnType<typeof memoryStore>, after: number): KeyValueStore => {
    let left = after;
    const step = async <R>(job: () => Promise<R>) => {
      if (left-- <= 0) throw new Error('stopped');
      return job();
    };
    return {
      getItemAsync: mem.getItemAsync,
      setItemAsync: (k, v) => step(() => mem.setItemAsync(k, v)),
      deleteItemAsync: (k) => step(() => mem.deleteItemAsync(k)),
    };
  };
  const OLD = 'o'.repeat(CHUNK_SIZE * 3 + 9);
  const NEW = 'n'.repeat(CHUNK_SIZE * 2 + 4);
  /** As builds up to 10 stored it. */
  const legacy = (mem: ReturnType<typeof memoryStore>, value: string) => {
    const n = Math.ceil(value.length / CHUNK_SIZE);
    for (let i = 0; i < n; i++) mem.map.set(`k.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
    mem.map.set('k.n', String(n));
  };

  it.each(['build 10', 'build 11'])('FA-15: a save stopped at any step leaves the last good copy (%s copy before)', async (from) => {
    for (let after = 0; after < 20; after++) {
      const mem = memoryStore();
      if (from === 'build 10') legacy(mem, OLD);
      else await createChunkedStorage(mem).setItem('k', OLD);
      const saved = await createChunkedStorage(cut(mem, after)).setItem('k', NEW).then(() => true, () => false);
      expect(await createChunkedStorage(mem).getItem('k')).toBe(saved ? NEW : OLD);
      // and the next save works and leaves nothing behind
      await createChunkedStorage(mem).setItem('k', 'later');
      expect(await createChunkedStorage(mem).getItem('k')).toBe('later');
      expect(mem.map.size).toBe(2);
    }
  });

  it('FA-15: removing takes away everything, also what a stopped save left behind', async () => {
    for (let after = 0; after < 20; after++) {
      const mem = memoryStore();
      legacy(mem, OLD);
      await createChunkedStorage(cut(mem, after)).setItem('k', NEW).catch(() => undefined);
      await createChunkedStorage(mem).removeItem('k');
      expect(mem.map.size).toBe(0);
    }
  });

  it('FA-15: a history of 1,200 outings (over 115,200 characters) reopens', async () => {
    const mem = memoryStore();
    const big = JSON.stringify(Array.from({ length: 1200 }, (_, i) => ({ i, note: 'x'.repeat(120) })));
    expect(big.length).toBeGreaterThan(115_200);
    await createChunkedStorage(mem).setItem('k', big);
    expect(await createChunkedStorage(mem).getItem('k')).toBe(big);
  });

  it('FA-15: something too large is refused and the last good copy stays', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    await storage.setItem('k', OLD);
    await expect(storage.setItem('k', 'z'.repeat(CHUNK_SIZE * MAX_CHUNKS + 1))).rejects.toThrow('Too large');
    expect(await storage.getItem('k')).toBe(OLD);
  });

  it('two saves at the same moment: the later one wins, whole', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    await Promise.all([storage.setItem('k', OLD), storage.setItem('k', NEW)]);
    expect(await storage.getItem('k')).toBe(NEW);
  });

  it('an emoji is never cut in half between two pieces', async () => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    const text = `${'x'.repeat(CHUNK_SIZE - 1)}🏃🏽 done`;
    await storage.setItem('k', text);
    expect(await storage.getItem('k')).toBe(text);
    for (const v of mem.map.values()) expect(v).toBe(Buffer.from(v, 'utf8').toString('utf8'));
  });
});

// FA-15: the sign-in itself, through the real Supabase client.
describe('the sign-in uses the same storage', () => {
  const session = (refresh: string) => JSON.stringify({
    access_token: `h.${Buffer.from(JSON.stringify({ exp: 4102444800, sub: 'u1' })).toString('base64url')}.${'s'.repeat(CHUNK_SIZE * 2)}`,
    refresh_token: refresh, token_type: 'bearer', expires_in: 3600, expires_at: 4102444800, user: { id: 'u1', aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' },
  });
  it('a refreshed sign-in that is cut off while saving still opens signed in', async () => {
    const { createClient } = jest.requireActual<typeof import('@supabase/supabase-js')>('@supabase/supabase-js');
    const KEY = 'sb-test-auth-token';
    for (let after = 0; after < 8; after++) {
      const map = new Map<string, string>();
      const mem: KeyValueStore = { getItemAsync: async (k) => map.get(k) ?? null, setItemAsync: async (k, v) => void map.set(k, v), deleteItemAsync: async (k) => void map.delete(k) };
      await createChunkedStorage(mem).setItem(KEY, session('first'));
      let left = after;
      const dies: KeyValueStore = { ...mem, setItemAsync: async (k, v) => { if (left-- <= 0) throw new Error('stopped'); map.set(k, v); } };
      const saved = await createChunkedStorage(dies).setItem(KEY, session('second')).then(() => true, () => false);
      const client = createClient('http://localhost', 'anon', { auth: { storage: createChunkedStorage(mem), storageKey: KEY, autoRefreshToken: false, persistSession: true, detectSessionInUrl: false } });
      const { data } = await client.auth.getSession();
      expect(data.session?.refresh_token).toBe(saved ? 'second' : 'first');
    }
  });
});

describe('IR12-02: Coach reads strictly', () => {
  it.each(['a missing piece', 'a corrupt count'])('%s is an error, not "nothing saved", and is left as it is; a removal takes every piece', async (what) => {
    const mem = memoryStore();
    const storage = createChunkedStorage(mem);
    expect(await storage.getItemStrict('k')).toBeNull();
    await storage.setItem('k', 'a'.repeat(CHUNK_SIZE * 2 + 1)); // 3 pieces
    if (what === 'a missing piece') mem.map.delete('k.a.1'); else mem.map.set('k.n', 'x');
    const before = new Map(mem.map);
    await expect(storage.getItemStrict('k')).rejects.toThrow();
    expect(mem.map).toEqual(before);
    await storage.removeItem('k');
    expect(mem.map.size).toBe(0);
  });
});

// PC-5 (Main Reviewer, 2026-12-25-02-claude-02): a phone that refuses to be read must still lose the sign-in.
describe('PC-5: the secure store refuses reads', () => {
  const refusing = (reads: number) => {
    const mem = memoryStore();
    let left = reads;
    return { mem, phone: { ...mem, getItemAsync: async (k: string) => { if (left-- > 0) throw new Error('keystore'); return mem.map.get(k) ?? null; } } };
  };
  it.each([['once', 1], ['always', Infinity]])('%s: a removal takes every piece, and what others saved stays', async (_, reads) => {
    for (const saves of [1, 2]) { // place a, place b
      const { mem, phone } = refusing(reads as number);
      for (let i = 0; i < saves; i++) await createChunkedStorage(mem).setItem('k', 'a'.repeat(CHUNK_SIZE * 3));
      await createChunkedStorage(mem).setItem('other', 'x');
      await createChunkedStorage(phone).removeItem('k').catch(() => undefined);
      expect([...mem.map.keys()].filter((k) => k.startsWith('k.'))).toEqual([]);
      expect(await createChunkedStorage(mem).getItem('other')).toBe('x');
    }
  });
});
