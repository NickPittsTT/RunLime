import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { admin, signInAdmin, signedInUser } from './helpers';

test('speed review (6.1): a fast-split run waits in the queue with numbers only; an admin approves it with a note; verifying a runner needs a note', async ({ browser }) => {
  const who = `Quick Runner ${Date.now() % 100000}`;
  const runner = await signedInUser(who);
  const id = randomUUID();
  const start = new Date(Date.now() - 20 * 60_000);
  const { error } = await runner.client.rpc('upsert_run', {
    p_run: { id, started_at: start.toISOString(), ended_at: new Date(start.getTime() + 16 * 60_000).toISOString(), distance_m: 5000, moving_seconds: 950, elapsed_seconds: 950, avg_pace_sec_per_km: 190, splits: [200, 170, 195, 195, 190] },
  });
  expect(error).toBeNull();
  expect((await runner.client.from('runs').select('speed_status').eq('id', id).single()).data!.speed_status).toBe('review');

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/speed');
  await expect(page.getByTestId('speed-review-count')).toBeVisible();
  const item = page.getByTestId('speed-review').filter({ hasText: who });
  await expect(item).toContainText('5.00 km');
  await expect(item).toContainText('km 2 2:50');
  await expect(item.locator('canvas, svg[aria-label*="route" i]')).toHaveCount(0);
  await item.getByLabel('Note (kept in the audit log)').fill('Splits consistent, club 5K');
  await item.getByRole('button', { name: 'Approve (counts)' }).click();
  await expect(page.getByText('Approved: this run now counts.')).toBeVisible();

  await page.goto(`/admin/users?q=${encodeURIComponent(who)}`);
  const row = page.getByRole('row').filter({ hasText: who });
  await row.getByLabel(`Note for ${who}`).fill('National squad member');
  await row.getByRole('button', { name: `Verify ${who}` }).click();
  await expect(row.getByText('Verified runner', { exact: true })).toBeVisible();
  await ctx.close();

  expect((await runner.client.from('runs').select('speed_status').eq('id', id).single()).data!.speed_status).toBe('approved');
  expect((await admin().from('verified_runners').select('note').eq('user_id', runner.id).single()).data!.note).toBe('National squad member');
});

test('speed review (6.2): a fast typed-in community time joins the same queue and is approved with a note', async ({ browser }) => {
  const db = admin();
  const { data: area } = await db.from('regions').select('id').eq('kind', 'area').limit(1).single();
  const name = `E2E Board 10K ${Date.now()}`;
  const { data: ev } = await db
    .from('events')
    .insert({ listing_source: 'runlime', slug: `e2e-board-${Date.now()}`, name, starts_at: new Date(Date.now() - 60 * 60_000).toISOString(), region_id: area!.id, venue_name: 'Savannah', start_lat: 10.67, start_lng: -61.51, registration_url: 'https://example.org/r', status: 'published', published_at: new Date().toISOString() })
    .select('id')
    .single();
  await db.from('event_distances').insert({ event_id: ev!.id, distance_km: 10, label: '10K' });
  const who = `Board Runner ${Date.now() % 100000}`;
  const runner = await signedInUser(who);
  await db.from('check_ins').insert({ user_id: runner.id, event_id: ev!.id, status: 'manual', reason: 'E2E' });
  const { data: timeId, error } = await runner.client.rpc('share_community_time', { p_event: ev!.id, p_distance_km: 10, p_source: 'typed', p_run: null, p_time_seconds: 1700 });
  expect(error).toBeNull();
  const board = await runner.client.rpc('community_board', { p_event: ev!.id });
  expect((board.data as { status: string }[])[0]!.status).toBe('review');

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/speed');
  const item = page.getByTestId('speed-review').filter({ hasText: who });
  await expect(item).toContainText('Community time (Typed in)');
  await expect(item).toContainText(name);
  await expect(item).toContainText('none (typed in)');
  await item.getByLabel('Note (kept in the audit log)').fill('Known club runner');
  await item.getByRole('button', { name: 'Approve (counts)' }).click();
  await expect(page.getByText('Approved: this time now counts.')).toBeVisible();
  await ctx.close();
  expect((await db.from('community_times').select('speed_status').eq('id', timeId as string).single()).data!.speed_status).toBe('approved');
});
