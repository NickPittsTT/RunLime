import { expect, test } from '@playwright/test';
import { admin, PHOTO_WITH_GPS, SUPABASE_URL, signedInUser, signInAdmin } from './helpers';

// Slice 6.27 (owner message 2026-12-13-05): two runners chat; a photo loses its location data; a report shows the
// admin only the reported message and the ones before it (each view audit-logged); the admin removes the message
// and suspends chat; the data download has the messages.
test('chat (6.27): message request, EXIF removed, report → limited admin view → audit → actions', async ({ browser }) => {
  const db = admin();
  const ana = await signedInUser('Ana Chat');
  const ben = await signedInUser('Ben Chat');

  // Not following each other: Ana's chat reaches Ben as a request.
  const { data: convId, error: startErr } = await ana.client.rpc('start_direct_chat', { p_user: ben.id });
  expect(startErr).toBeNull();
  for (const text of ['Hi Ben', 'Running Sunday?', 'Here is the route www.example.org/loop', 'You are useless, quit running']) {
    const { error } = await ana.client.rpc('send_chat_message', { p_conversation: convId, p_body: text });
    expect(error).toBeNull();
  }
  const { data: requests } = await ben.client.rpc('chat_inbox', { p_requests: true });
  expect((requests as unknown[]).length).toBe(1);
  await ben.client.rpc('answer_chat_request', { p_conversation: convId, p_accept: true });

  // A photo with GPS EXIF: stored without it.
  const form = new FormData();
  form.append('image', new Blob([PHOTO_WITH_GPS], { type: 'image/jpeg' }), 'p.jpg');
  form.append('conversation_id', String(convId));
  const up = await fetch(`${SUPABASE_URL}/functions/v1/chat-images`, { method: 'POST', headers: { authorization: `Bearer ${ana.token}` }, body: form });
  expect(up.status).toBe(200);
  const { path } = (await up.json()) as { path: string };
  const { data: file } = await db.storage.from('chat-images').download(path);
  const bytes = Buffer.from(await file!.arrayBuffer());
  expect(bytes.includes(Buffer.from('Exif'))).toBe(false);
  expect(bytes.includes(Buffer.from('home address'))).toBe(false);

  // Someone outside the chat can't read it.
  const gil = await signedInUser('Gil Chat');
  const { data: peek } = await gil.client.from('messages').select('id').eq('conversation_id', convId);
  expect(peek).toEqual([]);

  // Ben reports the last text message.
  const { data: thread } = await ben.client.rpc('chat_messages', { p_conversation: convId });
  const messages = (thread as { messages: { id: string; body: string | null }[] }).messages;
  const bad = messages.find((m) => m.body === 'You are useless, quit running')!;
  const detail = `Insulting me ${Date.now()}`;
  const { data: reportId, error: repErr } = await ben.client.rpc('report_chat', { p_category: 'harassment', p_message: bad.id, p_conversation: null, p_details: detail });
  expect(repErr).toBeNull();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/chat-reports');
  const card = page.getByTestId('chat-report').filter({ hasText: detail });
  await expect(card).toContainText('Bullying or harassment');
  await expect(card).toContainText('About Ana Chat');
  await expect(card).not.toContainText('quit running'); // nothing shown until the admin opens it
  await card.getByRole('link', { name: 'View the reported messages' }).click();
  const evidence = page.getByTestId('chat-evidence');
  await expect(evidence).toContainText('You are useless, quit running');
  await expect(evidence).toContainText('Hi Ben');
  const { count: views } = await db.from('chat_report_views').select('id', { count: 'exact', head: true }).eq('report_id', String(reportId));
  expect(views).toBe(1);
  // (The audit-log row for each view is checked in pgTAP 050; the audit schema isn't exposed over the API.)

  await evidence.locator('li', { hasText: 'quit running' }).getByRole('button', { name: 'Remove message' }).click();
  await expect(page.getByText(/Message removed/)).toBeVisible();
  const { data: removed } = await db.from('messages').select('removed_by_admin_at').eq('id', bad.id).single();
  expect(removed!.removed_by_admin_at).not.toBeNull();

  await page.getByLabel('Reason (kept in the audit log)').fill('Insults in chat');
  await page.getByRole('button', { name: 'Suspend chat' }).click();
  await expect(page.getByText('Chat suspended.')).toBeVisible();
  const { error: sendErr } = await ana.client.rpc('send_chat_message', { p_conversation: convId, p_body: 'hello?' });
  expect(sendErr?.hint).toBe('chat_suspended');

  await page.getByRole('button', { name: 'Close as handled' }).click();
  await expect(page.getByText('Report closed as handled.')).toBeVisible();
  await ctx.close();

  // Data download: Ana's own messages are in it.
  const { data: exported } = await ana.client.rpc('export_my_data');
  expect(JSON.stringify((exported as { chats: unknown }).chats)).toContain('Running Sunday?');
});
