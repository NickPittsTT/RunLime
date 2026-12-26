import { forgetRaceEmergency } from './emergency';
import { clearCoach } from './coachStore';
import { forgetRain } from './coachWeather';
import { clearContacts } from './emergencyContacts';
import { dropExports } from './exportFile';
import { chooseWorkout } from './guided';
import { forgetProfile } from './keptProfile';
import { clearPlans } from './planStore';
import { getKept, setKept } from './runDb';
import { clearRunPrefs, dropOldWeight, getWeightKg, setWeightKg } from './runPrefs';
import { forgetSteps } from './stepPrefs';

/**
 * FA-09: what belongs to one account on a shared phone (profile, Coach, race plans, weight, steps, emergency contacts, exports) goes when that
 * account signs out, and also when another account signs in without it. The phone remembers which accounts may still
 * have data here, so a removal that fails, or an app closed half way, is finished later.
 *
 * Q25 (owner, 25 Dec 2026): Coach and the race plans exist only on this phone, so the person is asked at sign-out: keep
 * them here for this account, or remove them. Kept data stays encrypted under that account's own key; no other account can
 * open it. A sign-in that only expired is not a sign-out and nobody was asked, so Coach and the plans are kept then too; the
 * rest goes as soon as someone else signs in. Account deletion removes everything.
 *
 * here = signed in, or the sign-in expired; gone = everything still has to go; leaving = all but Coach and the plans still
 * has to go; kept = only Coach and the plans are here, for this account.
 */
const KEY = 'accounts';
type State = 'here' | 'gone' | 'leaving' | 'kept';
type Accounts = Record<string, State>;
const accounts = (): Accounts => getKept<Accounts>(KEY) ?? {};
const mark = (user: string, state: State | null) => {
  const all = accounts();
  if (state) all[user] = state;
  else delete all[user];
  setKept(KEY, Object.keys(all).length ? all : null);
};

/** Removes what one account has here (`keepPlan`: all but Coach and the race plans); rejects when any part could not be
 *  removed (the others are still removed). */
async function remove(user: string, keepPlan: boolean) {
  const done = await Promise.allSettled([...(keepPlan ? [] : [clearCoach(user), clearPlans(user)]), forgetProfile(user), setWeightKg(user, null), forgetSteps(user), clearContacts(user), dropExports()]);
  if (done.some((d) => d.status === 'rejected')) throw new Error('Some data could not be removed from this phone');
}

async function finish(user: string) {
  const keepPlan = accounts()[user] === 'leaving';
  await remove(user, keepPlan);
  mark(user, keepPlan ? 'kept' : null);
}

/** Someone is signed in (or nobody is): everyone else's data goes, but for a Coach plan kept for its own account. Runs one after another, never twice at once. */
let chain: Promise<unknown> = Promise.resolve();
export function onlyAccount(user: string | null): Promise<void> {
  const run = chain.then(async () => {
    // The weight of build 10 and before has no name on it: it is this person's only if they were signed in at the update.
    if (!Object.keys(accounts()).length) await (user ? getWeightKg(user) : dropOldWeight()).catch(() => undefined);
    if (user) {
      // "Remove it" that could not be finished at the sign-out: once more, before this account's own data shows again.
      if (accounts()[user] === 'gone') await finish(user).catch(() => undefined);
      if (accounts()[user] !== 'here') mark(user, 'here');
    }
    for (const [other, state] of Object.entries(accounts())) {
      if (other === user || state === 'kept') continue;
      if (!user && state === 'here') {
        // The server ended this sign-in. Its profile opens nothing now, and comes again with the next sign-in (B12-3).
        await forgetProfile(other).catch(() => undefined);
        continue;
      }
      if (state === 'here') {
        // The phone changed hands: also what is kept for whoever uses this phone.
        chooseWorkout(undefined);
        await Promise.allSettled([forgetRain(), forgetRaceEmergency(), clearRunPrefs()]);
        mark(other, 'leaving');
      }
      await finish(other).catch(() => undefined); // tried again at the next opening
    }
  });
  chain = run.catch(() => undefined);
  return run;
}

/** Sign out and account deletion. `keepPlan`: the person chose to keep Coach and the race plans here for this account.
 *  True when everything that has to go is off the phone. */
export async function accountLeaves(user: string, keepPlan = false): Promise<boolean> {
  try {
    mark(user, keepPlan ? 'leaving' : 'gone');
  } catch {
    // no local store: still remove what we can
  }
  try {
    await remove(user, keepPlan);
    mark(user, keepPlan ? 'kept' : null);
    return true;
  } catch {
    return false;
  }
}
