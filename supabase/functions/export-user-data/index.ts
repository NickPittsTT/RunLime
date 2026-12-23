// Returns all personal data for the signed-in user as JSON (download in app or web).
import { decryptString, parseKeyVersion } from '../_shared/aesgcm.ts';
import { savedContacts } from '../_shared/emergencyContacts.ts';
import { keyFor } from '../_shared/emergencyContactKey.ts';
import { corsHeaders, expectOk, json, userSession } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'method_not_allowed' }, 405);
  const session = await userSession(req);
  if (!session) return json(req, { error: 'unauthorised' }, 401);
  const { rest, userId } = session;

  try {
    const data = (await (await expectOk(await rest('rpc/export_my_data', { method: 'POST', body: '{}' }))).json()) as Record<string, unknown>;
    const rows = (await (await expectOk(await rest('profile_private?select=emergency_contact_ciphertext'))).json()) as {
      emergency_contact_ciphertext: string | null;
    }[];
    let emergencyContacts: unknown[] = [];
    const ct = rows[0]?.emergency_contact_ciphertext;
    if (ct) emergencyContacts = savedContacts(await decryptString(await keyFor(parseKeyVersion(ct)), ct, userId));
    const photos = await withDownloadLinks(req, data.photos);
    return new Response(JSON.stringify({ ...data, photos, emergency_contacts: emergencyContacts }, null, 2), {
      headers: {
        'content-type': 'application/json; charset=utf-8',
        'content-disposition': 'attachment; filename="runlime-my-data.json"',
        'cache-control': 'no-store',
        ...corsHeaders(req),
      },
    });
  } catch (err) {
    console.error('export-user-data failed', err instanceof Error ? err.message : 'unknown');
    return json(req, { error: 'server_error' }, 500);
  }
});

const LINK_SECONDS = 24 * 60 * 60;

// Adds a 24-hour download link to each of the user's photos, signed with the user's own token
// (storage policies already let owners read their own files). A photo whose link can't be made keeps download_url null.
async function withDownloadLinks(req: Request, photos: unknown): Promise<unknown> {
  if (!Array.isArray(photos) || photos.length === 0) return photos;
  const list = photos as { file?: string }[];
  const paths = list.map((p) => p.file).filter((p): p is string => typeof p === 'string');
  const links = new Map<string, string>();
  const url = Deno.env.get('SUPABASE_URL')!;
  const res = await fetch(`${url}/storage/v1/object/sign/photos`, {
    method: 'POST',
    headers: {
      authorization: req.headers.get('authorization') ?? '',
      apikey: Deno.env.get('SUPABASE_ANON_KEY')!,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ expiresIn: LINK_SECONDS, paths }),
  });
  if (res.ok) {
    const signed = (await res.json()) as { path?: string; signedURL?: string | null }[];
    for (const s of signed) if (s.path && s.signedURL) links.set(s.path, `${url}/storage/v1${s.signedURL}`);
  } else {
    console.error('export-user-data: photo links failed', res.status);
  }
  const expires = new Date(Date.now() + LINK_SECONDS * 1000).toISOString();
  return list.map((p) => ({ ...p, download_url: (p.file && links.get(p.file)) ?? null, download_link_expires_at: expires }));
}
