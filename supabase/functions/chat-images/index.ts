// Chat images (slice 6.27). The only writer of the private "chat-images" bucket.
//   POST multipart/form-data: image (JPEG, ≤ 2048 px), conversation_id, optional caption
//        → create_chat_image_message (as the sender: chat on, not suspended, in the chat, not blocked, limits,
//          words filter), strip all metadata (EXIF/GPS, XMP, comments), store the file.
//   DELETE ?message=<id>&for=everyone|me          → delete_chat_message as the caller; deletes the file when it goes
//                                                    for everyone (unless a report snapshot still needs it).
//   POST {"action":"delete_all"}                   → delete the caller's chat image files (before account deletion).
import { stripJpegMetadata } from '../_shared/jpeg.ts';
import { corsHeaders, expectOk, json, userSession } from '../_shared/http.ts';

const BUCKET = 'chat-images';
const MAX_BYTES = 1536 * 1024;
const MIN_SIDE = 16;
const MAX_SIDE = 2048;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const url = () => Deno.env.get('SUPABASE_URL')!;
const serviceKey = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const service = (path: string, init: RequestInit = {}) =>
  fetch(`${url()}${path}`, { ...init, headers: { authorization: `Bearer ${serviceKey()}`, apikey: serviceKey(), ...(init.headers ?? {}) } });

async function deleteFiles(paths: (string | null | undefined)[]): Promise<void> {
  const prefixes = paths.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (prefixes.length === 0) return;
  const res = await service(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes }) });
  if (!res.ok) console.error('chat-images: file delete failed', res.status);
}

/** Errors from our own database functions are written for people; pass them on (never anything else). */
async function rpcError(res: Response): Promise<{ status: number; body: { error: string; message?: string; hint?: string } }> {
  const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string; hint?: string };
  if (['42501', '22023', 'P0002', 'P0429', 'P0001'].includes(err.code ?? '')) {
    return { status: err.code === '42501' ? 403 : 400, body: { error: 'refused', message: err.message, hint: err.hint } };
  }
  if (res.status === 401 || res.status === 403) return { status: 403, body: { error: 'forbidden' } };
  return { status: 400, body: { error: 'failed' } };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  try {
    const session = await userSession(req);
    if (!session) return json(req, { error: 'unauthorised' }, 401);
    const { rest } = session;
    const type = req.headers.get('content-type') ?? '';

    if (req.method === 'DELETE') {
      const params = new URL(req.url).searchParams;
      const id = params.get('message') ?? '';
      if (!UUID.test(id)) return json(req, { error: 'bad_request' }, 400);
      const res = await rest('rpc/delete_chat_message', { method: 'POST', body: JSON.stringify({ p_message: id, p_for_everyone: params.get('for') === 'everyone' }) });
      if (!res.ok) {
        const e = await rpcError(res);
        return json(req, e.body, e.status);
      }
      const path = (await res.json()) as string | null;
      if (path) await deleteFiles([path]);
      return json(req, { ok: true });
    }
    if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);

    if (type.startsWith('application/json')) {
      const body = (await req.json().catch(() => ({}))) as { action?: string };
      if (body.action !== 'delete_all') return json(req, { error: 'bad_request' }, 400);
      const res = await rest('rpc/my_chat_image_files', { method: 'POST', body: '{}' });
      if (!res.ok) return json(req, { error: 'failed' }, 400);
      const rows = (await res.json()) as { path: string }[];
      await deleteFiles(rows.map((r) => r.path));
      return json(req, { ok: true, deleted: rows.length });
    }

    if (!type.startsWith('multipart/form-data')) return json(req, { error: 'bad_request' }, 415);
    const form = await req.formData();
    const file = form.get('image');
    const conversationId = String(form.get('conversation_id') ?? '');
    if (!(file instanceof File) || !UUID.test(conversationId)) return json(req, { error: 'bad_request' }, 400);
    if (file.size === 0 || file.size > MAX_BYTES) return json(req, { error: 'too_large' }, 413);
    let image;
    try {
      image = stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
    } catch {
      return json(req, { error: 'not_a_photo' }, 422);
    }
    if (Math.min(image.width, image.height) < MIN_SIDE || Math.max(image.width, image.height) > MAX_SIDE) return json(req, { error: 'bad_size' }, 422);
    const created = await rest('rpc/create_chat_image_message', {
      method: 'POST',
      body: JSON.stringify({ p_conversation: conversationId, p_caption: String(form.get('caption') ?? ''), p_width: image.width, p_height: image.height }),
    });
    if (!created.ok) {
      const e = await rpcError(created);
      return json(req, e.body, e.status);
    }
    const row = (await created.json()) as { id: string; path: string };
    try {
      await expectOk(
        await service(`/storage/v1/object/${BUCKET}/${row.path}`, {
          method: 'POST',
          headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=31536000, immutable', 'x-upsert': 'false' },
          body: image.bytes,
        }),
      );
    } catch (err) {
      // Never leave a message pointing at a missing file.
      await rest('rpc/discard_chat_image_message', { method: 'POST', body: JSON.stringify({ p_message: row.id }) });
      throw err;
    }
    return json(req, { ok: true, id: row.id, path: row.path });
  } catch (err) {
    console.error('chat-images failed', err instanceof Error ? err.message.slice(0, 200) : 'unknown');
    return json(req, { error: 'server_error' }, 500);
  }
});
