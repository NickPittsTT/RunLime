import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { coachRules, dateOf, day, seasonOn } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import { SeasonCard } from '@/components/SeasonCard';
import { beginPlan, emptyCoach, joinSeason, loadCoach, saveCoach, type CoachData } from '@/lib/coachStore';

// Seasons (message 2026-12-21-11 §8, map C-47): join from Coach, the season's focus, hydration and example weeks; an
// admin override from settings moves the dates. Personal and on this phone only.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
let mockSettings: Record<string, unknown> = {};
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false, ...mockSettings }) }));
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [] }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));
const mockChoose = jest.fn();
jest.mock('@/lib/guided', () => ({ chooseWorkout: (x: unknown) => mockChoose(x) }));

beforeAll(() => {
  jest.useFakeTimers({
    now: new Date('2028-02-28T15:00:00Z'), // the day before the 2028 leap-day Carnival Tuesday
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); expect(mockNetwork).not.toHaveBeenCalled(); });
beforeEach(() => { mockStore.clear(); mockSettings = {}; jest.clearAllMocks(); });
const w = coachRules.wording;
const planned = (): CoachData => beginPlan({ ...emptyCoach(), caveat: { version: w.caveatVersion, at: '2028-02-01T10:00:00Z' } },
  { goal: 'walk_more', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false }, day.parse('2028-02-28'));

describe('seasons on Coach', () => {
  it('offers Carnival Ready with the days to go; joining shows the focus, the hydration line and example weeks; leaving undoes it', async () => {
    await saveCoach('alice', planned());
    render(<CoachScreen />);
    const card = await screen.findByTestId('coach-season');
    expect(card).toHaveTextContent(/Carnival Ready/);
    expect(card).toHaveTextContent(/2 days to go/); // 28 and 29 February 2028
    expect(card).toHaveTextContent(w.seasonPersonal, { exact: false });
    fireEvent.press(screen.getByTestId('coach-season-join'));
    expect(await screen.findByTestId('coach-season-hydration')).toHaveTextContent(/water/i);
    await waitFor(async () => expect((await loadCoach('alice')).seasons).toEqual({ 'carnival-ready:2028': '2028-02-28' }));
    fireEvent.press(screen.getByTestId('coach-season-start-0-0'));
    expect(mockChoose).toHaveBeenCalledWith(expect.objectContaining({ activity: 'walk', workout: expect.objectContaining({ steps: expect.any(Array) }) }));
    expect(mockPush).toHaveBeenCalledWith('/run');
    fireEvent.press(screen.getByTestId('coach-season-leave'));
    expect(await screen.findByTestId('coach-season-join')).toBeTruthy();
    await waitFor(async () => expect((await loadCoach('alice')).seasons).toEqual({}));
  });
  it('BR-1: after "Pain or unwell" its sessions wait until Resume', async () => {
    const d = joinSeason(planned(), seasonOn(dateOf(day.parse('2028-02-28')))!);
    const { rerender } = render(<SeasonCard data={{ ...d, painAt: '2028-02-28' as never }} update={jest.fn()} overrides={undefined} />);
    fireEvent.press(screen.getByTestId('coach-season-start-0-0'));
    expect(mockPush).not.toHaveBeenCalled();
    expect(screen.getAllByText(/press Resume Coach further down this screen/)).toHaveLength(screen.getAllByTestId(/^coach-season-start-/).length); // BR-4
    rerender(<SeasonCard data={d} update={jest.fn()} overrides={undefined} />);
    expect(screen.queryByTestId('paused-here')).toBeNull();
    fireEvent.press(screen.getByTestId('coach-season-start-0-0'));
    expect(mockPush).toHaveBeenCalledWith('/run');
  });
  it('an admin override from settings moves the season (here: Carnival Ready ended early, so no season today)', async () => {
    mockSettings = { 'coach.season_overrides': [{ season: 'carnival-ready', year: 2028, starts_on: '2028-01-02', ends_on: '2028-02-20' }] };
    await saveCoach('alice', planned());
    render(<CoachScreen />);
    await screen.findByTestId('coach-plan');
    expect(screen.queryByTestId('coach-season')).toBeNull();
  });
});
