import { Alert } from 'react-native';

// IR-01 (owner message 2026-12-21-15): before signing out, a run in progress is kept and waiting runs are uploaded. If
// any are still not on the server, the owner-approved warning asks Sign out / Cancel; Cancel keeps the account signed in.
const mockOrder: string[] = [];
let mockPending = 0;
jest.mock('@/lib/tracker', () => ({ endRecordingForSignOut: async () => void mockOrder.push('keep run in progress') }));
jest.mock('@/lib/runSync', () => ({
  syncRuns: async () => void mockOrder.push('upload waiting runs'),
  pendingRuns: () => mockPending,
}));

// eslint-disable-next-line import/first
import { confirmSignOut, pendingRunsWarning } from '../src/lib/signOutFlow';

beforeEach(() => {
  mockOrder.length = 0;
  jest.restoreAllMocks();
});

describe('IR-01: sign-out warning for runs not yet uploaded', () => {
  it('uses the owner-approved wording', () => {
    expect(pendingRunsWarning(3)).toBe('3 runs have not uploaded yet. They stay on this phone for this account and upload when you sign back in.');
    expect(pendingRunsWarning(1)).toBe('1 run has not uploaded yet. They stay on this phone for this account and upload when you sign back in.');
  });

  it('nothing waiting: keeps the run in progress, uploads, then signs out with no question', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const signOut = jest.fn(async () => void mockOrder.push('sign out'));
    mockPending = 0;
    await confirmSignOut(signOut);
    expect(alert).not.toHaveBeenCalled();
    expect(mockOrder).toEqual(['keep run in progress', 'upload waiting runs', 'sign out']);
  });

  it('2 waiting: asks with Sign out / Cancel; Cancel stays signed in, Sign out signs out', async () => {
    mockPending = 2;
    const signOut = jest.fn(async () => undefined);
    let buttons: { text?: string; style?: string; onPress?: () => void }[] = [];
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => {
      buttons = (b ?? []) as typeof buttons;
    });
    const cancelled = confirmSignOut(signOut);
    await new Promise((r) => setImmediate(r));
    expect(alert).toHaveBeenCalledWith('Sign out?', pendingRunsWarning(2), expect.any(Array), expect.anything());
    expect(buttons.map((x) => x.text)).toEqual(['Cancel', 'Sign out']);
    buttons[0]?.onPress?.();
    await cancelled;
    expect(signOut).not.toHaveBeenCalled();

    const confirmed = confirmSignOut(signOut);
    await new Promise((r) => setImmediate(r));
    buttons[1]?.onPress?.();
    await confirmed;
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});
