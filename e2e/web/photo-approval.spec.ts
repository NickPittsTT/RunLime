import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { admin, signInAdmin, signedInUser } from './helpers';

// Slice 6.11: photos waiting under the approval switch are approved at /admin/photos. The global switch stays off
// (other tests post photos in parallel), so the waiting photo is made directly, as the switch's trigger would.
test('photo approval (6.11): the page shows the switch is off by default; an admin approves a waiting photo', async ({ browser }) => {
  const runner = await signedInUser(`Waiting Poster ${Date.now() % 100000}`);
  const id = randomUUID();
  const caption = `Waiting caption ${Date.now() % 100000}`;
  const db = admin();
  const { error } = await db.from('photos').insert({
    id, user_id: runner.id, path: `${runner.id}/${id}.jpg`, thumb_path: `${runner.id}/${id}_t.jpg`, width: 800, height: 600, caption,
    disclaimer_version: 'e2e', expires_at: new Date(Date.now() + 86_400_000).toISOString(), awaiting_approval: true, hidden_at: new Date().toISOString(), hidden_reason: 'Waiting for approval',
  });
  expect(error).toBeNull();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/photos');
  await expect(page.getByTestId('approval-switch')).toContainText('Photo approval is OFF');
  const item = page.getByTestId('photo-waiting').filter({ hasText: caption });
  await expect(item).toBeVisible();
  await item.getByRole('button', { name: 'Approve (show it)' }).click();
  await expect(page.getByText('Approved: the photo is now visible.')).toBeVisible();
  await expect(page.getByTestId('photo-waiting').filter({ hasText: caption })).toHaveCount(0);
  const row = (await db.from('photos').select('awaiting_approval, hidden_at').eq('id', id).single()).data!;
  expect(row).toEqual({ awaiting_approval: false, hidden_at: null });
  await ctx.close();
});
