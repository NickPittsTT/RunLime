import { fetch as xhrFetch } from 'whatwg-fetch';
import { deadline } from './deadline';

/**
 * The fetch every Supabase call uses (message 2026-12-12-03 §3.5, "Saved." stayed on "Saved on this phone" on Expo
 * builds although the run reached the server).
 *
 * 1. React Native's XMLHttpRequest-based fetch (whatwg-fetch, the one React Native ships), not the native fetch that
 *    Expo installs as the global one. In that native fetch (expo 57, NativeResponse.kt), a connection that breaks
 *    while a non-streamed body is being read sets an error state without telling JavaScript, so the request can wait
 *    forever. A request waiting forever inside supabase-js's auth lock (token refresh) stalls every later call.
 * 2. A hard time limit per request (abort), so no request can wait forever whatever the network does.
 */
export const REQUEST_TIMEOUT_MS = 30_000;
export const STORAGE_TIMEOUT_MS = 60_000;

export function timedFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  // Storage requests and uploads (a body that is not text, e.g. a photo sent to an Edge Function) get the longer limit.
  const upload = init?.body !== undefined && init.body !== null && typeof init.body !== 'string';
  const ms = url.includes('/storage/v1/') || upload ? STORAGE_TIMEOUT_MS : REQUEST_TIMEOUT_MS;
  const ctrl = new AbortController();
  const outer = init?.signal;
  if (outer) {
    if (outer.aborted) ctrl.abort();
    else outer.addEventListener('abort', () => ctrl.abort());
  }
  const done = deadline(ms, () => ctrl.abort());
  return xhrFetch(input, { ...init, signal: ctrl.signal }).finally(done);
}
