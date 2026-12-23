// Up to three emergency contacts per runner (owner, 23 Dec 2026, L-3). Kept as one encrypted text per account; up to
// build 10 that text was a single contact, which is read as a list of one. No npm imports; unit-tested from packages/shared.
export const MAX_CONTACTS = 3;
export interface Contact { name: string; phone: string; relationship?: string }

const PHONE = /^\+?[0-9 ()-]{7,20}$/;

export function validContact(body: unknown): Contact | null {
  if (typeof body !== 'object' || body === null) return null;
  const { name, phone, relationship } = body as Record<string, unknown>;
  if (typeof name !== 'string' || name.trim().length < 1 || name.trim().length > 80) return null;
  if (typeof phone !== 'string' || !PHONE.test(phone.trim())) return null;
  if (relationship !== undefined && (typeof relationship !== 'string' || relationship.trim().length > 40)) return null;
  const rel = typeof relationship === 'string' ? relationship.trim() : '';
  return { name: name.trim(), phone: phone.trim(), ...(rel ? { relationship: rel } : {}) };
}

/** What the saved (decrypted) text holds: `{ contacts: [...] }`, or one contact from before. */
export function savedContacts(text: string): Contact[] {
  const v = JSON.parse(text) as { contacts?: Contact[] } & Contact;
  return Array.isArray(v.contacts) ? v.contacts : [v];
}

/**
 * The list after a save. `{ contacts: [...] }` replaces the whole list (an empty one removes it). A single contact, as
 * build 10 sends it, replaces the first and keeps the others. Null: not valid, nothing is saved.
 */
export function contactsAfter(body: unknown, before: Contact[]): Contact[] | null {
  const list = (body as { contacts?: unknown } | null)?.contacts;
  if (list === undefined) {
    const one = validContact(body);
    return one ? [one, ...before.slice(1)] : null;
  }
  if (!Array.isArray(list) || list.length > MAX_CONTACTS) return null;
  const all = list.map(validContact);
  return all.every((c) => c !== null) ? (all as Contact[]) : null;
}
