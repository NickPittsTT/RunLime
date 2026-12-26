import 'react-native-url-polyfill/auto';
import { createClient, type Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';
import { RemovedUnread, createChunkedStorage } from './chunkedSecureStore';
import { config } from './config';
import { timedFetch } from './http';

const storage = createChunkedStorage(SecureStore);

/**
 * B12-3: a sign-in ends only when the sign-in server itself says so (the account is gone or blocked, or the sign-in was used up).
 * Anything else that comes back while the sign-in is renewed (a Wi-Fi login page, "too many requests", a time-out reply) counts
 * as no connection. The client would take some of those for a refusal and delete the saved sign-in.
 */
async function signInFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await timedFetch(input, init);
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes('grant_type=refresh_token')) return res;
  const body = (await res.clone().json().catch(() => null)) as { access_token?: unknown; error_code?: unknown; code?: unknown; error?: unknown } | null;
  const answered = res.ok ? !!body?.access_token : [400, 401, 403, 404, 422].includes(res.status) && !!(body?.error_code ?? body?.code ?? body?.error);
  if (!answered) throw new TypeError('No answer from the sign-in server');
  return res;
}

export const supabase = createClient(config.supabaseUrl || 'http://localhost', config.supabaseAnonKey || 'missing', {
  // §3.5: XHR-based fetch with a time limit per request (see http.ts).
  global: { fetch: signInFetch },
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

/** The sign-in saved on this phone, also when it has expired. The client's own `getSession` says "nobody" for an expired one
 *  while there is no connection (after up to 30 seconds). Null: nobody is signed in. Rejects when the phone can't read it. */
export async function savedSignIn(): Promise<Session | null> {
  const { storageKey } = supabase.auth as unknown as { storageKey: string };
  const raw = await storage.getItem(storageKey);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw) as Session | null;
    return s?.user?.id && s.refresh_token ? s : null;
  } catch {
    return null;
  }
}

/** After a failed renewal the client gives the same answer for a minute without asking. Try now, for "Try again" and when the
 *  connection may be back. */
export function renewNow() {
  (supabase.auth as unknown as { lastRefreshFailure: unknown }).lastRefreshFailure = null;
}

/** PC-5: the client reads the saved sign-in before it signs out, and gives up when the phone refuses that read. This removes
 *  it without reading. Rejects only when it could not be deleted. */
export async function removeSignIn() {
  const { storageKey } = supabase.auth as unknown as { storageKey: string };
  await storage.removeItem(storageKey).catch((e: unknown) => {
    if (!(e instanceof RemovedUnread)) throw e;
  });
}

// Refresh tokens only while the app is in the foreground (Supabase guidance for React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
