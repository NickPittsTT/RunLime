import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';
import { createChunkedStorage } from './chunkedSecureStore';
import { settled } from './removals';

/**
 * B12-3 (owner, 26 Dec 2026): someone who is signed in and has finished setting up can always open RunLime. The phone keeps
 * the person's own profile, as the server last gave it, in the encrypted store under that account's own key. It is written
 * only from an answer of the server, and goes at sign-out, at account deletion and when another account signs in (accountData.ts).
 */
const schema = z.object({
  id: z.string().min(1),
  display_name: z.string(),
  nickname: z.string().nullable(),
  home_region_id: z.string(),
  account_privacy: z.enum(['private', 'public']),
  runner_level: z.enum(['casual', 'club_runner', 'competitive']).nullable(),
  avatar_path: z.string().nullable(),
  show_attendance_to_clubs: z.boolean(),
});
export type Profile = z.infer<typeof schema>;

const store = createChunkedStorage(SecureStore);
const key = (user: string) => `runlime.profile.v1.${user}`;

/** Rejects, and keeps nothing, when the profile is not as expected: that never stops RunLime from opening. */
export async function keepProfile(profile: Profile) {
  await store.setItem(key(profile.id), JSON.stringify(schema.parse(profile)));
  settled(profile.id, 'profile');
}
export const forgetProfile = (user: string) => store.removeItem(key(user));

/** The kept profile of this account, or null when there is none or it can't be read. */
export async function keptProfile(user: string): Promise<Profile | null> {
  try {
    const got = schema.safeParse(JSON.parse((await store.getItem(key(user))) ?? 'null'));
    return got.success && got.data.id === user ? got.data : null;
  } catch {
    return null;
  }
}
