import { describe, expect, it } from 'vitest';
import { confirmWrite, rowsOf, dailySummaryEmail, sendEachThenMark, storageWarningEmail, URGENT_CATEGORIES, urgentEmail } from '../../../supabase/functions/_shared/alerts';

const q = 'https://site.example/admin/reports';

describe('admin alert emails', () => {
  it('child-safety email: urgent subject, link, no report text or names', () => {
    const e = urgentEmail({ id: 'r1', category: 'child_safety', target_kind: 'profile_photo', created_at: '2026-10-18T14:05:00Z' }, q);
    expect(e.subject).toBe('Urgent RunLime report: a child may be at risk');
    expect(e.text).toContain('received Sun, 18 Oct, 10:05 am');
    expect(e.text).toContain('about a profile photo');
    expect(e.text).toContain(q);
    expect(e.text).toContain('999');
  });
  it('daily summary counts by category and names the oldest; nothing to send → null', () => {
    expect(dailySummaryEmail([], q)).toBeNull();
    const e = dailySummaryEmail(
      [
        { id: '1', category: 'spam', target_kind: 'profile', created_at: '2026-10-18T12:00:00Z' },
        { id: '2', category: 'spam', target_kind: 'club', created_at: '2026-10-18T09:00:00Z' },
        { id: '3', category: 'harassment', target_kind: 'profile', created_at: '2026-10-18T15:00:00Z' },
      ],
      q,
    )!;
    expect(e.subject).toBe('RunLime: 3 new reports to review');
    expect(e.text).toMatch(/• Spam or scam: 2\n• Bullying or harassment: 1/);
    expect(e.text).toContain('Oldest: received Sun, 18 Oct, 5:00 am');
    expect(e.text).toContain('48 hours');
  });
});

describe('photo reports (6.7)', () => {
  it('"photo of me" and "child identifiable" are urgent and say the photo is hidden', () => {
    expect(URGENT_CATEGORIES).toEqual(['child_safety', 'child_identifiable', 'photo_of_me', 'minor_involved', 'chat_sexual_content']);
    const e = urgentEmail({ id: 'r2', category: 'child_identifiable', target_kind: 'photo', created_at: '2026-12-12T14:05:00Z' }, q);
    expect(e.subject).toBe('Urgent RunLime report: a child is identifiable in this photo (photo hidden)');
    expect(e.text).toContain('about a photo');
    expect(e.text).toContain('stays hidden until you review it');
    expect(urgentEmail({ id: 'r3', category: 'photo_of_me', target_kind: 'photo', created_at: '2026-12-12T14:05:00Z' }, q).subject).toContain('this is a photo of me');
  });
});

describe('chat reports (6.27, message 2026-12-13-05)', () => {
  it('"may involve a minor" uses the child-safety alert and links to the chat reports page', () => {
    const e = urgentEmail({ id: 'r4', category: 'minor_involved', target_kind: 'message', created_at: '2026-12-14T14:05:00Z' }, q);
    expect(e.subject).toBe('Urgent RunLime report: a child may be at risk');
    expect(e.text).toContain('"May involve a minor"');
    expect(e.text).toContain('about a chat message');
    expect(e.text).toContain('https://site.example/admin/chat-reports');
    expect(e.text).toContain('999');
  });
  it('sexual content in a chat is urgent, says only the reported messages are shown, and never mentions a hidden photo', () => {
    const e = urgentEmail({ id: 'r5', category: 'chat_sexual_content', target_kind: 'conversation', created_at: '2026-12-14T14:05:00Z' }, q);
    expect(e.subject).toBe('Urgent RunLime report: sexual content in a chat');
    expect(e.text).toContain('about a chat conversation');
    expect(e.text).toContain('Only the reported messages');
    expect(e.text).not.toContain('photo');
    expect(e.text).toContain('/admin/chat-reports');
  });
});

describe('urgent alerts are sent and marked one at a time (B12, message 2026-12-12-03 §2f)', () => {
  it('an SMTP failure part-way keeps the alerts already sent marked, so they are never sent twice', async () => {
    const sent: number[] = [];
    const marked: number[] = [];
    const send = async (n: number) => {
      if (n === 3) throw new Error('SMTP 451');
      sent.push(n);
    };
    const mark = async (n: number) => void marked.push(n);
    const first = await sendEachThenMark([1, 2, 3, 4], send, mark);
    expect(first.sent).toBe(2);
    expect(String(first.error)).toContain('451');
    expect(marked).toEqual([1, 2]);
    // next run: only the unmarked ones are queued again
    const second = await sendEachThenMark([3, 4].filter((n) => !marked.includes(n)), async (n) => void sent.push(n), mark);
    expect(second).toEqual({ sent: 2, error: null });
    expect(sent).toEqual([1, 2, 3, 4]); // each exactly once
  });

  it('free-plan warning (owner, 14 Dec): only past the threshold; names what is full', () => {
    const base = { file_bytes: 300 * 1048576, file_limit: 1024 * 1048576, file_percent: 29.3, file_warn: false, db_bytes: 20 * 1048576, db_limit: 500 * 1048576, db_percent: 4, db_warn: false, warn_percent: 80 };
    expect(storageWarningEmail(base, 'https://site.example/admin')).toBeNull();
    expect(storageWarningEmail(null, 'x')).toBeNull();
    const e = storageWarningEmail({ ...base, file_bytes: 860 * 1048576, file_percent: 84, file_warn: true }, 'https://site.example/admin')!;
    expect(e.subject).toBe('RunLime: the free Supabase plan is almost full');
    expect(e.text).toContain('File storage (photos, chat images, screenshots): 860 MB of 1024 MB (84%)');
    expect(e.text).not.toContain('Database:');
    expect(e.text).toContain('Supabase Pro');
    expect(e.text).toContain('https://site.example/admin');
  });
});

describe('IR13-07: an answer of the database that failed is never taken as good', () => {
  const r = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
  it('a failed read is an error, not "no reports"; a real empty answer is empty', async () => {
    await expect(rowsOf('reading the reports', r(500, { message: 'x' }))).rejects.toThrow('reading the reports failed (500)');
    await expect(rowsOf('reading the reports', r(200, []))).resolves.toEqual([]);
  });
  it('marking an email as sent is tried again by itself, and reported when it stays failed', async () => {
    let n = 0;
    await confirmWrite('marking', async () => (++n < 3 ? r(500, null) : r(204, null)), async () => undefined);
    expect(n).toBe(3);
    n = 0;
    await expect(confirmWrite('marking', async () => { n++; throw new Error('net'); }, async () => undefined)).rejects.toThrow('marking failed (no answer)');
    expect(n).toBe(4);
  });
});
