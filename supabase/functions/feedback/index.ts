// Pilot feedback screenshots (slice 6.29). The only writer of the private "feedback-screenshots" bucket.
//   POST multipart/form-data: category, message, optional screen, app_version, platform, device_model, screenshot (JPEG)
//        → submit_feedback as the sender (signed in, daily limit), strip all metadata (EXIF/GPS, XMP, comments),
//          store the file. If storing fails, the feedback is kept without the screenshot.
//   POST {"action":"delete_all"}      → delete the caller's screenshot files (before account deletion).
//   POST {"action":"purge_expired"}   → MFA admins: delete screenshots of closed feedback past feedback.retention_months,
//                                       then those feedback rows.
// Feedback without a screenshot is sent by the app straight to the submit_feedback database function.
import { stripJpegMetadata } from '../_shared/jpeg.ts';
import { corsHeaders, expectOk, json, userSession } from '../_shared/http.ts';

const BUCKET = 'feedback-screenshots';
const MAX_BYTES = 2048 * 1024;
const MIN_SIDE = 16;
const MAX_SIDE = 4096;

const url = () => Deno.env.get('SUPABASE_URL')!;
const serviceKey = () => Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const service = (path: string, init: RequestInit = {}) =>
  fetch(`${url()}${path}`, { ...init, headers: { authorization: `Bearer ${serviceKey()}`, apikey: serviceKey(), ...(init.headers ?? {}) } });

async function deleteFiles(paths: (string | null | undefined)[]): Promise<boolean> {
  const prefixes = paths.filter((p): p is string => typeof p === 'string' && p.length > 0);
  if (prefixes.length === 0) return true;
  const res = await service(`/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ prefixes }) });
  if (!res.ok) console.error('feedback: file delete failed', res.status);
  return res.ok;
}

/** Errors from our own database functions are written for people; pass them on (never anything else). */
async function rpcError(res: Response): Promise<{ status: number; body: { error: string; message?: string } }> {
  const err = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
  if (['42501', '22023', 'P0002', '54000', '28000'].includes(err.code ?? '')) {
    const status = err.code === '42501' ? 403 : err.code === '54000' ? 429 : err.code === '28000' ? 401 : 400;
    return { status, body: { error: 'refused', message: err.message } };
  }
  if (res.status === 401 || res.status === 403) return { status: 403, body: { error: 'forbidden' } };
  return { status: 400, body: { error: 'failed' } };
}

const field = (form: FormData, name: string, max: number): string | null => {
  const v = form.get(name);
  return typeof v === 'string' && v.trim() !== '' ? v.trim().slice(0, max) : null;
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  try {
    const session = await userSession(req);
    if (!session) return json(req, { error: 'unauthorised' }, 401);
    const { rest } = session;
    if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);
    const type = req.headers.get('content-type') ?? '';

    if (type.startsWith('application/json')) {
      const body = (await req.json().catch(() => ({}))) as { action?: string };
      if (body.action === 'delete_all') {
        const res = await rest('rpc/my_feedback_screenshots', { method: 'POST', body: '{}' });
        if (!res.ok) return json(req, { error: 'failed' }, 400);
        const rows = (await res.json()) as { path: string }[];
        await deleteFiles(rows.map((r) => r.path));
        return json(req, { ok: true, deleted: rows.length });
      }
      if (body.action === 'purge_expired') {
        const listed = await rest('rpc/admin_expired_feedback_screenshots', { method: 'POST', body: '{}' });
        if (!listed.ok) {
          const e = await rpcError(listed);
          return json(req, e.body, e.status);
        }
        const rows = (await listed.json()) as { id: string; path: string }[];
        if (rows.length === 0) return json(req, { ok: true, deleted: 0 });
        // Rows go only once their files are gone, so a failed delete is retried next time.
        if (!(await deleteFiles(rows.map((r) => r.path)))) return json(req, { error: 'failed' }, 502);
        const res = await rest('rpc/admin_delete_feedback', { method: 'POST', body: JSON.stringify({ p_ids: rows.map((r) => r.id) }) });
        if (!res.ok) {
          const e = await rpcError(res);
          return json(req, e.body, e.status);
        }
        return json(req, { ok: true, deleted: (await res.json()) as number });
      }
      return json(req, { error: 'bad_request' }, 400);
    }

    if (!type.startsWith('multipart/form-data')) return json(req, { error: 'bad_request' }, 415);
    const form = await req.formData();
    const file = form.get('screenshot');
    if (!(file instanceof File)) return json(req, { error: 'bad_request' }, 400);
    if (file.size === 0 || file.size > MAX_BYTES) return json(req, { error: 'too_large' }, 413);
    let image;
    try {
      image = stripJpegMetadata(new Uint8Array(await file.arrayBuffer()));
    } catch {
      return json(req, { error: 'not_a_photo' }, 422);
    }
    if (Math.min(image.width, image.height) < MIN_SIDE || Math.max(image.width, image.height) > MAX_SIDE) return json(req, { error: 'bad_size' }, 422);

    const created = await rest('rpc/submit_feedback', {
      method: 'POST',
      body: JSON.stringify({
        p_category: field(form, 'category', 20),
        p_message: field(form, 'message', 2000),
        p_screen: field(form, 'screen', 120),
        p_app_version: field(form, 'app_version', 40),
        p_platform: field(form, 'platform', 10),
        p_device_model: field(form, 'device_model', 80),
        p_with_screenshot: true,
      }),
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
          headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=3600', 'x-upsert': 'false' },
          body: image.bytes,
        }),
      );
    } catch (err) {
      // Keep the feedback; never leave it pointing at a missing file.
      await rest('rpc/drop_feedback_screenshot', { method: 'POST', body: JSON.stringify({ p_id: row.id }) });
      console.error('feedback: screenshot store failed', err instanceof Error ? err.message.slice(0, 200) : 'unknown');
      return json(req, { ok: true, id: row.id, screenshot: false });
    }
    return json(req, { ok: true, id: row.id, screenshot: true });
  } catch (err) {
    console.error('feedback failed', err instanceof Error ? err.message.slice(0, 200) : 'unknown');
    return json(req, { error: 'server_error' }, 500);
  }
});
