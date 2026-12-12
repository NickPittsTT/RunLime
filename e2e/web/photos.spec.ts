import { expect, test } from '@playwright/test';
import { PHOTO_WITH_GPS, SUPABASE_URL, admin, signInAdmin, signedInUser } from './helpers';

// Slice 6.7: shared photos (post-moderation). Upload through the photos function, location data stripped,
// Private accounts show photos to approved followers only, "a child is identifiable" hides a photo at once,
// and an admin reviews it in the reports queue.
const fn = (token: string, init: RequestInit = {}) =>
  fetch(`${SUPABASE_URL}/functions/v1/photos`, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });

async function disclaimerVersion(): Promise<string> {
  const { data } = await admin().from('app_settings').select('value').eq('key', 'photos.disclaimer_version').single();
  return data!.value as string;
}

function photoForm(version: string | null, caption: string): FormData {
  const form = new FormData();
  form.append('photo', new Blob([PHOTO_WITH_GPS], { type: 'image/jpeg' }), 'photo.jpg');
  form.append('thumb', new Blob([PHOTO_WITH_GPS], { type: 'image/jpeg' }), 'thumb.jpg');
  if (version) {
    form.append('disclaimer', 'accepted');
    form.append('disclaimer_version', version);
  }
  form.append('caption', caption);
  return form;
}

test('photos: upload strips location, followers only, a child-safety report hides it, admin removes it', async ({ browser }) => {
  const version = await disclaimerVersion();
  const owner = await signedInUser(`Gallery Runner ${Date.now() % 1_000_000}`);
  const caption = `Savannah 5K finish ${Date.now()}`;
  const remark = `Great finish ${Date.now()}!`;

  // The photo statement must be ticked on every upload.
  const noTick = await fn(owner.token, { method: 'POST', body: photoForm(null, caption) });
  expect(noTick.status).toBe(400);

  const up = await fn(owner.token, { method: 'POST', body: photoForm(version, caption) });
  expect(up.status).toBe(200);
  const { id, path, thumb_path } = (await up.json()) as { id: string; path: string; thumb_path: string };

  // No public link; the stored files carry no EXIF/GPS or comment.
  expect((await fetch(`${SUPABASE_URL}/storage/v1/object/public/photos/${path}`)).ok).toBe(false);
  for (const p of [path, thumb_path]) {
    const file = await owner.client.storage.from('photos').download(p);
    expect(file.error).toBeNull();
    const bytes = Buffer.from(await file.data!.arrayBuffer());
    expect(bytes.subarray(0, 2).toString('hex')).toBe('ffd8');
    expect(bytes.includes(Buffer.from('Exif'))).toBe(false);
    expect(bytes.includes(Buffer.from('home address'))).toBe(false);
  }

  // Private account (default): a stranger sees nothing; an approved follower sees the photo.
  const stranger = await signedInUser('Gallery Stranger');
  const hidden = await stranger.client.rpc('profile_photos', { p_user: owner.id });
  expect(hidden.data).toMatchObject({ visible: false, photos: [] });
  expect((await stranger.client.storage.from('photos').download(thumb_path)).error).not.toBeNull();

  const follower = await signedInUser('Gallery Follower');
  expect((await follower.client.rpc('follow_user', { p_user: owner.id })).error).toBeNull();
  expect((await owner.client.rpc('respond_follow_request', { p_follower: follower.id, p_accept: true })).error).toBeNull();
  const feed = await follower.client.rpc('photo_feed', {});
  expect((feed.data as { id: string; caption: string }[]).find((p) => p.id === id)?.caption).toBe(caption);
  expect((await follower.client.storage.from('photos').download(thumb_path)).error).toBeNull();

  // Likes and comments; the owner gets a comment notification.
  expect((await follower.client.rpc('like_photo', { p_photo: id, p_like: true })).data).toBe(1);
  const comment = await follower.client.rpc('add_photo_comment', { p_photo: id, p_body: remark });
  expect(comment.error).toBeNull();

  // The follower reports that a child can be identified: hidden from everyone but the owner and admins at once.
  const report = await follower.client.rpc('submit_report', { p_category: 'child_identifiable', p_target_kind: 'photo', p_target_user: null, p_target_ref: id, p_details: '' });
  expect(report.error).toBeNull();
  const after = await follower.client.rpc('photo_feed', {});
  expect((after.data as { id: string }[]).some((p) => p.id === id)).toBe(false);
  expect((await follower.client.storage.from('photos').download(thumb_path)).error).not.toBeNull();
  const own = await owner.client.rpc('photo_detail', { p_photo: id });
  expect(own.data).toMatchObject({ id, hidden: true });

  // A comment report too, so the admin can remove the comment.
  const commentReport = await owner.client.rpc('submit_report', { p_category: 'harassment', p_target_kind: 'comment', p_target_user: null, p_target_ref: comment.data as string, p_details: '' });
  expect(commentReport.error).toBeNull();

  // Admin: the urgent report is listed first with the hidden photo; remove the comment, then the photo.
  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/reports');
  await expect(page.getByTestId('open-reports')).toHaveClass(/bg-danger/);
  const item = page.getByTestId('report').filter({ hasText: caption });
  await expect(item).toContainText('A child can be identified');
  await expect(item).toContainText('Hidden from everyone');
  const img = item.getByRole('img', { name: `Reported photo: ${caption}` });
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);

  const commentItem = page.getByTestId('report').filter({ has: page.getByTestId('reported-comment').filter({ hasText: remark }) });
  await commentItem.getByRole('button', { name: 'Remove comment' }).click();
  await expect(page.getByText('Comment removed and the report closed.')).toBeVisible();
  expect((await admin().from('photo_comments').select('id').eq('id', comment.data as string)).data).toEqual([]);

  await page.getByTestId('report').filter({ hasText: caption }).getByRole('button', { name: 'Remove photo' }).click();
  await expect(page.getByText('Photo removed and the report closed.')).toBeVisible();
  expect((await admin().from('photos').select('id').eq('id', id)).data).toEqual([]);
  expect((await owner.client.storage.from('photos').download(path)).error).not.toBeNull(); // files are gone
  await ctx.close();

  // A non-admin cannot use the admin removal.
  const denied = await fn(follower.token, { method: 'POST', body: JSON.stringify({ action: 'admin_remove', photoId: id }), headers: { 'content-type': 'application/json' } });
  expect([403, 404]).toContain(denied.status);
});

test('photos: a hidden photo can be shown again after review; the owner can delete their photo', async ({ browser }) => {
  const version = await disclaimerVersion();
  const owner = await signedInUser(`Shown Runner ${Date.now() % 1_000_000}`);
  const caption = `Hidden then shown ${Date.now()}`;
  const up = await fn(owner.token, { method: 'POST', body: photoForm(version, caption) });
  const { id, thumb_path } = (await up.json()) as { id: string; thumb_path: string };
  const viewer = await signedInUser('Shown Follower');
  await viewer.client.rpc('follow_user', { p_user: owner.id });
  await owner.client.rpc('respond_follow_request', { p_follower: viewer.id, p_accept: true });
  expect((await viewer.client.rpc('submit_report', { p_category: 'photo_of_me', p_target_kind: 'photo', p_target_user: null, p_target_ref: id, p_details: '' })).error).toBeNull();
  // Photo-only reasons are refused elsewhere.
  expect((await viewer.client.rpc('submit_report', { p_category: 'photo_of_me', p_target_kind: 'profile', p_target_user: owner.id, p_target_ref: null, p_details: '' })).error).not.toBeNull();

  const { ctx, page } = await signInAdmin(browser);
  await page.goto('/admin/reports');
  await page.getByTestId('report').filter({ hasText: caption }).getByRole('button', { name: 'Show again' }).click();
  await expect(page.getByText('Photo shown again and the report dismissed.')).toBeVisible();
  await ctx.close();
  expect((await viewer.client.storage.from('photos').download(thumb_path)).error).toBeNull();

  const del = await fetch(`${SUPABASE_URL}/functions/v1/photos?id=${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${owner.token}` } });
  expect(del.status).toBe(200);
  expect((await viewer.client.rpc('photo_detail', { p_photo: id })).error).not.toBeNull();
});

test('photos: the data export lists own photos with a working 24-hour download link', async () => {
  const version = await disclaimerVersion();
  const owner = await signedInUser(`Export Runner ${Date.now() % 1_000_000}`);
  const up = await fn(owner.token, { method: 'POST', body: photoForm(version, 'Export check') });
  expect(up.status).toBe(200);
  const { id } = (await up.json()) as { id: string };

  const res = await fetch(`${SUPABASE_URL}/functions/v1/export-user-data`, { method: 'POST', headers: { authorization: `Bearer ${owner.token}` } });
  expect(res.status).toBe(200);
  const data = (await res.json()) as { photos: { id: string; caption: string; download_url: string | null }[] };
  const mine = data.photos.find((p) => p.id === id);
  expect(mine?.caption).toBe('Export check');
  expect(mine?.download_url).toBeTruthy();
  // Locally the function sees the internal gateway origin (http://kong:8000); hosted, it is the public project URL.
  const link = new URL(mine!.download_url!);
  const file = await fetch(`${SUPABASE_URL}${link.pathname}${link.search}`);
  expect(file.ok).toBe(true);
  expect(Buffer.from(await file.arrayBuffer()).subarray(0, 2).toString('hex')).toBe('ffd8');
});
