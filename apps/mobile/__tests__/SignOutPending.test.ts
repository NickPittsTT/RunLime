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

const mockSecure = new Map<string, string>();
let mockFault = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => { if (mockFault) throw new Error('keystore'); return mockSecure.get(k) ?? null; },
  setItemAsync: async (k: string, v: string) => void mockSecure.set(k, v),
  deleteItemAsync: async (k: string) => void mockSecure.delete(k),
}));
jest.mock('@/lib/runDb', () => ({ runOwner: () => 'alice' }));

// eslint-disable-next-line import/first
import { coachOnPhone, clearCoach, emptyCoach, acceptCaveat, loadCoach, saveCoach } from '../src/lib/coachStore';
// eslint-disable-next-line import/first
import { writePlan } from '../src/lib/planStore';
// eslint-disable-next-line import/first
import { confirmSignOut, KEEP_PLAN_QUESTION, pendingRunsWarning } from '../src/lib/signOutFlow';

beforeEach(() => {
  mockOrder.length = 0;
  mockSecure.clear();
  mockFault = false;
  mockPending = 0;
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

describe('Q25: keep my Coach plan on this phone, or remove it', () => {
  type B = { text?: string; onPress?: () => void }[];
  const ask = () => {
    const seen: { message?: string; buttons: B } = { buttons: [] };
    jest.spyOn(Alert, 'alert').mockImplementation((_t, m, b) => { seen.message = m; seen.buttons = (b ?? []) as B; });
    return seen;
  };
  const press = async (seen: { buttons: B }, text: string, signOut: jest.Mock) => {
    const done = confirmSignOut(signOut);
    for (let i = 0; i < 50 && !seen.buttons.length; i++) await new Promise((r) => setImmediate(r));
    seen.buttons.find((x) => x.text === text)!.onPress!();
    seen.buttons = [];
    await done;
  };
  const withPlan = () => saveCoach('alice', { ...emptyCoach(), extras: [{ id: 'x', date: '2026-12-01', kind: 'walk', minutes: 20 }] });

  it('asks before signing out; Keep, Remove and Cancel each do what they say', async () => {
    await withPlan();
    const seen = ask();
    const signOut = jest.fn(async (_keep?: boolean) => undefined);
    await press(seen, 'Cancel', signOut);
    expect(seen.message).toBe(KEEP_PLAN_QUESTION);
    expect(signOut).not.toHaveBeenCalled();
    await press(seen, 'Keep plan', signOut);
    expect(signOut).toHaveBeenLastCalledWith(true);
    await press(seen, 'Remove plan', signOut);
    expect(signOut).toHaveBeenLastCalledWith(false);
  });
  it('a race plan alone also asks; the runs warning comes in the same question', async () => {
    await writePlan('alice', 'race-2027-01-10', { today: '2026-12-01', level: 'beginner', runsPerWeek: 3, distanceKm: 5, revision: 'r', links: {} });
    mockPending = 1;
    const seen = ask();
    await press(seen, 'Keep plan', jest.fn(async () => undefined));
    expect(seen.message).toBe(`${pendingRunsWarning(1)}\n\n${KEEP_PLAN_QUESTION}`);
  });
  it('only the accepted safety notice: no plan, no question. A phone store that can’t be read: ask', async () => {
    await saveCoach('alice', acceptCaveat(emptyCoach()));
    const seen = ask();
    const signOut = jest.fn(async (_keep?: boolean) => undefined);
    await confirmSignOut(signOut);
    expect(Alert.alert).not.toHaveBeenCalled();
    mockFault = true;
    await press(seen, 'Keep plan', signOut);
    expect(signOut).toHaveBeenLastCalledWith(true);
  });
  it('another account can never open a kept plan, and has none of its own', async () => {
    await withPlan();
    expect((await loadCoach('bob')).extras).toEqual([]);
    expect(await coachOnPhone('bob')).toBe(false);
    await clearCoach('bob');
    expect((await loadCoach('alice')).extras).toHaveLength(1);
  });
});
