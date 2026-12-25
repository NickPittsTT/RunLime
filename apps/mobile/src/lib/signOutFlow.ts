import { Alert } from 'react-native';
import { coachOnPhone } from './coachStore';
import { plansOnPhone } from './planStore';
import { runOwner } from './runDb';
import { pendingRuns, syncRuns } from './runSync';

// Loaded only when signing out, so screens with a Sign out button do not load the tracker (and its native modules).
const tracker = () => require('./tracker') as typeof import('./tracker'); // eslint-disable-line @typescript-eslint/no-require-imports

/** IR-01: the owner-approved warning (message 2026-12-21-15 §1). */
export const pendingRunsWarning = (n: number) =>
  `${n} ${n === 1 ? 'run has' : 'runs have'} not uploaded yet. They stay on this phone for this account and upload when you sign back in.`;

/** Q25 (owner, 25 Dec 2026): the Coach plan is only on this phone, so say what each answer does before signing out. */
export const KEEP_PLAN_QUESTION =
  'Your Coach plan and race plans are only on this phone, not on RunLime’s server. Keep them here for when you sign back in, or remove them? Plans you keep stay encrypted and locked to this account: another account on this phone cannot open them. Removed plans cannot be brought back.';

/** IR12-05 (owner, 25 Dec 2026): a run is being recorded; only a sign-out button ends it. */
export const recordingWarning = (what: 'run' | 'walk') =>
  `Your ${what} is still being recorded. Signing out ends it and saves it on this phone for this account. It uploads now, or when you sign back in.`;
const recording = (): 'run' | 'walk' | null => {
  try {
    const run = tracker().activeRun();
    return run && (run.activity === 'walk' ? 'walk' : 'run');
  } catch {
    return null;
  }
};

/** Is there a plan to ask about? When that can't be told, ask: a plan never goes without a question. */
async function hasPlan(): Promise<boolean> {
  try {
    const user = runOwner();
    return !user || (await Promise.all([coachOnPhone(user), plansOnPhone(user)])).some(Boolean);
  } catch {
    return true;
  }
}

/**
 * Sign out from any screen (IR-01). Finished runs that are waiting are uploaded, then one question covers everything: a run
 * that is being recorded, runs that are still not on the server, and the Coach plan (Q25). Cancel, or closing the question,
 * keeps the account signed in and touches nothing (IR12-05). `signOut` itself ends and saves a recording, once.
 */
export async function confirmSignOut(signOut: (keepPlan?: boolean) => Promise<void>): Promise<void> {
  await syncRuns().catch(() => undefined);
  let n = 0;
  try {
    n = pendingRuns();
  } catch {
    // no local run store
  }
  const plan = await hasPlan();
  const what = recording();
  if (!what && !n && !plan) return signOut();
  return new Promise<void>((resolve) => {
    const go = (keepPlan?: boolean) => () => void signOut(keepPlan).finally(resolve);
    Alert.alert('Sign out?', [what ? recordingWarning(what) : '', n ? pendingRunsWarning(n) : '', plan ? KEEP_PLAN_QUESTION : ''].filter(Boolean).join('\n\n'), [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve() },
      ...(plan
        ? [{ text: 'Remove plan', style: 'destructive' as const, onPress: go(false) }, { text: 'Keep plan', onPress: go(true) }]
        : [{ text: 'Sign out', style: 'destructive' as const, onPress: go() }]),
    ], { cancelable: true, onDismiss: () => resolve() });
  });
}
