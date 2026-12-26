// The sending itself, apart from Deno so that it is tested (packages/shared/test/pushSend.test.ts). No npm imports.
// IR13-07: "Expo has it" and "the database knows" are two things. Every answer of the database is checked; a failed write is
// tried again by itself and reported, and what Expo has accepted is not sent again because of it.
import { buildPushMessages, chunk, deadTokens, deliveryOutcome, readReceipts, receiptsToTrack, ticketErrorCodes, type PendingNotification, type PushTicket } from './push.ts';

type Reply = Pick<Response, 'ok' | 'status' | 'json'>;
type Counts = Record<string, number>;
export interface PushDeps {
  /** Supabase REST with the service key. */
  rest: (path: string, init?: RequestInit) => Promise<Reply>;
  /** Expo: `send` or `receipts`. */
  expo: (what: 'send' | 'receipts', body: unknown) => Promise<Reply>;
  wait: (ms: number) => Promise<unknown>;
  /** Codes and counts only: never tokens, ids or text. */
  log: (...what: unknown[]) => void;
}
interface Write { what: 'sent_status' | 'receipts' | 'tokens' | 'receipts_done'; path: string; init: RequestInit; sent?: string[] }
/** Writes the database did not confirm. Kept between runs as long as this process lives. */
export type Owed = Write[];

const MAX_BATCHES_PER_RUN = 10; // up to 5,000 notifications a minute
const RETRY_AFTER_MS = [500, 2_000, 5_000];
const IDS_PER_WRITE = 100; // they stand in the address, which may not grow to 18,000 characters (500 ids)
const quoted = (xs: string[]) => xs.map((x) => `"${x}"`).join(',');
const minimal = { prefer: 'return=minimal' };
const markSent = (ids: string[]): Write[] => chunk(ids, IDS_PER_WRITE).map((sent) => ({ what: 'sent_status', path: `notifications?id=in.(${sent.join(',')})`, init: { method: 'PATCH', body: JSON.stringify({ push_sent_at: new Date().toISOString() }), headers: minimal }, sent }));
const dropTokens = (tokens: string[]): Write[] => chunk([...new Set(tokens)], IDS_PER_WRITE).map((t) => ({ what: 'tokens', path: `push_tokens?token=in.(${quoted(t)})`, init: { method: 'DELETE', headers: minimal } }));

async function once(d: PushDeps, w: Write): Promise<number> {
  try {
    const r = await d.rest(w.path, w.init);
    return r.ok ? 0 : r.status;
  } catch {
    return -1; // no answer
  }
}
/** Each of these may safely be done twice. True when the database confirmed it. */
async function write(d: PushDeps, w: Write): Promise<boolean> {
  let code = await once(d, w);
  for (const ms of RETRY_AFTER_MS) {
    if (!code) break;
    await d.wait(ms);
    code = await once(d, w);
  }
  if (code) d.log(`push-dispatch: ${w.what} not confirmed by the database`, code < 0 ? 'no answer' : `HTTP ${code}`);
  return !code;
}
/** Does the writes; those not confirmed stay in `owed`. */
async function writeAll(d: PushDeps, owed: Owed, writes: Write[]): Promise<boolean> {
  let all = true;
  for (const w of writes) if (!(await write(d, w))) { owed.push(w); all = false; }
  return all;
}
const count = (owed: Owed): Counts => {
  const out: Counts = {};
  for (const w of owed) out[w.what] = (out[w.what] ?? 0) + (w.sent?.length ?? 1);
  return out;
};

/** What was left from earlier runs: each once, before anything new is sent. */
async function writeOwed(d: PushDeps, owed: Owed): Promise<void> {
  for (const w of [...owed]) if (!(await once(d, w))) owed.splice(owed.indexOf(w), 1);
}

/**
 * Claims a batch (reserved for push.claim_minutes so an overlapping run can't send it too), sends it, and marks only
 * the notifications that are finished (external review T4: marking before sending lost them on a 429/5xx). The rest
 * are tried again once the claim runs out, up to push.max_attempts times. Repeats while full batches keep coming.
 * `sent` = messages Expo accepted. What the database has not confirmed stands in `owed`.
 */
export async function sendPending(d: PushDeps, owed: Owed): Promise<{ sent: number; removed: number; retry: number; errors: Counts }> {
  const total = { sent: 0, removed: 0, retry: 0, errors: {} as Counts };
  const add = (code: string, n: number) => void (total.errors[code] = (total.errors[code] ?? 0) + n);
  await writeOwed(d, owed);
  for (let round = 0; round < MAX_BATCHES_PER_RUN; round++) {
    const claim = await d.rest('rpc/claim_push_batch', { method: 'POST', body: JSON.stringify({ p_limit: 500 }) });
    if (!claim.ok) throw new Error(`claim_push_batch failed (HTTP ${claim.status})`);
    const claimed = (await claim.json()) as PendingNotification[];
    if (!Array.isArray(claimed) || claimed.length === 0) break;
    // Finished in an earlier run, but the database does not know it yet: only written again, never sent again.
    const finished = new Set(owed.flatMap((w) => w.sent ?? []));
    const pending = claimed.filter((n) => !finished.has(n.id));
    const users = [...new Set(pending.map((n) => n.user_id))];
    // Only phones whose sign-in session is still alive (B1: a signed-out phone must not get the account's notifications).
    const targets = await d.rest('rpc/push_targets', { method: 'POST', body: JSON.stringify({ p_users: users }) });
    const tokens = targets.ok ? ((await targets.json()) as { token: string; user_id: string }[]) : null;
    if (!Array.isArray(tokens)) throw new Error(`push_targets failed (HTTP ${targets.status})`);
    const byUser = new Map<string, string[]>();
    for (const t of tokens) byUser.set(t.user_id, [...(byUser.get(t.user_id) ?? []), t.token]);

    const batches = chunk(buildPushMessages(pending, byUser));
    const results: (PushTicket[] | null)[] = [];
    const dead: string[] = [];
    const track: { ticket_id: string; token: string }[] = [];
    for (const batch of batches) {
      let tickets: PushTicket[] | null = null;
      try {
        const res = await d.expo('send', batch);
        if (res.ok) {
          // Expo answered 200, so it has them. An answer that cannot be read is an error to report, not a reason to send again.
          const data = await res.json().then((j) => (j as { data?: PushTicket[] }).data, () => undefined);
          tickets = Array.isArray(data) ? data : batch.map(() => ({ status: 'error', details: { error: 'unreadable_answer' } }));
        } else {
          d.log('push-dispatch: Expo send returned HTTP', res.status);
          add(`http_${res.status}`, batch.length);
        }
      } catch {
        add('network', batch.length);
      }
      results.push(tickets);
      if (!tickets) continue;
      for (const [code, n] of Object.entries(ticketErrorCodes(tickets))) add(code, n);
      dead.push(...deadTokens(batch, tickets));
      track.push(...receiptsToTrack(batch, tickets));
      total.sent += tickets.filter((t) => t.status === 'ok').length;
    }
    const { done, retry } = deliveryOutcome(pending.map((n) => n.id), batches, results);
    const marked = await writeAll(d, owed, markSent(done));
    await writeAll(d, owed, [
      ...(track.length ? [{ what: 'receipts', path: 'push_receipts', init: { method: 'POST', body: JSON.stringify(track), headers: { prefer: 'return=minimal,resolution=ignore-duplicates' } } } as Write] : []),
      ...dropTokens(dead),
    ]);
    total.removed += dead.length;
    total.retry += retry.length;
    if (!marked) break; // nothing more is sent while it cannot be written down
    if (claimed.length < 500) break;
  }
  if (Object.keys(total.errors).length) d.log('push-dispatch: send errors', JSON.stringify(total.errors));
  return total;
}

/** Receipts are ready after a few minutes; Expo keeps them for a day. */
export async function checkReceipts(d: PushDeps, owed: Owed): Promise<{ checked: number; errors: Counts }> {
  const before = new Date(Date.now() - 15 * 60_000).toISOString();
  const read = await d.rest(`push_receipts?created_at=lt.${before}&select=ticket_id,token&order=created_at&limit=300`);
  const rows = read.ok ? ((await read.json()) as { ticket_id: string; token: string }[]) : null;
  if (!Array.isArray(rows)) throw new Error(`reading push_receipts failed (HTTP ${read.status})`);
  if (rows.length === 0) return { checked: 0, errors: {} };
  const res = await d.expo('receipts', { ids: rows.map((r) => r.ticket_id) });
  if (!res.ok) {
    d.log('push-dispatch: Expo receipts returned HTTP', res.status);
    return { checked: 0, errors: { [`receipts_http_${res.status}`]: rows.length } };
  }
  const receipts = ((await res.json()) as { data?: Record<string, { status: string; details?: { error?: string } }> }).data ?? {};
  const { errors, dead, done } = readReceipts(rows, receipts);
  // Done receipts, plus any Expo no longer has (older than a day), are removed. First the phones that are gone: their
  // receipts stay for the next run when that is not confirmed.
  const stale = new Date(Date.now() - 24 * 3600_000).toISOString();
  if (await writeAll(d, owed, dropTokens(dead))) {
    await writeAll(d, owed, [
      ...chunk(done, IDS_PER_WRITE).map((ids): Write => ({ what: 'receipts_done', path: `push_receipts?ticket_id=in.(${quoted(ids)})`, init: { method: 'DELETE', headers: minimal } })),
      { what: 'receipts_done', path: `push_receipts?created_at=lt.${stale}`, init: { method: 'DELETE', headers: minimal } },
    ]);
  }
  if (Object.keys(errors).length) d.log('push-dispatch: receipt errors', JSON.stringify(errors));
  return { checked: done.length, errors };
}

/** One run. `status` 500 when anything is not confirmed, so a failed write never looks like a good run. */
export async function dispatch(d: PushDeps, owed: Owed): Promise<{ status: number; body: Record<string, unknown> }> {
  const sent = await sendPending(d, owed);
  const receipts = await checkReceipts(d, owed);
  const unconfirmed = count(owed);
  const status = owed.length ? 500 : 200;
  if (owed.length) d.log('push-dispatch: not confirmed by the database, tried again next time', JSON.stringify(unconfirmed));
  return { status, body: { ...sent, unconfirmed, receipts } };
}
