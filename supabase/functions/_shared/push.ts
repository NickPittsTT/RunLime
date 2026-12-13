// Builds Expo push messages from in-app notifications (no npm imports; unit-tested from packages/shared).

export interface PendingNotification {
  id: string;
  user_id: string;
  kind: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
}

export interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  /** Must match PUSH_CHANNEL_ID in the app (created at start; Android drops notifications for unknown channels). */
  channelId: 'race-alerts';
  /** FCM high priority: delivered promptly to a locked phone (normal priority can wait for Doze maintenance windows). */
  priority: 'high';
}

/** One message per (notification × the person's phones). Text is truncated for phone banners. */
export function buildPushMessages(notifications: PendingNotification[], tokensByUser: Map<string, string[]>): ExpoMessage[] {
  const out: ExpoMessage[] = [];
  for (const n of notifications) {
    for (const to of tokensByUser.get(n.user_id) ?? []) {
      out.push({
        to,
        title: n.title.slice(0, 120),
        body: n.body.slice(0, 240),
        data: { ...n.data, kind: n.kind, notification_id: n.id },
        sound: 'default',
        channelId: 'race-alerts',
        priority: 'high',
      });
    }
  }
  return out;
}

/** Expo accepts at most 100 messages per request. */
export function chunk<T>(items: T[], size = 100): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/** Tokens Expo says are no longer valid (app uninstalled), from a ticket list aligned with the messages sent. */
export function deadTokens(messages: ExpoMessage[], tickets: { status: string; details?: { error?: string } }[]): string[] {
  return tickets.flatMap((t, i) => (t.status === 'error' && t.details?.error === 'DeviceNotRegistered' && messages[i] ? [messages[i]!.to] : []));
}

export interface PushTicket {
  status: string;
  id?: string;
  message?: string;
  details?: { error?: string };
}

/** Error codes in a ticket list (for logs; never the tokens). */
export function ticketErrorCodes(tickets: PushTicket[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of tickets) if (t.status === 'error') out[t.details?.error ?? 'unknown'] = (out[t.details?.error ?? 'unknown'] ?? 0) + 1;
  return out;
}

/** Ticket ids to check receipts for later, with the token each one went to. */
export function receiptsToTrack(messages: ExpoMessage[], tickets: PushTicket[]): { ticket_id: string; token: string }[] {
  return tickets.flatMap((t, i) => (t.status === 'ok' && t.id && messages[i] ? [{ ticket_id: t.id, token: messages[i]!.to }] : []));
}

/** From Expo receipts: error counts by code and tokens to drop (DeviceNotRegistered). */
export function readReceipts(
  rows: { ticket_id: string; token: string }[],
  receipts: Record<string, { status: string; details?: { error?: string } }>,
): { errors: Record<string, number>; dead: string[]; done: string[] } {
  const errors: Record<string, number> = {};
  const dead: string[] = [];
  const done: string[] = [];
  for (const r of rows) {
    const rec = receipts[r.ticket_id];
    if (!rec) continue;
    done.push(r.ticket_id);
    if (rec.status === 'error') {
      const code = rec.details?.error ?? 'unknown';
      errors[code] = (errors[code] ?? 0) + 1;
      if (code === 'DeviceNotRegistered') dead.push(r.token);
    }
  }
  return { errors, dead, done };
}

/** Ticket errors worth trying again later (Expo's rate limit); every other error is final. */
const RETRYABLE_TICKET_ERRORS = new Set(['MessageRateExceeded']);

/**
 * External review T4 (message 2026-12-12-03 §2e): which notifications are finished (mark push_sent_at) and which
 * should be tried again. `results[i]` is the outcome for `batches[i]`: Expo's tickets, or null when the request failed
 * (network error, HTTP 429/5xx). A notification is retried only when none of its messages got through and at least
 * one failed in a retryable way, so a phone that already received it never gets it twice. Notifications with no
 * phone to send to are finished.
 */
export function deliveryOutcome(
  notificationIds: string[],
  batches: ExpoMessage[][],
  results: (PushTicket[] | null)[],
): { done: string[]; retry: string[] } {
  const delivered = new Set<string>();
  const retryable = new Set<string>();
  batches.forEach((batch, b) => {
    const tickets = results[b];
    batch.forEach((m, i) => {
      const id = String(m.data.notification_id);
      const t = tickets?.[i];
      if (!tickets || !t) retryable.add(id);
      else if (t.status === 'ok') delivered.add(id);
      else if (RETRYABLE_TICKET_ERRORS.has(t.details?.error ?? '')) retryable.add(id);
    });
  });
  const retry = notificationIds.filter((id) => retryable.has(id) && !delivered.has(id));
  const again = new Set(retry);
  return { done: notificationIds.filter((id) => !again.has(id)), retry };
}
