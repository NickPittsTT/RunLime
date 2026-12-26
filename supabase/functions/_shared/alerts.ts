// Admin alert emails for new reports (no npm imports; unit-tested from packages/shared). Emails carry the category,
// what was reported (a profile, a photo …) and when — never the report text or anyone's name: details stay in the
// admin console.

export interface AlertReport {
  id: string;
  category: string;
  target_kind: string;
  created_at: string;
}

export const CATEGORY_LABELS: Record<string, string> = {
  child_safety: 'A child may be at risk',
  child_identifiable: 'A child is identifiable in this photo',
  photo_of_me: 'This is a photo of me',
  sexual_content: 'Nudity or sexual content',
  harassment: 'Bullying or harassment',
  hate_or_violence: 'Hate or violence',
  impersonation: 'Pretending to be someone else',
  spam: 'Spam or scam',
  minor_involved: 'May involve a minor',
  chat_sexual_content: 'Sexual content in a chat',
  other: 'Something else',
};
const TARGETS: Record<string, string> = { general: 'a general safety concern', profile: 'a profile', profile_photo: 'a profile photo', club: 'a club', event: 'a race listing', photo: 'a photo', comment: 'a comment on a photo', message: 'a chat message', conversation: 'a chat conversation' };
/** Sent at once (the photo is hidden until reviewed for the two photo reasons). Same list as public.report_is_urgent. */
export const URGENT_CATEGORIES = ['child_safety', 'child_identifiable', 'photo_of_me', 'minor_involved', 'chat_sexual_content'];
/** Child-safety wording (police number, "come first"): the photo reason and the chat reason "May involve a minor". */
const CHILD_SAFETY = ['child_safety', 'minor_involved'];
const CHAT_TARGETS = ['message', 'conversation'];

const when = (iso: string) =>
  new Intl.DateTimeFormat('en-TT', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Port_of_Spain' }).format(new Date(iso));

export interface Email {
  subject: string;
  text: string;
}

export function urgentEmail(r: AlertReport, queueUrl: string): Email {
  const chat = CHAT_TARGETS.includes(r.target_kind);
  // Chat reports go to their own admin page (reported messages only; every view is logged).
  const queue = chat ? queueUrl.replace(/\/admin\/reports$/, '/admin/chat-reports') : queueUrl;
  if (chat && !CHILD_SAFETY.includes(r.category)) {
    const label = CATEGORY_LABELS[r.category] ?? r.category;
    return {
      subject: `Urgent RunLime report: ${label.toLowerCase()}`,
      text: [
        `A report "${label}" was received ${when(r.created_at)} (Port of Spain time).`,
        `It is about ${TARGETS[r.target_kind]}. Only the reported messages and the ones just before them are shown to admins.`,
        '',
        `Review it now in the admin console: ${queue}`,
        '',
        'The report details are only in the admin console. Please do not forward this email.',
      ].join('\n'),
    };
  }
  if (!CHILD_SAFETY.includes(r.category)) {
    // Photo reasons (owner 2026-12-11-03): the photo is already hidden; it stays hidden until an admin reviews it.
    const label = CATEGORY_LABELS[r.category] ?? r.category;
    return {
      subject: `Urgent RunLime report: ${label.toLowerCase()} (photo hidden)`,
      text: [
        `A report "${label}" was received ${when(r.created_at)} (Port of Spain time).`,
        `It is about ${TARGETS[r.target_kind] ?? 'something in the app'}. The photo was hidden at once and stays hidden until you review it.`,
        '',
        `Review it now in the admin console: ${queueUrl}`,
        '',
        'The report details are only in the admin console. Please do not forward this email.',
      ].join('\n'),
    };
  }
  return {
    subject: 'Urgent RunLime report: a child may be at risk',
    text: [
      `A report in the category "${CATEGORY_LABELS[r.category] ?? CATEGORY_LABELS.child_safety}" was received ${when(r.created_at)} (Port of Spain time).`,
      `It is about ${TARGETS[r.target_kind] ?? 'something in the app'}.`,
      '',
      `Review it now in the admin console: ${queue}`,
      'Child-safety reports come first (Moderation Policy). If a child is in immediate danger, call the police on 999.',
      '',
      'The report details are only in the admin console. Please do not forward this email.',
    ].join('\n'),
  };
}

export function dailySummaryEmail(reports: AlertReport[], queueUrl: string): Email | null {
  if (reports.length === 0) return null;
  const counts = new Map<string, number>();
  for (const r of reports) counts.set(r.category, (counts.get(r.category) ?? 0) + 1);
  const oldest = reports.reduce((a, b) => (a.created_at < b.created_at ? a : b));
  const n = reports.length;
  return {
    subject: `RunLime: ${n} new report${n === 1 ? '' : 's'} to review`,
    text: [
      `${n} new report${n === 1 ? '' : 's'} since the last summary:`,
      ...[...counts.entries()].sort((a, b) => b[1] - a[1]).map(([c, k]) => `• ${CATEGORY_LABELS[c] ?? c}: ${k}`),
      '',
      `Oldest: received ${when(oldest.created_at)} (Port of Spain time). We promise a review within 48 hours of each report.`,
      `Review them in the admin console: ${queueUrl}`,
      '',
      'Report details are only in the admin console.',
    ].join('\n'),
  };
}

/**
 * B12 (message 2026-12-12-03 §2f): send each urgent alert on its own and mark it emailed straight after, so an SMTP
 * failure part-way never re-sends the alerts that already went out. Stops at the first failure (the rest are retried
 * on the next run, a minute later). Returns how many were sent and marked, and the first error if any.
 */
export async function sendEachThenMark<T>(
  items: T[],
  send: (item: T) => Promise<void>,
  mark: (item: T) => Promise<void>,
): Promise<{ sent: number; error: unknown }> {
  let sent = 0;
  for (const item of items) {
    try {
      await send(item);
    } catch (error) {
      return { sent, error };
    }
    await mark(item);
    sent++;
  }
  return { sent, error: null };
}

type DbReply = { ok: boolean; status: number; json: () => Promise<unknown> };
/** IR13-07: a read that failed is an error, never "no reports". */
export async function rowsOf<T>(what: string, res: DbReply): Promise<T[]> {
  const rows = res.ok ? await res.json() : null;
  if (!Array.isArray(rows)) throw new Error(`${what} failed (${res.status})`);
  return rows as T[];
}
/** IR13-07: writing down that an email went out is tried again by itself, so the email is not sent twice for it. Rejects when it stays unconfirmed. */
export async function confirmWrite(what: string, write: () => Promise<{ ok: boolean; status: number }>, wait: (ms: number) => Promise<unknown>): Promise<void> {
  let answer = 'no answer';
  for (const ms of [0, 500, 2_000, 5_000]) {
    if (ms) await wait(ms);
    const res = await write().catch(() => null);
    if (res?.ok) return;
    answer = res ? String(res.status) : 'no answer';
  }
  throw new Error(`${what} failed (${answer})`);
}

export interface StorageUsage {
  file_bytes: number;
  file_limit: number;
  file_percent: number;
  file_warn: boolean;
  db_bytes: number;
  db_limit: number;
  db_percent: number;
  db_warn: boolean;
  warn_percent: number;
}

/** Owner, 14 Dec: daily warning while file storage or the database is past storage.warn_percent of the free limits. */
export function storageWarningEmail(u: StorageUsage | null, consoleUrl: string): Email | null {
  if (!u || (!u.file_warn && !u.db_warn)) return null;
  const mb = (b: number) => `${Math.round(b / 1048576)} MB`;
  const lines: string[] = [];
  if (u.file_warn) lines.push(`• File storage (photos, chat images, screenshots): ${mb(u.file_bytes)} of ${mb(u.file_limit)} (${u.file_percent}%)`);
  if (u.db_warn) lines.push(`• Database: ${mb(u.db_bytes)} of ${mb(u.db_limit)} (${u.db_percent}%)`);
  return {
    subject: 'RunLime: the free Supabase plan is almost full',
    text: [
      `RunLime has passed ${u.warn_percent}% of a free-plan limit:`,
      ...lines,
      '',
      'Owner decision (14 Dec): move to Supabase Pro when a warning fires. Until then new uploads may start failing once a limit is reached.',
      `Details in the admin console: ${consoleUrl}`,
      '',
      'This email repeats each day while the warning lasts.',
    ].join('\n'),
  };
}
