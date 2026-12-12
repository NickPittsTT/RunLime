// Photos (Phase 6.7). The only writer of the private "photos" bucket.
//   POST multipart/form-data: photo (JPEG, ≤ 2048 px), thumb (JPEG, ≤ 600 px), disclaimer_version, disclaimer=accepted,
//        optional event_id and caption → create_photo (as the caller: check-in, limits, Terms, words filter), strip
//        all metadata (EXIF/GPS, XMP, comments) from both files, store them.
//   DELETE ?id=<photo>                                → the owner deletes a photo and its files
//   POST {"action":"delete_all"}                       → delete all the caller's photo files (before account deletion)
//   POST {"action":"admin_remove","photoId","reportId"?,"note"?} → admin (MFA) removes a photo
//   POST {"action":"purge"} with x-dispatch-secret     → delete expired photos (photos.retention_months). Off until the
//        PHOTOS_PURGE_SECRET function secret is set (owner decision; the scheduler needs the same secret).
import { stripJpegMetadata } from '../_shared/jpeg.ts';
import { corsHeaders, expectOk, json, userSession } from '../_shared/http.ts';

const MAX_BYTES = 1536 * 1024;
const MAX_THUMB_BYTES = 200 * 1024;
const MIN_SIDE = 64;
const MAX_SIDE = 2048;
const MAX_THUMB_SIDE = 600;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const url = () => Deno.env.get('SUPABASE_URL')!;
const serviceKey = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const service = (path: string, init: RequestInit = {}) =>
  fetch(`${url()}${path}`, { ...init, headers: { authorization: `Bearer ${serviceKey()}`, apikey: serviceKey(), ...(init.headers ?? {}) } });

async function deleteFiles(paths: (string | null | undefined)[]): Promise<void> {
  const prefixes = paths.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (prefixes.length === 0) return;
  const res = await service('/storage/v1/object/photos', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes }) });
  if (!res.ok) console.error('photos: file delete failed', res.status);
}

async function upload(path: string, bytes: Uint8Array): Promise<void> {
  await expectOk(
    await service(`/storage/v1/object/photos/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-upsert': 'false' },
      body: bytes,
    }),
  );
}

function sameSecret(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Errors from our own database functions are written for people; pass them on (never anything else). */
async function rpcError(res: Response): Promise<{ status: number; body: { error: string; message?: string } }> {
  const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  if (err.code === '42501' || res.status === 401 || res.status === 403) return { status: 403, body: { error: 'forbidden' } };
  if (err.code === '22023' || err.code === 'P0002' || err.code === 'P0429') return { status: 400, body: { error: 'refused', message: err.message } };
  return { status: 400, body: { error: 'failed' } };
}

async function purge(req: Request): Promise<Response> {
  const secret = Deno.env.get('PHOTOS_PURGE_SECRET') ?? '';
  const given = req.headers.get('x-dispatch-secret') ?? '';
  if (secret.length < 32 || !sameSecret(given, secret)) return json(req, { error: 'unauthorised' }, 401);
  const rows = (await (await expectOk(await service('/rest/v1/rpc/expired_photo_files', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"p_limit":500}' }))).json()) as {
    id: string;
    path: string;
    thumb_path: string;
  }[];
  if (rows.length === 0) return json(req, { purged: 0 });
  await deleteFiles(rows.flatMap((r) => [r.path, r.thumb_path]));
  await expectOk(await service(`/rest/v1/photos?id=in.(${rows.map((r) => r.id).join(',')})`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }));
  return json(req, { purged: rows.length });
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  try {
    const type = req.headers.get('content-type') ?? '';
    if (req.method === 'POST' && type.startsWith('application/json') && req.headers.has('x-dispatch-secret')) {
      const body = (await req.clone().json().catch(() => ({}))) as { action?: string };
      if (body.action === 'purge') return await purge(req);
    }
    const session = await userSession(req);
    if (!session) return json(req, { error: 'unauthorised' }, 401);
    const { userId, rest } = session;

    if (req.method === 'DELETE') {
      const id = new URL(req.url).searchParams.get('id') ?? '';
      if (!UUID.test(id)) return json(req, { error: 'bad_request' }, 400);
      const res = await rest('rpc/delete_photo', { method: 'POST', body: JSON.stringify({ p_photo: id }) });
      if (!res.ok) {
        const e = await rpcError(res);
        return json(req, e.body, e.status);
      }
      const files = (await res.json()) as { path: string; thumb_path: string };
      await deleteFiles([files.path, files.thumb_path]);
      return json(req, { ok: true });
    }
    if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);

    if (type.startsWith('application/json')) {
      const body = (await req.json().catch(() => ({}))) as { action?: string; photoId?: string; reportId?: string | null; note?: string };
      if (body.action === 'delete_all') {
        const res = await rest('rpc/my_photo_files', { method: 'POST', body: '{}' });
        if (!res.ok) return json(req, { error: 'failed' }, 400);
        const rows = (await res.json()) as { path: string; thumb_path: string }[];
        await deleteFiles(rows.flatMap((r) => [r.path, r.thumb_path]));
        await expectOk(await service(`/rest/v1/photos?user_id=eq.${userId}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } }));
        return json(req, { ok: true, deleted: rows.length });
      }
      if (body.action !== 'admin_remove' || !body.photoId || !UUID.test(body.photoId) || (body.reportId && !UUID.test(body.reportId))) {
        return json(req, { error: 'bad_request' }, 400);
      }
      // Runs as the caller: admin_remove_photo checks admin role + MFA, records the removal and closes the reports.
      const res = await rest('rpc/admin_remove_photo', { method: 'POST', body: JSON.stringify({ p_photo: body.photoId, p_report: body.reportId ?? null, p_note: body.note ?? null }) });
      if (!res.ok) {
        const e = await rpcError(res);
        return json(req, e.body, e.status);
      }
      const files = (await res.json()) as { path: string; thumb_path: string };
      await deleteFiles([files.path, files.thumb_path]);
      return json(req, { ok: true });
    }

    if (!type.startsWith('multipart/form-data')) return json(req, { error: 'bad_request' }, 415);
    const form = await req.formData();
    const photoFile = form.get('photo');
    const thumbFile = form.get('thumb');
    if (!(photoFile instanceof File) || !(thumbFile instanceof File)) return json(req, { error: 'bad_request' }, 400);
    if (form.get('disclaimer') !== 'accepted') return json(req, { error: 'refused', message: 'Tick the photo statement to post' }, 400);
    const eventId = String(form.get('event_id') ?? '');
    if (eventId && !UUID.test(eventId)) return json(req, { error: 'bad_request' }, 400);
    if (photoFile.size === 0 || photoFile.size > MAX_BYTES || thumbFile.size === 0 || thumbFile.size > MAX_THUMB_BYTES) return json(req, { error: 'too_large' }, 413);
    let photo;
    let thumb;
    try {
      photo = stripJpegMetadata(new Uint8Array(await photoFile.arrayBuffer()));
      thumb = stripJpegMetadata(new Uint8Array(await thumbFile.arrayBuffer()));
    } catch {
      return json(req, { error: 'not_a_photo' }, 422);
    }
    if (Math.min(photo.width, photo.height) < MIN_SIDE || Math.max(photo.width, photo.height) > MAX_SIDE || Math.max(thumb.width, thumb.height) > MAX_THUMB_SIDE) {
      return json(req, { error: 'bad_size' }, 422);
    }
    const created = await rest('rpc/create_photo', {
      method: 'POST',
      body: JSON.stringify({
        p_event: eventId || null,
        p_caption: String(form.get('caption') ?? ''),
        p_disclaimer_version: String(form.get('disclaimer_version') ?? ''),
        p_width: photo.width,
        p_height: photo.height,
      }),
    });
    if (!created.ok) {
      const e = await rpcError(created);
      return json(req, e.body, e.status);
    }
    const row = (await created.json()) as { id: string; path: string; thumb_path: string };
    try {
      await upload(row.path, photo.bytes);
      await upload(row.thumb_path, thumb.bytes);
    } catch (err) {
      // Never leave a photo row without its files.
      await deleteFiles([row.path, row.thumb_path]);
      await service(`/rest/v1/photos?id=eq.${row.id}`, { method: 'DELETE', headers: { prefer: 'return=minimal' } });
      throw err;
    }
    return json(req, { ok: true, id: row.id, path: row.path, thumb_path: row.thumb_path });
  } catch (err) {
    console.error('photos failed', err instanceof Error ? err.message.slice(0, 200) : 'unknown');
    return json(req, { error: 'server_error' }, 500);
  }
});
