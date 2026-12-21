import { render, screen, within } from '@testing-library/react-native';
import { coachRules, day, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import {
  advance, beginPlan, emptyCoach, loadCoach, recordFeel, saveCoach, thisWeek,
  type CoachData,
} from '@/lib/coachStore';
import { takeWorkout } from '@/lib/guided';
import { createChunkedStorage } from '@/lib/chunkedSecureStore';

// Owner message 2026-12-21-11 §1–§2 (map C-37): seven goals, programme length, blocks, strength sessions, the end of a programme.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false }) }));
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));

// Monday 4 January 2027, mid-morning in Port of Spain. Only the clock is faked.
const MONDAY = day.parse('2027-01-04');
const iso = (n: number) => new Date(n * 86400000).toISOString().slice(0, 10);
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date('2027-01-04T15:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => {
  jest.useRealTimers();
  expect(mockNetwork).not.toHaveBeenCalled();
});
beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  takeWorkout();
});
const setup = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'start_running', days: 4, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false, ...over });
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-01-04T10:00:00Z' } });
async function openPlan(d: CoachData) {
  await saveCoach('alice', d);
  render(<CoachScreen />);
  expect(await screen.findByTestId('coach-plan')).toBeTruthy();
}

describe('Coach programmes on the phone (21-11 §1–§2)', () => {
  it('shows the week of the programme, the block, and a strength session without a run-screen start', async () => {
    const d = beginPlan(accepted(), setup({ goal: 'get_stronger', days: 3, programmeDays: 90 }), MONDAY);
    await openPlan(d);
    expect(screen.getByText(/Week 1 of 13 · Get stronger and fitter/)).toBeTruthy();
    expect(screen.getByTestId('coach-block')).toHaveTextContent('Block 1 of 3');
    const plan = thisWeek(d, MONDAY)!;
    const strength = plan.sessions.find(s => s.kind === 'strength')!;
    expect(strength).toBeTruthy();
    const dayBox = within(screen.getByTestId(`coach-day-${strength.day}`));
    expect(dayBox.getByText(/Strength circuit, 20 min/)).toBeTruthy();
    expect(dayBox.queryByText(coachRules.wording.startSession)).toBeNull();
  });
  it('a Coach v1 "First 5K" set-up saved on the phone opens as "Train for an event", linked to the race plan', async () => {
    const d = beginPlan(accepted(), setup({ goal: 'train_for_event' }), MONDAY);
    const raw = JSON.parse(JSON.stringify(d));
    raw.setup.goal = 'first_5k';
    delete raw.setup.programmeDays;
    // Written as an older version of the app would have stored it (chunked, encrypted store), skipping today's checks.
    await createChunkedStorage(jest.requireMock('expo-secure-store')).setItem('coach.v1.alice', JSON.stringify(raw));
    const loaded = await loadCoach('alice');
    expect(loaded.setup).toMatchObject({ goal: 'train_for_event', programmeDays: 90 });
  });
  it('after the last week the programme is complete and offers a new one', async () => {
    const d = beginPlan(accepted(), setup({ programmeDays: 90 }), MONDAY);
    await openPlan({ ...d, state: { ...d.state!, status: 'complete' } });
    expect(screen.getByTestId('coach-complete')).toBeTruthy();
    expect(screen.getByText(coachRules.wording.programmeEnd)).toBeTruthy();
  });
  it('a strength day marked done does not stand in for a missed walk or run', () => {
    let d = beginPlan(accepted(), setup({ goal: 'get_stronger', days: 3, programmeDays: 90 }), MONDAY);
    const plan = thisWeek(d, MONDAY)!;
    const strength = plan.sessions.find(s => s.kind === 'strength')!;
    const cardio = plan.sessions.filter(s => s.kind !== 'strength');
    d = recordFeel(d, iso(MONDAY + strength.day), 'easy');
    for (const s of cardio.slice(1)) d = recordFeel(d, iso(MONDAY + s.day), 'easy');
    expect(advance(d, MONDAY + 7).notes).toEqual(['repeat']);
  });
});
