import { beforeEach, describe, expect, it } from 'vitest';
import { dispatch, type Owed, type PushDeps } from '../../../supabase/functions/_shared/pushSend';

// IR13-07 (independent review, 26 Dec 2026): a failed write after sending was reported as a good run, and the notice went out twice.
type Answer = { status?: number; body?: unknown } | 'none';
let rows: { id: string; user_id: string; kind: string; title: string; body: string; data: object; sent: boolean }[];
let receipts: { ticket_id: string; token: string }[];
let asked: string[];
let sentIds: string[];
let logs: string[];
let fail: (call: string, nth: number) => Answer | undefined;
let expoSend: () => Answer;
let expoReceipts: Record<string, unknown>;
let owed: Owed;
const reply = (a: Answer) => {
  if (a === 'none') throw new Error('network');
  const status = a.status ?? 200;
  return { ok: status < 300, status, json: async () => (a.body === undefined ? JSON.parse('<') : a.body) };
};
const deps: PushDeps = {
  rest: async (path, init) => {
    const call = `${init?.method ?? 'GET'} ${path.split('?')[0]}`;
    asked.push(call);
    const bad = fail(call, asked.filter((x) => x === call).length);
    if (bad) return reply(bad);
    if (path === 'rpc/claim_push_batch') return reply({ body: rows.filter((r) => !r.sent).slice(0, 500) });
    if (path === 'rpc/push_targets') return reply({ body: [{ token: 'phone-secret', user_id: 'ana' }] });
    if (call === 'GET push_receipts') return reply({ body: receipts });
    if (call === 'PATCH notifications') for (const r of rows) if (path.includes(r.id)) r.sent = true;
    if (call === 'DELETE push_receipts' && path.includes('ticket_id')) receipts = receipts.filter((r) => !path.includes(r.ticket_id));
    expect(path.length).toBeLessThan(8_000);
    return reply({ status: 204 });
  },
  expo: async (what, body) => {
    if (what === 'receipts') return reply({ body: { data: expoReceipts } });
    const a = expoSend();
    if (a !== 'none' && !a.status) sentIds.push(...(body as { data: { notification_id: string } }[]).map((m) => m.data.notification_id));
    return reply(a === 'none' || a.status || 'body' in a ? a : { body: { data: (body as unknown[]).map((_, i) => ({ status: 'ok', id: `t${i}` })) } });
  },
  wait: async () => undefined,
  log: (...x) => void logs.push(x.join(' ')),
};
const notice = (i: number) => ({ id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, user_id: 'ana', kind: 'race_postponed', title: 'private title', body: 'private body', data: {}, sent: false });
beforeEach(() => { rows = [notice(1)]; receipts = []; asked = []; sentIds = []; logs = []; owed = []; expoReceipts = {}; fail = () => undefined; expoSend = () => ({}); });
const times = (call: string) => asked.filter((x) => x === call).length;

describe('IR13-07: what Expo accepted and what the database confirmed', () => {
  it('all well: sent once, nothing unconfirmed', async () => {
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { sent: 1, retry: 0, unconfirmed: {} } });
    expect(rows[0]!.sent).toBe(true);
  });
  it('marking it sent fails once: only the write is tried again, not the notice', async () => {
    fail = (c, n) => (c === 'PATCH notifications' && n === 1 ? { status: 500 } : undefined);
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { sent: 1, unconfirmed: {} } });
    expect(sentIds).toHaveLength(1);
    expect(rows[0]!.sent).toBe(true);
  });
  it.each<[string, Answer]>([['HTTP 500', { status: 500 }], ['no answer', 'none']])('it keeps failing (%s): the run is not good, and a new claim writes it again without a second notice', async (_, a) => {
    fail = (c) => (c === 'PATCH notifications' ? a : undefined);
    expect(await dispatch(deps, owed)).toMatchObject({ status: 500, body: { sent: 1, unconfirmed: { sent_status: 1 } } });
    expect(times('PATCH notifications')).toBe(4);
    expect(await dispatch(deps, owed)).toMatchObject({ status: 500, body: { sent: 0, unconfirmed: { sent_status: 1 } } });
    fail = () => undefined;
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { sent: 0, unconfirmed: {} } });
    expect(sentIds).toHaveLength(1);
    expect(rows[0]!.sent).toBe(true);
    expect(logs.join('\n')).toMatch(/sent_status not confirmed/);
    expect(logs.join('\n')).not.toMatch(/phone-secret|private|00000000/);
  });
  it('nothing more is claimed and sent while it cannot be written down', async () => {
    rows = Array.from({ length: 700 }, (_, i) => notice(i));
    fail = (c) => (c === 'PATCH notifications' ? { status: 503 } : undefined);
    await dispatch(deps, owed);
    expect(times('POST rpc/claim_push_batch')).toBe(1);
  });
  it('700 notices: all marked, in addresses the server accepts', async () => {
    rows = Array.from({ length: 700 }, (_, i) => notice(i));
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { sent: 700 } });
    expect(rows.every((r) => r.sent)).toBe(true);
    expect(new Set(sentIds).size).toBe(700);
  });
  it('Expo said 200 but the answer cannot be read: reported, not sent again', async () => {
    expoSend = () => ({ body: undefined });
    expect(await dispatch(deps, owed)).toMatchObject({ body: { errors: { unreadable_answer: 1 }, retry: 0 } });
    expect(rows[0]!.sent).toBe(true);
  });
  it('as before: Expo refuses (429): not marked, tried again later', async () => {
    expoSend = () => ({ status: 429 });
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { sent: 0, retry: 1, errors: { http_429: 1 } } });
    expect(rows[0]!.sent).toBe(false);
  });
  it('storing the receipts fails: reported and written at the next run', async () => {
    fail = (c) => (c === 'POST push_receipts' ? { status: 500 } : undefined);
    expect(await dispatch(deps, owed)).toMatchObject({ status: 500, body: { unconfirmed: { receipts: 1 } } });
    fail = () => undefined;
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200, body: { unconfirmed: {} } });
    expect(sentIds).toHaveLength(1);
  });
  it('a phone that is gone is not removed: its receipt stays for the next run', async () => {
    rows = [];
    receipts = [{ ticket_id: 'gone', token: 'x' }];
    expoReceipts = { gone: { status: 'error', details: { error: 'DeviceNotRegistered' } } };
    fail = (c) => (c === 'DELETE push_tokens' ? { status: 500 } : undefined);
    expect(await dispatch(deps, owed)).toMatchObject({ status: 500, body: { unconfirmed: { tokens: 1 } } });
    expect(receipts).toHaveLength(1);
    fail = () => undefined;
    expect(await dispatch(deps, owed)).toMatchObject({ status: 200 });
    expect(receipts).toHaveLength(0);
  });
  it.each(['POST rpc/claim_push_batch', 'POST rpc/push_targets', 'GET push_receipts'])('%s fails: an error, never "nothing to do"', async (call) => {
    fail = (c) => (c === call ? { status: 500, body: { message: 'x' } } : undefined);
    await expect(dispatch(deps, owed)).rejects.toThrow(/failed \(HTTP 500\)/);
  });
});
