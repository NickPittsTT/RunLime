// Emergency contacts, up to three: encrypted in this function (AES-256-GCM); the database only ever sees ciphertext (F5).
// GET -> { contacts, contact }   PUT { contacts } -> { ok, contacts }   DELETE (all) -> { ok }
// `contact` (the first) and PUT { name, phone, relationship? } are for build 10 and before.
import { decryptString, encryptString, parseKeyVersion } from '../_shared/aesgcm.ts';
import { currentKeyVersion, keyFor } from '../_shared/emergencyContactKey.ts';
import { contactsAfter, savedContacts, type Contact } from '../_shared/emergencyContacts.ts';
import { corsHeaders, expectOk, json, userSession } from '../_shared/http.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  const session = await userSession(req);
  if (!session) return json(req, { error: 'unauthorised' }, 401);
  const { rest, userId } = session;

  const saved = async (): Promise<Contact[]> => {
    const rows = (await (await expectOk(await rest('profile_private?select=emergency_contact_ciphertext'))).json()) as {
      emergency_contact_ciphertext: string | null;
    }[];
    const ct = rows[0]?.emergency_contact_ciphertext;
    return ct ? savedContacts(await decryptString(await keyFor(parseKeyVersion(ct)), ct, userId)) : [];
  };
  const removeAll = async () => expectOk(await rest(`profile_private?user_id=eq.${userId}`, { method: 'DELETE' }));

  try {
    if (req.method === 'GET') {
      const contacts = await saved();
      return json(req, { contacts, contact: contacts[0] ?? null });
    }

    if (req.method === 'PUT') {
      const body = await req.json().catch(() => null);
      // Only build 10's single contact needs the others; a full list must also work when the old text can't be read.
      const contacts = contactsAfter(body, Array.isArray(body?.contacts) ? [] : await saved());
      if (!contacts) return json(req, { error: 'invalid_contact' }, 400);
      if (!contacts.length) {
        await removeAll();
        return json(req, { ok: true, contacts });
      }
      const version = currentKeyVersion();
      const ciphertext = await encryptString(await keyFor(version), version, JSON.stringify({ contacts }), userId);
      await expectOk(
        await rest('profile_private?on_conflict=user_id', {
          method: 'POST',
          headers: { prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ user_id: userId, emergency_contact_ciphertext: ciphertext, key_version: version }),
        }),
      );
      return json(req, { ok: true, contacts });
    }

    if (req.method === 'DELETE') {
      await removeAll();
      return json(req, { ok: true });
    }

    return json(req, { error: 'method_not_allowed' }, 405);
  } catch (err) {
    console.error('emergency-contact failed', err instanceof Error ? err.message : 'unknown');
    return json(req, { error: 'server_error' }, 500);
  }
});
