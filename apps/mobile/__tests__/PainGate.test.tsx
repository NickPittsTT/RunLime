/** IR12-02 (independent review 2026-12-25-02): no guided or Coach workout before it is known whether the person is paused for pain. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react-native';
import { Alert } from 'react-native';
import Coach from '../app/(app)/coach';
import EventPlan from '../app/(app)/event-plan';
import Library from '../app/(app)/library';
import Plans from '../app/(app)/plans';
import RaceTraining from '../app/(app)/race-training';
import SessionTimer from '../app/(app)/session-timer';
import Training from '../app/(app)/training';
import { acceptCaveat, emptyCoach, finishTimerSession, linkCoachOuting, loadCoach, painPaused, pauseForPain, reportPain, saveCoach } from '@/lib/coachStore';
import { savedPlan, writePlan } from '@/lib/planStore';

const mockStore = new Map<string, string>();
/** What the phone's secure store does for Coach data. */
let mockMode: 'ok' | 'fails' | 'waits' = 'ok';
let mockGo: (() => void)[] = [];
let mockWriteFails = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => {
    if (k.startsWith('coach.v1.')) {
      if (mockMode === 'fails') throw new Error('keystore');
      if (mockMode === 'waits') await new Promise<void>((r) => mockGo.push(r));
    }
    return mockStore.get(k) ?? null;
  },
  setItemAsync: async (k: string, v: string) => {
    if (mockWriteFails) throw new Error('full');
    mockStore.set(k, v);
  },
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
let mockFocus: (() => void | (() => void)) | undefined;
let mockBlur: void | (() => void);
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'event', module: 'whole-body', level: '1', seed: '3' }),
  useFocusEffect: (fn: () => void | (() => void)) => jest.requireActual('react').useEffect(() => {
    mockFocus = fn;
    mockBlur = fn();
    return () => mockBlur?.();
  }, [fn]),
}));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'new' }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn() }));
jest.mock('expo-keep-awake', () => ({ activateKeepAwakeAsync: async () => undefined, deactivateKeepAwake: jest.fn() }));
const mockSession = { user: { id: 'alice' } };
jest.mock('@/state/session', () => ({ useSession: () => ({ session: mockSession, profile: { id: 'alice' } }) }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'premium.enabled': false, 'coach.enabled': true }) }));
jest.mock('@/lib/trainingHistory', () => ({ useHistory: () => ({ history: [], recordings: [], incomplete: false }) }));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [], getKept: () => null, setKept: jest.fn(), runOwner: () => 'alice' }));
const mockDate = new Date(Date.now() + 28 * 86_400_000).toISOString().slice(0, 10);
jest.mock('@/lib/raceDetail', () => ({ fetchRace: async () => null, useRace: () => ({ race: { id: 'event', name: 'Test race', status: 'published', starts_at: `${mockDate}T12:00:00Z`, distances: [{ distance_km: 5 }] } }) }));

const flush = () => act(async () => { for (let i = 0; i < 30; i++) await new Promise((r) => setImmediate(r)); });
const answer = async () => { mockMode = 'ok'; mockGo.splice(0).forEach((r) => r()); await flush(); };
const focusAgain = async () => { mockBlur?.(); await act(async () => { mockBlur = mockFocus!(); }); await flush(); };
const damage = (how: string) => {
  const piece = [...mockStore.keys()].find((k) => k === 'coach.v1.alice.a.0' || k === 'coach.v1.alice.b.0')!;
  if (how === 'not JSON') mockStore.set(piece, '{"painAt":');
  else if (how === 'an unknown shape') mockStore.set(piece, JSON.stringify({ rules: 7, painAt: '2026-12-01T10:00:00Z' }));
  else mockStore.delete(piece);
};
let alert: jest.SpyInstance;
const press = (text: string) => act(async () => { (alert.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[]).find((b) => b.text === text)!.onPress?.(); });

const today = new Date(Date.now() - 4 * 3_600_000).toISOString().slice(0, 10);
beforeEach(async () => {
  cleanup();
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  mockMode = 'ok'; mockGo = []; mockWriteFails = false;
  mockStore.clear();
  await writePlan('alice', `plan.alice.event.${mockDate}`, savedPlan.parse({ today, level: 'beginner', runsPerWeek: 5, distanceKm: 5, recent: { weeklyMinutes: 60 } }));
});

/** Every guided start the three screens offer now. */
const offers = {
  'Your training, workouts': { Show: Training, open: () => fireEvent.press(screen.getByTestId('training-open-workouts')), start: () => screen.queryByText(/^Tempo · 15/) },
  'Your training, First 5K': { Show: Training, open: () => fireEvent.press(screen.getByTestId('training-open-first5k')), start: () => screen.queryByText('Choose outing 1') },
  'the session timer': { Show: SessionTimer, open: () => undefined, start: () => screen.queryByTestId('timer-start') },
};
describe.each(Object.entries(offers))('%s', (_, { Show, open, start }) => {
  it('waits while the read is on its way, then shows the pause; leaving and coming back changes nothing; Resume opens it', async () => {
    await saveCoach('alice', pauseForPain(emptyCoach()));
    mockMode = 'waits';
    render(<Show />);
    open();
    await flush();
    expect(start()).toBeNull();
    await answer();
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    expect(start()).toBeNull();
    await focusAgain();
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    expect(start()).toBeNull();
    fireEvent.press(screen.getByText('Resume Coach'));
    await press('Resume');
    await flush();
    expect(start()).toBeTruthy();
    expect(painPaused(await loadCoach('alice'))).toBe(false);
  });
  it('the read fails: says so, no start; Try again brings the pause back', async () => {
    await saveCoach('alice', pauseForPain(emptyCoach()));
    mockMode = 'fails';
    render(<Show />);
    open();
    await flush();
    expect(screen.getByText(/Could not read your Coach plan/)).toBeTruthy();
    expect(start()).toBeNull();
    mockMode = 'ok';
    fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    expect(start()).toBeNull();
  });
  it('never used Coach: starts as before', async () => {
    render(<Show />);
    open();
    await flush();
    expect(start()).toBeTruthy();
  });
});

it('the race plan offers its sessions only when the pause is known', async () => {
  mockMode = 'waits';
  render(<RaceTraining />);
  await flush();
  expect(screen.getByText(/Week \d of/)).toBeTruthy();
  expect(screen.getByTestId('start-checking')).toBeTruthy();
  expect(screen.queryByText(/^Start /)).toBeNull();
  await answer();
  expect(screen.queryByTestId('start-checking')).toBeNull();
});

it('the timer asks once more when Start is pressed: pain reported meanwhile holds it', async () => {
  render(<SessionTimer />);
  await flush();
  await reportPain('alice'); // from another screen
  fireEvent.press(screen.getByTestId('timer-start'));
  await flush();
  expect(screen.getByTestId('pain-pause')).toBeTruthy();
  expect(screen.queryByTestId('timer-pause')).toBeNull();
});

describe('Coach data that is there but cannot be understood', () => {
  it.each(['not JSON', 'an unknown shape', 'a missing piece'])('%s: never an empty plan; nothing is changed; deleting it is the person’s own choice', async (how) => {
    await saveCoach('alice', pauseForPain(acceptCaveat(emptyCoach())));
    damage(how);
    const before = new Map(mockStore);
    await expect(loadCoach('alice')).rejects.toThrow();
    render(<Training />);
    fireEvent.press(screen.getByTestId('training-open-workouts'));
    await flush();
    expect(screen.getByText(/RunLime cannot understand it\. Nothing was deleted/)).toBeTruthy();
    expect(screen.queryByText(/^Tempo · 15/)).toBeNull();
    expect(mockStore).toEqual(before);
    fireEvent.press(screen.getByText('Delete my Coach plan'));
    await press('Cancel');
    expect(mockStore).toEqual(before);
    await press('Delete');
    await flush();
    expect(screen.getByText(/^Tempo · 15/)).toBeTruthy();
  });
  it.each([['Coach', Coach], ['the library', Library], ['Plans', Plans], ['Train for an event', EventPlan]])('%s says so too and offers Try again', async (_, Show) => {
    await saveCoach('alice', pauseForPain(acceptCaveat(emptyCoach())));
    const good = new Map(mockStore);
    damage('not JSON');
    render(<Show />);
    await flush();
    expect(screen.getByText(/RunLime cannot understand it/)).toBeTruthy();
    good.forEach((v, k) => mockStore.set(k, v));
    fireEvent.press(screen.getByText('Try again'));
    await flush();
    expect(screen.queryByText(/RunLime cannot understand it/)).toBeNull();
  });
});

describe('a pain answer that could not be saved', () => {
  const ways: [string, () => Promise<unknown>][] = [
    ['after a run', () => reportPain('alice')],
    ['after a coached outing', () => linkCoachOuting('alice', '2026-12-20', 'r1', 'pain')],
    ['after the timer', () => finishTimerSession('alice', null, 'pain', undefined, { kind: 'strength', minutes: 10 })],
  ];
  it.each(ways)('%s: the person is told, the pause holds, and it is saved with the next save', async (_, report) => {
    mockWriteFails = true;
    await expect(report()).rejects.toThrow();
    expect(alert).toHaveBeenCalledWith('Your pause could not be saved', expect.any(String));
    mockWriteFails = false;
    const d = await loadCoach('alice');
    expect(painPaused(d)).toBe(true);
    await saveCoach('alice', d);
    expect(painPaused(await loadCoach('alice'))).toBe(true);
    await saveCoach('alice', emptyCoach()); // clean up what this test holds
  });
  it.each(ways)('%s, by someone who never opened Coach: it still pauses', async (_, report) => {
    await report();
    expect(painPaused(await loadCoach('alice'))).toBe(true);
  });
});
