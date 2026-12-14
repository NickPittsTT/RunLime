import { expect, test } from '@playwright/test';
import { PHOTO_WITH_GPS, SUPABASE_URL, admin, signInAdmin, signedInUser } from './helpers';

// Slice 6.29 (owner message 2026-12-13-07): pilot feedback with a screenshot, the pilot survey and usage counts.
test('feedback (6.29): a screenshot is stored without metadata; the admin reads it and closes it', async ({ browser }) => {
  const who = `Feedback Runner ${Date.now() % 100000}`;
  const text = `The heat guide was confusing ${Date.now()}`;
  const runner = await signedInUser(who);
  const form = new FormData();
  form.append('screenshot', new Blob([PHOTO_WITH_GPS], { type: 'image/jpeg' }), 's.jpg');
  form.append('category', 'confusing');
  form.append('message', text);
  form.append('screen', 'heat-guide');
  form.append('app_version', '1.0.0');
  form.append('platform', 'android');
  form.append('device_model', 'Xiaomi Redmi Note 13');
  const up = await fetch(`${SUPABASE_URL}/functions/v1/feedback`, { method: 'POST', headers: { authorization: `Bearer ${runner.token}` }, body: form });
  expect(up.status).toBe(200);
  const { id, screenshot } = (await up.json()) as { id: string; screenshot: boolean };
  expect(screenshot).toBe(true);

  const db = admin();
  const row = (await db.from('feedback').select('screenshot_path, screen, device_model').eq('id', id).single()).data!;
  expect(row).toMatchObject({ screen: 'heat-guide', device_model: 'Xiaomi Redmi Note 13' });
  const { data: file } = await db.storage.from('feedback-screenshots').download(row.screenshot_path!);
  const bytes = Buffer.from(await file!.arrayBuffer());
  expect(bytes.includes(Buffer.from('Exif'))).toBe(false);
  expect(bytes.includes(Buffer.from('home address'))).toBe(false);
  // The sender can't read the screenshot bucket directly (only admins, through signed links).
  expect((await runner.client.storage.from('feedback-screenshots').download(row.screenshot_path!)).error).not.toBeNull();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/feedback');
  await expect(page.getByTestId('feedback-count')).toBeVisible();
  const item = page.getByTestId('feedback-item').filter({ hasText: text });
  await expect(item).toContainText(`Confusing · ${who}`);
  await expect(item).toContainText('screen heat-guide · android · app 1.0.0 · Xiaomi Redmi Note 13');
  await expect(item.getByRole('link', { name: /Open screenshot/ })).toHaveAttribute('href', /feedback-screenshots/);
  await item.getByLabel('Closing note (optional)').fill('Clearer wording in the next build');
  await item.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByTestId('feedback-item').filter({ hasText: text })).toHaveCount(0);
  await ctx.close();

  // Before account deletion the app removes the screenshot files.
  const del = await fetch(`${SUPABASE_URL}/functions/v1/feedback`, {
    method: 'POST',
    headers: { authorization: `Bearer ${runner.token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'delete_all' }),
  });
  expect(del.status).toBe(200);
  expect((await db.storage.from('feedback-screenshots').download(row.screenshot_path!)).error).not.toBeNull();
});

test('survey (6.29): a runner answers an open survey once; the admin downloads results without names', async ({ browser }) => {
  const db = admin();
  const title = `E2E survey ${Date.now()}`;
  const { data: survey } = await db
    .from('surveys')
    .insert({
      title,
      questions: [
        { id: 'ease', kind: 'single', text: 'How easy was it?', options: ['Easy', 'Hard'] },
        { id: 'other', kind: 'text', text: 'Anything else?' },
      ],
      opens_at: new Date(Date.now() - 60_000).toISOString(),
    })
    .select('id')
    .single();
  const who = `Survey Runner ${Date.now() % 100000}`;
  const runner = await signedInUser(who);
  const { data: open } = await runner.client.rpc('my_open_survey');
  expect((open as { id: string }[]).some((s) => s.id === survey!.id)).toBe(true);
  expect((await runner.client.rpc('submit_survey_response', { p_survey: survey!.id, p_answers: { ease: 'Easy', other: '=SUM(A1)' } })).error).toBeNull();
  expect((await runner.client.rpc('submit_survey_response', { p_survey: survey!.id, p_answers: {} })).error?.code).toBe('23505');

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/surveys');
  const card = page.getByTestId('survey').filter({ hasText: title });
  await expect(card).toContainText('1 answer');
  const csv = await page.request.get(`/admin/surveys/${survey!.id}/results.csv`);
  expect(csv.status()).toBe(200);
  const body = await csv.text();
  expect(body).toContain('"How easy was it?"');
  expect(body).toContain('"Easy"');
  expect(body).toContain(`"'=SUM(A1)"`); // never runs as a formula
  expect(body).not.toContain(who);
  await ctx.close();
});

test('usage (6.29): totals only, shown on the admin Usage page', async ({ browser }) => {
  const runner = await signedInUser(`Usage Runner ${Date.now() % 100000}`);
  const { data: n, error } = await runner.client.rpc('record_usage', { p_counts: { 'screen:heat-guide': 2, 'run.start.walk': 1 } });
  expect(error).toBeNull();
  expect(n).toBe(2);
  expect((await runner.client.from('usage_daily').select('feature')).data ?? []).toEqual([]);

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/usage?days=7');
  await expect(page.getByRole('rowheader', { name: 'Walks started' })).toBeVisible();
  await expect(page.getByRole('rowheader', { name: 'heat-guide' })).toBeVisible();
  await ctx.close();
});
