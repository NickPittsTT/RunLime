import { expect, test } from '@playwright/test';
import { admin, signInAdmin, signedInUser } from './helpers';

// Slice 6.0 (D12): a message from the app's Contact support form reaches the admin Support page, which closes it with a note.
test('support (6.0): a runner sends a message; an admin reads and closes it with a note', async ({ browser }) => {
  const who = `Support Runner ${Date.now() % 100000}`;
  const text = `The map did not load at the start line ${Date.now()}`;
  const runner = await signedInUser(who);
  const { data: id, error } = await runner.client.rpc('submit_support_request', { p_topic: 'problem', p_message: text, p_app_version: '1.0.0', p_platform: 'android' });
  expect(error).toBeNull();
  // No direct table access for the sender.
  expect((await runner.client.from('support_requests').select('id')).error).not.toBeNull();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/support');
  await expect(page.getByTestId('support-count')).toBeVisible();
  const item = page.getByTestId('support-request').filter({ hasText: text });
  await expect(item).toContainText(`Problem · ${who}`);
  await expect(item).toContainText('android · app 1.0.0');
  await item.getByLabel('Closing note (optional)').fill('Fixed in the next build');
  await item.getByRole('button', { name: 'Close' }).click();
  // The page refreshes: the message leaves the open list and shows under "Recently closed" with the note.
  await expect(page.getByTestId('support-request').filter({ hasText: text })).toHaveCount(0);
  await expect(page.getByRole('listitem').filter({ hasText: who })).toContainText('Fixed in the next build');
  await ctx.close();

  const row = (await admin().from('support_requests').select('status, admin_note').eq('id', id as string).single()).data!;
  expect(row).toEqual({ status: 'closed', admin_note: 'Fixed in the next build' });
});
