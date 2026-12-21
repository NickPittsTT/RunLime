import { Alert } from 'react-native';
import { pendingRuns, syncRuns } from './runSync';

// Loaded only when signing out, so screens with a Sign out button do not load the tracker (and its native modules).
const tracker = () => require('./tracker') as typeof import('./tracker'); // eslint-disable-line @typescript-eslint/no-require-imports

/** IR-01: the owner-approved warning (message 2026-12-21-15 §1). */
export const pendingRunsWarning = (n: number) =>
  `${n} ${n === 1 ? 'run has' : 'runs have'} not uploaded yet. They stay on this phone for this account and upload when you sign back in.`;

/**
 * Sign out from any screen (IR-01). A run in progress is ended and kept first, then anything waiting is uploaded. If
 * runs are still not on the server, ask: Sign out (they stay on this phone for this account) or Cancel.
 */
export async function confirmSignOut(signOut: () => Promise<void>): Promise<void> {
  await Promise.resolve().then(() => tracker().endRecordingForSignOut()).catch(() => undefined);
  await syncRuns().catch(() => undefined);
  let n = 0;
  try {
    n = pendingRuns();
  } catch {
    // no local run store
  }
  if (!n) return signOut();
  return new Promise<void>((resolve) => {
    Alert.alert('Sign out?', pendingRunsWarning(n), [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve() },
      { text: 'Sign out', style: 'destructive', onPress: () => void signOut().finally(resolve) },
    ], { cancelable: true, onDismiss: () => resolve() });
  });
}
