/**
 * Encrypted storage in the OS keychain/keystore (expo-secure-store) for the sign-in, Coach and race plans.
 * SecureStore values are limited to ~2 KB, so values are split across numbered keys.
 *
 * FA-15: a save never touches the copy it replaces. New pieces go to the other of two places ("a" and "b"); writing
 * `<key>.n` ("a:3" = place a, 3 pieces) is the one step that switches to them; only then is the old copy deleted.
 * A save cut short at any point (app closed, storage full) leaves the previous copy readable. Versions up to build 10
 * wrote `<key>.n` = "3" with pieces `<key>.0`…; those are still read and are replaced at the next save.
 */
export interface KeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export const CHUNK_SIZE = 1800;
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

/** Upper bound for a piece count: 1024 × 1800 is about 1.8 million characters, many years of Coach history. */
export const MAX_CHUNKS = 1024;

type Place = '' | 'a.' | 'b.';
const PLACES: Place[] = ['', 'a.', 'b.'];
/** B8 (message 2026-12-12-03 §2f): the stored count must be a whole number from 1 to MAX_CHUNKS, else it is corrupt. */
const parsePointer = (raw: string): { place: Place; count: number } | null => {
  const m = /^(?:([ab]):)?(\d+)$/.exec(raw);
  const count = m ? Number(m[2]) : NaN;
  return Number.isInteger(count) && count >= 1 && count <= MAX_CHUNKS ? { place: m![1] ? (`${m![1]}.` as Place) : '', count } : null;
};

/** Pieces of at most CHUNK_SIZE that never cut an emoji in half (half of one can't be stored). */
function split(value: string): string[] {
  const parts: string[] = [];
  for (let i = 0; i < value.length; ) {
    let end = Math.min(value.length, i + CHUNK_SIZE);
    if (end < value.length && /[\uD800-\uDBFF]/.test(value[end - 1]!)) end--;
    parts.push(value.slice(i, end));
    i = end;
  }
  return parts.length ? parts : [''];
}

/** Something was saved here, but not all of it can be found. */
export class DamagedCopy extends Error {}
/** Removed, but the phone refused to be read, so it can't be told whether pieces past UNREAD_PIECES are left (unreadable without `<key>.n`). */
export class RemovedUnread extends Error {}
/** PC-5: pieces deleted without looking when the phone refuses reads: 115,200 characters, far more than any sign-in. */
export const UNREAD_PIECES = 64;

export function createChunkedStorage(store: KeyValueStore) {
  /** Deletes the pieces of one place from `from` on, last one first, so that what is left after a cut is still found next time. */
  async function sweep(k: string, place: Place, from = 0) {
    let end = from;
    while (end < MAX_CHUNKS && (await store.getItemAsync(`${k}.${place}${end}`)) !== null) end++;
    while (end > from) await store.deleteItemAsync(`${k}.${place}${--end}`);
  }
  /** `strict`: a damaged copy is an error, and is left as it is, instead of "nothing here" (Coach, IR12-02). */
  async function read(k: string, strict = false): Promise<string | null> {
    const raw = await store.getItemAsync(`${k}.n`);
    if (raw === null) return null;
    const at = parsePointer(raw);
    if (!at) {
      if (strict) throw new DamagedCopy();
      // Corrupt count: treat as signed out and clear what is left, never return "" as a session.
      await clear(k);
      return null;
    }
    const parts: string[] = [];
    for (let i = 0; i < at.count; i++) {
      const part = await store.getItemAsync(`${k}.${at.place}${i}`);
      if (part === null && strict) throw new DamagedCopy();
      if (part === null) return null; // a piece is gone: treat as signed out
      parts.push(part);
    }
    return parts.join('');
  }
  async function write(k: string, value: string) {
    const parts = split(value);
    if (parts.length > MAX_CHUNKS) throw new Error('Too large to save');
    const old = await store.getItemAsync(`${k}.n`);
    const place: Place = old !== null && parsePointer(old)?.place === 'a.' ? 'b.' : 'a.';
    for (const [i, part] of parts.entries()) await store.setItemAsync(`${k}.${place}${i}`, part);
    await store.setItemAsync(`${k}.n`, `${place[0]}:${parts.length}`);
    // Saved. Clearing up may fail without harm: the next save or removal finishes it.
    try {
      await sweep(k, place, parts.length);
      for (const other of PLACES) if (other !== place) await sweep(k, other);
    } catch {
      // nothing is lost
    }
  }
  async function clear(k: string) {
    // PC-5: a phone that refuses to be read must still lose the copy, so nothing is read before the first delete that counts.
    let refused = false;
    const raw = await store.getItemAsync(`${k}.n`).catch(() => { refused = true; return null; });
    const at = parsePointer(raw ?? '');
    await store.deleteItemAsync(`${k}.n`);
    if (refused) {
      for (const place of PLACES) for (let i = UNREAD_PIECES; i > 0; ) await store.deleteItemAsync(`${k}.${place}${--i}`);
      try {
        for (const place of PLACES) await sweep(k, place, UNREAD_PIECES);
      } catch {
        throw new RemovedUnread();
      }
      return;
    }
    // By number too: `sweep` stops at a missing piece, and what comes after it has to go as well.
    for (let i = at?.count ?? 0; i > 0; ) await store.deleteItemAsync(`${k}.${at!.place}${--i}`);
    for (const place of PLACES) await sweep(k, place);
  }

  // Two saves of the same value must not write into the same place at once.
  const busy = new Map<string, Promise<unknown>>();
  function inTurn<T>(key: string, job: (k: string) => Promise<T>): Promise<T> {
    const k = safeKey(key);
    const run = (busy.get(k) ?? Promise.resolve()).then(() => job(k));
    busy.set(k, run.catch(() => undefined));
    return run;
  }
  return {
    getItem: (key: string) => inTurn(key, (k) => read(k)),
    getItemStrict: (key: string) => inTurn(key, (k) => read(k, true)),
    setItem: (key: string, value: string) => inTurn(key, (k) => write(k, value)),
    removeItem: (key: string) => inTurn(key, clear),
  };
}
