import { forgetRaceEmergency } from './emergency';
import { clearCoach } from './coachStore';
import { forgetRain } from './coachWeather';
import { clearContacts } from './emergencyContacts';
import { dropExports } from './exportFile';
import { chooseWorkout } from './guided';
import { clearPlans } from './planStore';
import { getKept, setKept } from './runDb';
import { clearRunPrefs, dropOldWeight, getWeightKg, setWeightKg } from './runPrefs';
import { forgetSteps } from './stepPrefs';

/**
 * FA-09: what belongs to one account on a shared phone (Coach, race plans, weight, steps, emergency contacts, exports) goes when that
 * account signs out, and also when another account signs in without it. The phone remembers which accounts may still
 * have data here, so a removal that fails, or an app closed half way, is finished later.
 *
 * A sign-in that only expired is not a sign-out: the data waits for the same person, and goes as soon as someone else
 * signs in.
 */
const KEY = 'accounts';
type Accounts = Record<string, 'here' | 'gone'>;
const accounts = (): Accounts => getKept<Accounts>(KEY) ?? {};
const mark = (user: string, state: 'here' | 'gone' | null) => {
  const all = accounts();
  if (state) all[user] = state;
  else delete all[user];
  setKept(KEY, Object.keys(all).length ? all : null);
};

/** Removes everything of one account; rejects when any part could not be removed (the others are still removed). */
async function remove(user: string) {
  const done = await Promise.allSettled([clearCoach(user), clearPlans(user), setWeightKg(user, null), forgetSteps(user), clearContacts(user), dropExports()]);
  if (done.some((d) => d.status === 'rejected')) throw new Error('Some data could not be removed from this phone');
}

/** Someone is signed in (or nobody is): everyone else's data goes. Runs one after another, never twice at once. */
let chain: Promise<unknown> = Promise.resolve();
export function onlyAccount(user: string | null): Promise<void> {
  const run = chain.then(async () => {
    // The weight of build 10 and before has no name on it: it is this person's only if they were signed in at the update.
    if (!Object.keys(accounts()).length) await (user ? getWeightKg(user) : dropOldWeight()).catch(() => undefined);
    if (user && accounts()[user] !== 'here') mark(user, 'here');
    for (const [other, state] of Object.entries(accounts())) {
      if (other === user || (!user && state === 'here')) continue;
      if (state === 'here') {
        // The phone changed hands: also what is kept for whoever uses this phone.
        chooseWorkout(undefined);
        await Promise.allSettled([forgetRain(), forgetRaceEmergency(), clearRunPrefs()]);
        mark(other, 'gone');
      }
      await remove(other).then(() => mark(other, null), () => undefined); // tried again at the next opening
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Sign out and account deletion. True when everything of this account is off the phone. */
export async function accountLeaves(user: string): Promise<boolean> {
  try {
    mark(user, 'gone');
  } catch {
    // no local store: still remove what we can
  }
  try {
    await remove(user);
    mark(user, null);
    return true;
  } catch {
    return false;
  }
}
