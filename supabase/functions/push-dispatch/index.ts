// Sends new in-app notifications to people's phones through Expo Push (FCM on Android), then checks Expo receipts
// about 15 minutes later. Called every minute by pg_cron (public.dispatch_push) with the shared secret from Vault;
// never by apps. Logs error codes and counts only (never tokens or notification text).
import { dispatch, type Owed, type PushDeps } from '../_shared/pushSend.ts';

const url = () => Deno.env.get('SUPABASE_URL')!;
const key = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rest = (path: string, init: RequestInit = {}) =>
  fetch(`${url()}/rest/v1/${path}`, { ...init, headers: { authorization: `Bearer ${key()}`, apikey: key(), 'content-type': 'application/json', ...(init.headers ?? {}) } });
const EXPO_PUSH_URL = Deno.env.get('EXPO_PUSH_URL') ?? 'https://exp.host/--/api/v2/push/send';
const EXPO_RECEIPTS_URL = Deno.env.get('EXPO_RECEIPTS_URL') ?? 'https://exp.host/--/api/v2/push/getReceipts';

function sameSecret(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const deps: PushDeps = {
  rest,
  expo: (what, body) => fetch(what === 'send' ? EXPO_PUSH_URL : EXPO_RECEIPTS_URL, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) }),
  wait: (ms) => new Promise((r) => setTimeout(r, ms)),
  log: (...what) => console.error(...what),
};
const owed: Owed = [];

Deno.serve(async (req) => {
  const secret = Deno.env.get('PUSH_DISPATCH_SECRET') ?? '';
  if (req.method !== 'POST' || !secret || !sameSecret(req.headers.get('x-dispatch-secret') ?? '', secret)) {
    return new Response('forbidden', { status: 403 });
  }
  try {
    const { status, body } = await dispatch(deps, owed);
    return Response.json(body, { status });
  } catch (err) {
    console.error('push-dispatch failed', err instanceof Error ? err.message : 'unknown');
    return new Response('error', { status: 500 });
  }
});
