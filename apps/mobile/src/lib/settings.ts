import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { supabase } from './supabase';

const CACHE_KEY = 'runlime.publicSettings.v1';
const rowsSchema = z.array(z.object({ key: z.string(), value: z.unknown() }));
export type PublicSettings = Record<string, unknown>;

/** Public settings (RLS returns only is_public rows to non-admins). Cached for offline use. */
export function usePublicSettings(): PublicSettings | null {
  const [settings, setSettings] = useState<PublicSettings | null>(null);
  useEffect(() => {
    let active = true;
    void (async () => {
      let res: { data: unknown; error: unknown } = { data: null, error: true };
      try {
        res = await supabase.from('app_settings').select('key, value');
      } catch {
        // fall back to the saved copy below
      }
      const parsed = rowsSchema.safeParse(res.data);
      if (!res.error && parsed.success) {
        const map = Object.fromEntries(parsed.data.map((r) => [r.key, r.value]));
        if (active) setSettings(map);
        await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(map)).catch(() => undefined);
        return;
      }
      try {
        const raw = await AsyncStorage.getItem(CACHE_KEY);
        const cached = z.record(z.string(), z.unknown()).safeParse(raw ? JSON.parse(raw) : null);
        if (active) setSettings(cached.success ? cached.data : {});
      } catch {
        if (active) setSettings({});
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  return settings;
}

export function settingText(s: PublicSettings | null, key: string): string | null {
  const v = s?.[key];
  return typeof v === 'string' ? v : null;
}

export function settingNumber(s: PublicSettings | null, key: string, fallback: number): number {
  const v = Number(s?.[key]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

/**
 * One public setting read outside React (e.g. when a run starts): asks the server with a short time limit, then
 * falls back to the cached copy usePublicSettings keeps, then to `fallback`. Never throws.
 */
export async function readPublicSetting(key: string, fallback: unknown, timeoutMs = 3_000): Promise<unknown> {
  try {
    const query = supabase.from('app_settings').select('value').eq('key', key).maybeSingle();
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), timeoutMs));
    const res = (await Promise.race([query, timeout])) as { data: { value: unknown } | null; error: unknown } | null;
    if (res && !res.error && res.data) return res.data.value;
  } catch {
    // offline or blocked: use the cache below
  }
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    const cached = z.record(z.string(), z.unknown()).safeParse(raw ? JSON.parse(raw) : null);
    if (cached.success && key in cached.data) return cached.data[key];
  } catch {
    // no cache
  }
  return fallback;
}
