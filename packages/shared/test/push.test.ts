import { describe, expect, it } from 'vitest';
import { buildPushMessages, chunk, deadTokens, deliveryOutcome, readReceipts, receiptsToTrack, ticketErrorCodes } from '../../../supabase/functions/_shared/push';

const n = (id: string, user: string, title = 'Savannah 5K is postponed to Sat 15 Nov 2031, 6:30 am') => ({ id, user_id: user, kind: 'race_postponed', title, body: 'Heavy rain', data: { event_id: 'r1' } });

describe('push messages', () => {
  it('one message per notification per phone; people without phones get none', () => {
    const msgs = buildPushMessages([n('1', 'ana'), n('2', 'ben')], new Map([['ana', ['ExponentPushToken[a1]', 'ExponentPushToken[a2]']]]));
    expect(msgs.map((m) => m.to)).toEqual(['ExponentPushToken[a1]', 'ExponentPushToken[a2]']);
    expect(msgs[0]).toMatchObject({ title: 'Savannah 5K is postponed to Sat 15 Nov 2031, 6:30 am', body: 'Heavy rain', channelId: 'race-alerts', priority: 'high', data: { event_id: 'r1', kind: 'race_postponed', notification_id: '1' } });
  });
  it('truncates long text for phone banners', () => {
    const [m] = buildPushMessages([{ ...n('1', 'ana', 'x'.repeat(300)), body: 'y'.repeat(900) }], new Map([['ana', ['t']]]));
    expect(m!.title).toHaveLength(120);
    expect(m!.body).toHaveLength(240);
  });
  it('batches of 100 (Expo limit)', () => {
    expect(chunk(Array.from({ length: 250 }, (_, i) => i)).map((c) => c.length)).toEqual([100, 100, 50]);
  });
  it('finds uninstalled phones from Expo tickets', () => {
    const msgs = buildPushMessages([n('1', 'ana')], new Map([['ana', ['ExponentPushToken[ok]', 'ExponentPushToken[gone]']]]));
    expect(deadTokens(msgs, [{ status: 'ok' }, { status: 'error', details: { error: 'DeviceNotRegistered' } }])).toEqual(['ExponentPushToken[gone]']);
  });
  it('logs ticket errors by code and tracks ok tickets for receipts', () => {
    const msgs = buildPushMessages([n('1', 'ana')], new Map([['ana', ['ExponentPushToken[a]', 'ExponentPushToken[b]', 'ExponentPushToken[c]']]]));
    const tickets = [{ status: 'ok', id: 't1' }, { status: 'error', details: { error: 'InvalidCredentials' } }, { status: 'error', details: { error: 'InvalidCredentials' } }];
    expect(ticketErrorCodes(tickets)).toEqual({ InvalidCredentials: 2 });
    expect(receiptsToTrack(msgs, tickets)).toEqual([{ ticket_id: 't1', token: 'ExponentPushToken[a]' }]);
  });
  it('reads receipts: errors by code, uninstalled phones dropped, missing receipts kept for later', () => {
    const rows = [{ ticket_id: 't1', token: 'A' }, { ticket_id: 't2', token: 'B' }, { ticket_id: 't3', token: 'C' }];
    const r = readReceipts(rows, { t1: { status: 'ok' }, t2: { status: 'error', details: { error: 'DeviceNotRegistered' } } });
    expect(r).toEqual({ errors: { DeviceNotRegistered: 1 }, dead: ['B'], done: ['t1', 't2'] });
  });
});

describe('push delivery outcome (external review T4: mark sent only after Expo accepted)', () => {
  const tokens = new Map([['ana', ['ExponentPushToken[a1]', 'ExponentPushToken[a2]']], ['ben', ['ExponentPushToken[b1]']]]);
  const pending = [n('1', 'ana'), n('2', 'ben'), n('3', 'cleo')]; // cleo has no phone
  const msgs = buildPushMessages(pending, tokens);
  it('all accepted → all finished; a person with no phone is finished too', () => {
    const r = deliveryOutcome(['1', '2', '3'], [msgs], [[{ status: 'ok', id: 't1' }, { status: 'ok', id: 't2' }, { status: 'ok', id: 't3' }]]);
    expect(r).toEqual({ done: ['1', '2', '3'], retry: [] });
  });
  it('Expo HTTP 429/5xx or network error (no tickets) → retried, not lost', () => {
    const r = deliveryOutcome(['1', '2', '3'], [msgs], [null]);
    expect(r).toEqual({ done: ['3'], retry: ['1', '2'] });
  });
  it('rate-limit ticket → retried; a final error (phone gone) → finished', () => {
    const r = deliveryOutcome(['1', '2'], [msgs], [[{ status: 'error', details: { error: 'MessageRateExceeded' } }, { status: 'error', details: { error: 'MessageRateExceeded' } }, { status: 'error', details: { error: 'DeviceNotRegistered' } }]]);
    expect(r).toEqual({ done: ['2'], retry: ['1'] });
  });
  it('one of two phones got it → finished (never sent twice to the phone that has it)', () => {
    const r = deliveryOutcome(['1', '2'], [msgs], [[{ status: 'ok', id: 't1' }, { status: 'error', details: { error: 'MessageRateExceeded' } }, { status: 'ok', id: 't3' }]]);
    expect(r).toEqual({ done: ['1', '2'], retry: [] });
  });
  it('more than one batch: only the failed batch is retried', () => {
    const many = Array.from({ length: 150 }, (_, i) => n(String(i), 'ben'));
    const batches = chunk(buildPushMessages(many, tokens));
    const r = deliveryOutcome(many.map((x) => x.id), batches, [batches[0]!.map(() => ({ status: 'ok' })), null]);
    expect(r.done).toHaveLength(100);
    expect(r.retry).toHaveLength(50);
    expect(r.retry[0]).toBe('100');
  });
});
