import { emergencyContactSchema, type EmergencyContact } from '@runlime/shared/schemas';
import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { createChunkedStorage } from './chunkedSecureStore';
import { callFunction } from './edgeFunctions';
import { settled } from './removals';
import { runOwner } from './runDb';

/**
 * Up to three emergency contacts (owner, 23 Dec 2026, L-3). Saved encrypted on the server; the phone keeps a copy in its
 * secure store, so the Emergency screen has the names and numbers without a connection. The copy belongs to one
 * account and goes when that account leaves the phone (FA-09).
 */
export const MAX_CONTACTS = 3;
const listSchema = z.array(emergencyContactSchema).max(MAX_CONTACTS);
const store = createChunkedStorage(SecureStore);
const key = (user: string) => `runlime.emergencyContacts.v1.${user}`;

/** The phone's copy for the signed-in account; an empty list when there is none or it can't be read. */
export async function contactsOnPhone(): Promise<EmergencyContact[]> {
  const user = runOwner();
  if (!user) return [];
  try {
    const got = listSchema.safeParse(JSON.parse((await store.getItem(key(user))) ?? '[]'));
    return got.success ? got.data : [];
  } catch {
    return [];
  }
}
async function keep(user: string, list: EmergencyContact[]) {
  if (list.length) await store.setItem(key(user), JSON.stringify(list));
  else await store.removeItem(key(user));
  settled(user, 'contacts');
}
export const clearContacts = (user: string) => store.removeItem(key(user));

/** From the server, refreshing the phone's copy. Rejects without a connection. */
export async function fetchContacts(): Promise<EmergencyContact[]> {
  const user = runOwner();
  const res = await callFunction('emergency-contact');
  if (!res.ok) throw new Error('Could not load the contacts');
  const body = (await res.json()) as { contacts?: unknown };
  const list = listSchema.parse(body.contacts);
  if (user && user === runOwner()) await keep(user, list).catch(() => undefined);
  return list;
}

/** Saves the whole list. Rejects when it wasn't saved on the server. */
export async function saveContacts(list: EmergencyContact[]): Promise<void> {
  const user = runOwner();
  const res = await callFunction('emergency-contact', { method: 'PUT', body: JSON.stringify({ contacts: listSchema.parse(list) }) });
  if (!res.ok) throw new Error('Could not save the contacts');
  // Saved on the server. If the phone's copy can't be written, the next opening of the Emergency screen writes it.
  if (user && user === runOwner()) await keep(user, list).catch(() => undefined);
}
