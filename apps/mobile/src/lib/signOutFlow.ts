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
 * Sign out from any screen (IR-01). A run in progress is ended and kept first, then anything waiting is uploaded. One
 * question covers what stays on the phone: runs that are still not on the server, and the Coach plan (Q25). Cancel, or
 * closing the question, keeps the account signed in.
 */
export async function confirmSignOut(signOut: (keepPlan?: boolean) => Promise<void>): Promise<void> {
  await Promise.resolve().then(() => tracker().endRecordingForSignOut()).catch(() => undefined);
  await syncRuns().catch(() => undefined);
  let n = 0;
  try {
    n = pendingRuns();
  } catch {
    // no local run store
  }
  const plan = await hasPlan();
  if (!n && !plan) return signOut();
  return new Promise<void>((resolve) => {
    const go = (keepPlan?: boolean) => () => void signOut(keepPlan).finally(resolve);
    Alert.alert('Sign out?', [n ? pendingRunsWarning(n) : '', plan ? KEEP_PLAN_QUESTION : ''].filter(Boolean).join('\n\n'), [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve() },
      ...(plan
        ? [{ text: 'Remove plan', style: 'destructive' as const, onPress: go(false) }, { text: 'Keep plan', onPress: go(true) }]
        : [{ text: 'Sign out', style: 'destructive' as const, onPress: go() }]),
    ], { cancelable: true, onDismiss: () => resolve() });
  });
}
