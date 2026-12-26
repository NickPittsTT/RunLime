/** IR12-02 (retest 2026-12-25-02-followup-01): a saved pain pause ends only with Resume, or with the plan. No older copy ends it. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert } from 'react-native';
import { coachRules, dateOf, seasonOn } from '@runlime/shared/training';
import EventPlan from '../app/(app)/event-plan';
import HomeScreen from '../app/(app)/index';
import { acceptCaveat, beginEvent, clearCoach, emptyCoach, joinSeason, loadCoach, painPaused, recordFeel, reportPain, resumePain, saveCoach, todayTT, type CoachData } from '@/lib/coachStore';
import { startState } from '@/lib/workoutStart';
import { queryMock } from '../test-utils/races';

const mockStore = new Map<string, string>();
let mockMode: 'ok' | 'fails' | 'waits' = 'ok';
let mockGo: (() => void)[] = [];
let mockWriteFails = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => {
    if (mockMode === 'fails') throw new Error('keystore');
    if (mockMode === 'waits') await new Promise<void>((r) => mockGo.push(r));
    return mockStore.get(k) ?? null;
  },
  setItemAsync: async (k: string, v: string) => {
    if (mockWriteFails) throw new Error('full');
    mockStore.set(k, v);
  },
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
let mockFocus: Set<{ fn: () => void | (() => void); off: void | (() => void) }> = new Set();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (fn: () => void | (() => void)) => jest.requireActual('react').useEffect(() => {
    const it = { fn, off: fn() };
    mockFocus.add(it);
    return () => { mockFocus.delete(it); it.off?.(); };
  }, [fn]),
}));
let mockUser = 'alice';
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: mockUser } }, profile: { id: mockUser, display_name: 'Test Runner', nickname: null }, signOut: jest.fn() }) }));
const mockFrom = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { from: (t: string) => mockFrom(t) } }));
const mockSettings = { 'premium.enabled': false, 'coach.enabled': true };
jest.mock('@/lib/settings', () => ({ ...jest.requireActual('@/lib/settings'), usePublicSettings: () => mockSettings }));
jest.mock('@/lib/tracker', () => ({ checkRunOnLaunch: async () => 'none', appSession: () => 1 }));
jest.mock('@/lib/runSync', () => ({ loadTotals: async () => null }));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [], getKept: () => null, setKept: jest.fn(), runOwner: () => mockUser }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
type Live = { state: string; race: { starts_at: string; original_starts_at: string | null; status: string } | null };
let mockAnswers: ((r: Live) => void)[] = [];
jest.mock('@/lib/raceDetail', () => ({ fetchRace: () => new Promise((r) => mockAnswers.push(r)) }));
const mockAlert = jest.fn();
jest.mock('@/lib/coachAlerts', () => ({ ...jest.requireActual('@/lib/coachAlerts'), coachAlert: (...a: unknown[]) => mockAlert(...a) }));

const NOW = '2026-12-25T15:00:00Z'; // in the Christmas Countdown
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date(NOW),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); });

const flush = () => act(async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); });
const readsAnswer = async () => { mockMode = 'ok'; mockGo.splice(0).forEach((r) => r()); await flush(); };
const leave = () => act(async () => { for (const x of mockFocus) { x.off?.(); x.off = undefined; } });
const comeBack = async () => { await act(async () => { for (const x of mockFocus) x.off = x.fn(); }); await flush(); };
/** RunLime closed and opened again: only what is on the phone counts. */
const reopened = async (user = 'alice'): Promise<CoachData> => {
  let again!: Promise<CoachData>;
  jest.isolateModules(() => { again = (require('@/lib/coachStore') as typeof import('@/lib/coachStore')).loadCoach(user); }); // eslint-disable-line @typescript-eslint/no-require-imports
  return again;
};
const mayStart = async (user = 'alice') => startState({ data: await reopened(user) });

/** What the Resume button does, for the pause that is shown now. */
const pressResume = async (user = 'alice') => resumePain(user, (await loadCoach(user)).pain.n);

const RACE = '11111111-1111-4111-8111-111111111111';
const event = { today: '2026-12-25', raceDate: '2027-05-01', distance: '10k' as const, ability: 'intermediate' as const, days: 4 };
const accepted = () => acceptCaveat(emptyCoach());
const withEvent = () => beginEvent(accepted(), event, { id: RACE, name: 'Test 10K' });
const live = (starts_at: string, status: string): Live => ({ state: 'ready', race: { starts_at, original_starts_at: null, status } });
const cancelled = live('2027-05-01T06:00:00-04:00', 'cancelled');
const newDate = live('2027-06-05T06:00:00-04:00', 'published');
const unchanged = live('2027-05-01T06:00:00-04:00', 'published');
const raceAnswers = async (r: Live) => { mockAnswers.splice(0).forEach((a) => a(r)); await flush(); };

beforeEach(async () => {
  cleanup();
  jest.clearAllMocks();
  jest.setSystemTime(new Date(NOW));
  jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockMode = 'ok'; mockGo = []; mockAnswers = []; mockWriteFails = false; mockUser = 'alice'; mockFocus = new Set();
  mockStore.clear();
  mockFrom.mockImplementation(() => queryMock({ data: [], error: null, count: 0 } as never));
  await AsyncStorage.clear();
  await AsyncStorage.setItem('runlime.preferences.v1', JSON.stringify({ onboarded: true, regionIds: [], distanceKm: [] }));
});

describe('a) joining a season from Home', () => {
  const season = seasonOn(dateOf(todayTT(new Date(NOW))))!;
  const joined = (d: CoachData) => Object.keys(d.seasons).length;
  const join = async () => { fireEvent.press(screen.getByText(/^Join /)); await flush(); };
  it.each(['late', 'failed', 'done'] as const)('the refresh of Home is %s: joined, and the pause stays', async (refresh) => {
    expect(season).toBeTruthy();
    await saveCoach('alice', accepted());
    render(<HomeScreen />);
    await flush();
    await leave();
    await reportPain('alice');
    expect(await mayStart()).toBe('paused');
    mockMode = refresh === 'late' ? 'waits' : refresh === 'failed' ? 'fails' : 'ok';
    await comeBack();
    if (refresh === 'failed') mockMode = 'ok'; // this one read failed; the phone works again
    await join();
    await readsAnswer();
    const d = await reopened();
    expect(joined(d)).toBe(1);
    expect(startState({ data: d })).toBe('paused');
    expect(mockPush).toHaveBeenCalledWith('/season');
  });
  it('without a pause it joins as before', async () => {
    await saveCoach('alice', accepted());
    render(<HomeScreen />);
    await flush();
    await join();
    expect(joined(await reopened())).toBe(1);
    expect(await mayStart()).toBe('ready');
  });
  it('the phone cannot save: nothing changes, and the pause stays', async () => {
    await saveCoach('alice', accepted());
    render(<HomeScreen />);
    await flush();
    await reportPain('alice');
    mockWriteFails = true;
    await join();
    expect(joined(await reopened())).toBe(0);
    expect(await mayStart()).toBe('paused');
  });
});

describe.each([['b) the race is cancelled', cancelled], ['c) the race has a new date', newDate]])('%s', (_, change) => {
  it('late, after the screen was left: no save, no notice; the next visit picks it up and the pause stays', async () => {
    await saveCoach('alice', withEvent());
    render(<EventPlan />);
    await flush();
    await leave();
    await reportPain('alice');
    const before = new Map(mockStore);
    await raceAnswers(change);
    expect(mockStore).toEqual(before);
    expect(mockAlert).not.toHaveBeenCalled();
    expect(await mayStart()).toBe('paused');
    await comeBack();
    await raceAnswers(change);
    const d = await reopened();
    expect(d.event!.paused ?? d.event!.message).toBeTruthy();
    expect(startState({ data: d })).toBe('paused');
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
  it('while the screen is open and pain was saved meanwhile: the change is saved, with the pause', async () => {
    await saveCoach('alice', withEvent());
    render(<EventPlan />);
    await flush();
    await reportPain('alice');
    await raceAnswers(change);
    const d = await reopened();
    expect(d.event!.paused ?? d.event!.message).toBeTruthy();
    expect(startState({ data: d })).toBe('paused');
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
  });
  it('late, after another account signed in: neither account is changed, no notice', async () => {
    await saveCoach('alice', withEvent());
    await saveCoach('bob', accepted());
    const view = render(<EventPlan />);
    await flush();
    mockUser = 'bob';
    view.rerender(<EventPlan />);
    await flush();
    const before = new Map(mockStore);
    await raceAnswers(change);
    expect(mockStore).toEqual(before);
    expect(mockAlert).not.toHaveBeenCalled();
  });
  it('it cannot be saved: no notice, the plan still shows, and the next visit tries again', async () => {
    await saveCoach('alice', withEvent());
    render(<EventPlan />);
    await flush();
    mockWriteFails = true;
    await raceAnswers(change);
    expect(mockAlert).not.toHaveBeenCalled();
    expect(screen.queryByText(/Could not read your Coach plan/)).toBeNull();
    mockWriteFails = false;
    await leave();
    await comeBack();
    await raceAnswers(change);
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
});
it('the race did not change: nothing is saved, and the pause stays', async () => {
  await saveCoach('alice', withEvent());
  render(<EventPlan />);
  await flush();
  await reportPain('alice');
  const before = new Map(mockStore);
  await raceAnswers(unchanged);
  expect(mockStore).toEqual(before);
  expect(await mayStart()).toBe('paused');
});

describe('the one place that saves Coach data', () => {
  const old = withEvent();
  const wipes: [string, (d: CoachData) => CoachData][] = [
    ['the copy itself', (d) => d],
    ['a season joined', (d) => joinSeason(d, { id: 'carnival-ready', year: 2027 })],
    ['another answer', (d) => recordFeel(d, '2026-12-24', 'easy')],
    ['a new race plan', (d) => beginEvent(d, event)],
  ];
  it.each(wipes)('%s, from an older copy, keeps the pause', async (_, change) => {
    await saveCoach('alice', old);
    await reportPain('alice');
    await saveCoach('alice', change(old));
    expect(await mayStart()).toBe('paused');
  });
  it('Resume ends it, also in the same moment as the pause and when the clock was set back', async () => {
    for (const clock of [NOW, '2026-12-20T15:00:00Z']) {
      jest.setSystemTime(new Date(NOW));
      await saveCoach('alice', old);
      await reportPain('alice');
      jest.setSystemTime(new Date(clock));
      await pressResume();
      expect(await mayStart()).toBe('ready');
    }
  });
  it('pain again after Resume pauses again, also in the same moment, and a copy from before it does not end it', async () => {
    await saveCoach('alice', old);
    await reportPain('alice');
    const resumed = await pressResume();
    await reportPain('alice');
    expect(await mayStart()).toBe('paused');
    await saveCoach('alice', resumed); // the Resume of the first pause does not end the second
    expect(await mayStart()).toBe('paused');
    await pressResume();
    expect(await mayStart()).toBe('ready');
  });
  /** Exactly what an older version left on the phone. */
  const leftBy = (build: 10 | 11, d: object) => {
    const { pain: _, ...rest } = { ...old, ...d } as CoachData;
    mockStore.set('coach.v1.alice.n', build === 10 ? '1' : 'a:1');
    mockStore.set(build === 10 ? 'coach.v1.alice.0' : 'coach.v1.alice.a.0', JSON.stringify(rest));
  };
  it.each([
    ['build 10, a pain answer', 10, { sessions: { '2026-12-24': 'pain' } }],
    ['build 11', 11, { painAt: '2026-12-24T10:00:00.000Z' }],
    ['build 11, resumed once before', 11, { painAt: '2026-12-24T10:00:00.000Z', resumedAt: '2026-12-24T09:00:00.000Z' }],
  ] as const)('a pause saved by %s holds after the update, an older copy does not end it, and Resume does', async (_, build, d) => {
    leftBy(build, d);
    expect(await mayStart()).toBe('paused');
    await saveCoach('alice', joinSeason(old, { id: 'carnival-ready', year: 2027 }));
    expect(await mayStart()).toBe('paused');
    await pressResume();
    expect(await mayStart()).toBe('ready');
    leftBy(build, d); // and without a save in between
    await pressResume();
    expect(await mayStart()).toBe('ready');
  });
  it('a pause of build 11 that was resumed there does not come back', async () => {
    leftBy(11, { sessions: { '2026-12-24': 'pain' }, resumedAt: '2026-12-24T19:00:00.000Z' });
    expect(await mayStart()).toBe('ready');
  });
  it('deleting the plan ends it; another account is never paused by it', async () => {
    await saveCoach('alice', old);
    await saveCoach('bob', old);
    await reportPain('alice');
    await saveCoach('bob', old);
    expect(await mayStart('bob')).toBe('ready');
    expect(painPaused(await reopened('alice'))).toBe(true);
    await clearCoach('alice');
    expect(await mayStart()).toBe('ready');
  });
  it('a pause that could not be saved holds against an older copy, and is saved with it', async () => {
    await saveCoach('alice', old);
    mockWriteFails = true;
    await expect(reportPain('alice')).rejects.toThrow();
    mockWriteFails = false;
    await saveCoach('alice', old);
    expect(await mayStart()).toBe('paused');
  });
  it('data that cannot be understood is not saved over', async () => {
    await saveCoach('alice', old, 'pain');
    const piece = [...mockStore.keys()].find((k) => /\.[ab]\.0$/.test(k))!;
    mockStore.set(piece, '{"painAt":');
    const before = new Map(mockStore);
    await expect(saveCoach('alice', old)).rejects.toThrow();
    expect(mockStore).toEqual(before);
  });
});
it('Resume ends only the pause that the person saw: a newer one stays and is shown', async () => {
  await saveCoach('alice', withEvent(), 'pain');
  render(<EventPlan />);
  await flush();
  await raceAnswers(unchanged);
  await reportPain('alice'); // from another screen, while already paused
  const resume = async () => {
    fireEvent.press(screen.getByText('Resume Coach'));
    await act(async () => { ((Alert.alert as jest.Mock).mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[]).find((b) => b.text === 'Resume')!.onPress!(); });
    await flush();
  };
  await resume();
  expect(screen.getByTestId('pain-pause')).toBeTruthy();
  expect(await mayStart()).toBe('paused');
  await resume();
  expect(screen.queryByTestId('pain-pause')).toBeNull();
  expect(await mayStart()).toBe('ready');
});
it('a Resume that cannot be saved leaves the pause, also on the screen', async () => {
  await saveCoach('alice', withEvent(), 'pain');
  render(<EventPlan />);
  await flush();
  await raceAnswers(unchanged);
  mockWriteFails = true;
  fireEvent.press(screen.getByText('Resume Coach'));
  await act(async () => { ((Alert.alert as jest.Mock).mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[]).find((b) => b.text === 'Resume')!.onPress!(); });
  await flush();
  expect(screen.getByTestId('pain-pause')).toBeTruthy();
  expect(await mayStart()).toBe('paused');
});
it('the wording version used here is the current one', () => expect(accepted().caveat?.version).toBe(coachRules.wording.caveatVersion));
