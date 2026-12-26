import { getKept, setKept } from './runDb';

/**
 * IR13-04: what still has to go from this phone, per account. It is written down before the removal starts and struck off when it is
 * done, so it is tried again (accountData.ts) whoever is signed in. New data in the same place replaces the old copy: that
 * strikes it off too, and is never removed for it. Coach and the race plans are not read at all until the old copy is gone.
 */
export type Part = 'coach' | 'plans' | 'profile' | 'weight' | 'steps' | 'contacts' | 'exports';
type Owed = Record<string, Part[]>;
const all = (): Owed => {
  try {
    return getKept<Owed>('removals') ?? {};
  } catch {
    return {}; // no local store
  }
};
const write = (user: string, parts: Part[]) => {
  const { [user]: _, ...rest } = all();
  const next = parts.length ? { ...rest, [user]: parts } : rest;
  setKept('removals', Object.keys(next).length ? next : null);
};
export const owed = (user: string): Part[] => all()[user] ?? [];
export const accountsOwed = () => Object.keys(all());
export const owe = (user: string, parts: Part[]) => write(user, [...new Set([...owed(user), ...parts])]);
export function settled(user: string, part: Part) {
  if (owed(user).includes(part)) write(user, owed(user).filter((x) => x !== part));
}
