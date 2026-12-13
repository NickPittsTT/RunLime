/**
 * Supabase session storage backed by the OS keychain/keystore (expo-secure-store).
 * SecureStore values are limited to ~2 KB, so values are split across numbered keys.
 */
export interface KeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export const CHUNK_SIZE = 1800;
const safeKey = (key: string) => key.replace(/[^A-Za-z0-9._-]/g, '_');

/** Upper bound for a chunk count (a session is a few KB; 64 × 1800 = 115 KB). */
export const MAX_CHUNKS = 64;
/** B8 (message 2026-12-12-03 §2f): the stored count must be a whole number from 1 to MAX_CHUNKS, else it is corrupt. */
const parseCount = (raw: string): number | null => {
  const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_CHUNKS ? n : null;
};

export function createChunkedStorage(store: KeyValueStore) {
  return {
    async getItem(key: string): Promise<string | null> {
      const k = safeKey(key);
      const countRaw = await store.getItemAsync(`${k}.n`);
      if (countRaw === null) return null;
      const count = parseCount(countRaw);
      if (count === null) {
        // Corrupt count: treat as signed out and clear what is left, never return "" as a session.
        await this.removeItem(key);
        return null;
      }
      const parts: string[] = [];
      for (let i = 0; i < count; i++) {
        const part = await store.getItemAsync(`${k}.${i}`);
        if (part === null) return null; // partial write: treat as signed out
        parts.push(part);
      }
      return parts.join('');
    },
    async setItem(key: string, value: string): Promise<void> {
      const k = safeKey(key);
      await this.removeItem(key);
      const count = Math.max(1, Math.ceil(value.length / CHUNK_SIZE));
      for (let i = 0; i < count; i++) await store.setItemAsync(`${k}.${i}`, value.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE));
      await store.setItemAsync(`${k}.n`, String(count));
    },
    async removeItem(key: string): Promise<void> {
      const k = safeKey(key);
      const countRaw = await store.getItemAsync(`${k}.n`);
      const count = countRaw === null ? 0 : parseCount(countRaw);
      await store.deleteItemAsync(`${k}.n`);
      if (count !== null) {
        for (let i = 0; i < count; i++) await store.deleteItemAsync(`${k}.${i}`);
        return;
      }
      // Corrupt count: delete chunks in order until one is missing (at most MAX_CHUNKS).
      for (let i = 0; i < MAX_CHUNKS; i++) {
        if ((await store.getItemAsync(`${k}.${i}`)) === null) break;
        await store.deleteItemAsync(`${k}.${i}`);
      }
    },
  };
}
