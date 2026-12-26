import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { type ComponentType } from 'react';
import { coachLibrary, coachRules, seasonContent } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import EventPlanScreen from '../app/(app)/event-plan';
import HomeScreen from '../app/(app)/index';
import JourneyScreen from '../app/(app)/journey';
import LibraryScreen from '../app/(app)/library';
import PlansScreen from '../app/(app)/plans';
import ReviewScreen from '../app/(app)/coach-review';
import SeasonScreen from '../app/(app)/season';
import WhatsNextScreen from '../app/(app)/whats-next';
import { beginPlan, emptyCoach, joinSeason, loadCoach, painPaused, saveCoach, todayTT, type CoachData } from '@/lib/coachStore';
import { queryMock, race } from '../test-utils/races';

// B12-1 (owner, 26 Dec 2026): every button on Home works the same as the same item in the side menu, with and without a
// plan, before and after the Coach safety notice, and while paused for pain.
jest.setTimeout(60_000);
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockPush, replace: mockPush, back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
const mockSession = { session: { user: { id: 'alice' } }, profile: { id: 'alice', display_name: 'Ana Lopez', nickname: 'Speedy', home_region_id: null }, signOut: jest.fn() };
jest.mock('@/state/session', () => ({ useSession: () => mockSession }));
let mockSettings: Record<string, unknown> = {};
jest.mock('@/lib/settings', () => ({ ...jest.requireActual('@/lib/settings'), usePublicSettings: () => mockSettings }));
const mockFrom = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { from: (t: string) => mockFrom(t), rpc: async () => ({ data: null, error: null }) } }));
jest.mock('@/lib/pilot', () => ({ loadPilotStatus: async () => ({ required: false }) }));
jest.mock('@/lib/activityNotice', () => ({ loadActivityStatus: async () => ({ required: false }) }));
jest.mock('@/lib/preferences', () => ({ ...jest.requireActual('@/lib/preferences'), loadPreferences: async () => ({ onboarded: true, regionIds: [], distanceKm: [] }) }));
jest.mock('@/lib/tracker', () => ({ checkRunOnLaunch: async () => 'none', appSession: () => 1 }));
jest.mock('@/lib/runSync', () => ({ loadTotals: async () => null }));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [], runOwner: () => 'alice', getKept: () => null, setKept: () => undefined }));
jest.mock('@/lib/rsvp', () => ({ ...jest.requireActual('@/lib/rsvp'), useRsvpCounts: () => new Map() }));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: async () => undefined }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn() }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
const mockChoose = jest.fn();
jest.mock('@/lib/guided', () => ({ ...jest.requireActual('@/lib/guided'), chooseWorkout: (x: unknown) => mockChoose(x) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const w = coachRules.wording;
const NAME = seasonContent('carnival-ready').name;
const MILESTONES = 'Milestones, reviews and this month’s challenge';
let clock = 0;
beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date('2027-01-20T15:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
  clock = 0;
  mockStore.clear();
  mockParams = {};
  mockSettings = { 'coach.enabled': true, 'premium.enabled': false, 'chat.enabled': true };
  await AsyncStorage.clear();
  jest.clearAllMocks();
  mockFrom.mockImplementation((t: string) => queryMock({ data: t === 'events' ? [race('a', 2, { name: 'Savannah 5K' })] : [], error: null }));
});
afterEach(() => { cleanup(); jest.useRealTimers(); });
/** A tap well after the last one: the menu's 0.3 s guard is tested on its own below. */
const later = (ms = 1000) => jest.setSystemTime(new Date('2027-01-20T15:00:00Z').getTime() + (clock += ms));

const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: w.caveatVersion, at: '2027-01-04T10:00:00Z' } });
const planned = (d = accepted()): CoachData => beginPlan(d, { goal: 'walk_more', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false }, todayTT());
const pain = async (d: CoachData) => { await saveCoach('alice', d, 'pain'); };
const joined = (d: CoachData) => joinSeason(d, { id: 'carnival-ready', year: 2027 });
const STATES: [string, () => Promise<unknown>][] = [
  ['before the safety notice, no plan', async () => undefined],
  ['before the safety notice, with a plan from an earlier notice', () => saveCoach('alice', { ...planned(), caveat: undefined })],
  ['after the safety notice, no plan', () => saveCoach('alice', accepted())],
  ['after the safety notice, with a plan', () => saveCoach('alice', planned())],
  ['paused for pain, no plan', () => pain(accepted())],
  ['paused for pain, with a plan', () => pain(planned())],
  ['season joined, no plan', () => saveCoach('alice', joined(accepted()))],
  ['season joined, paused for pain, with a plan', () => pain(joined(planned()))],
];
/** Leaves the screen once everything it was still doing is done; the next one starts in its own turn. */
const tick = () => new Promise((r) => setTimeout(r, 0));
const leave = async () => { await act(tick); cleanup(); await tick(); };
const button = (name: string | RegExp) => screen.getAllByRole('button', { name });
async function home() {
  later();
  render(<HomeScreen />);
  await screen.findByText('Savannah 5K');
  await act(async () => { await loadCoach('alice'); });
}
const shortcuts = () => {
  const row = screen.getByTestId('home-shortcuts');
  return button(/.+/).filter((b) => { for (let p = b.parent; p; p = p.parent) if (p === row) return true; return false; }).map((b) => String(b.props.accessibilityLabel));
};
/** Beside the menu; hidden from screen readers while the menu is open, so found by its label. */
const closeMenu = () => screen.getByLabelText('Close menu', { includeHiddenElements: true });
/** What a tap did: the screen it opened and what it saved on the phone. */
async function result() {
  const path = mockPush.mock.calls.map((c) => c[0]);
  const d = await loadCoach('alice');
  return { path, seasons: d.seasons, pain: d.pain.on, plan: !!d.setup };
}
/** The Home button, and the group and name of the same item in the menu. */
const PAIRS: [string, string, string][] = [
  ['Race photos', 'Social', 'Race photos'],
  ['New-race alerts', 'Races', 'New-race alerts'],
  ['Training', 'Run', 'Training and insights'],
  ['Shoes', 'Run', 'Shoes'],
  ['Leaderboards', 'Social', 'Leaderboards'],
  ['Profile', 'Me', 'Profile and badges'],
  ['Start run', 'Run', 'Start a run'],
];

describe.each(STATES)('Home and the side menu do the same: %s', (state, prepare) => {
  const isJoined = state.startsWith('season joined');
  const season = isJoined ? NAME : `Join ${NAME}`;
  it('every Home button', async () => {
    await prepare();
    await home();
    // A new Home button has to be added here with its menu item. "Share a race photo" stays as it is (owner).
    expect(shortcuts().filter((n) => n !== 'Share a race photo' && n !== 'Coach').sort())
      .toEqual([...PAIRS.map(([n]) => n).filter((n) => n !== 'Start run'), season].sort());
    await leave();
    for (const [name, group, item] of [...PAIRS, [season, 'Coach', season] as [string, string, string]]) {
      const run = async (how: () => void) => {
        mockStore.clear();
        mockPush.mockClear();
        await prepare();
        await home();
        how();
        const r = await result();
        await leave();
        return r;
      };
      const fromHome = await run(() => fireEvent.press(button(name)[0]!));
      const fromMenu = await run(() => {
        fireEvent.press(button('Open menu')[0]!);
        later();
        fireEvent.press(button(group).at(-1)!);
        fireEvent.press(button(item).at(-1)!);
      });
      expect(fromHome.path).toHaveLength(1);
      expect([name, fromMenu]).toEqual([name, fromHome]);
      if (name === season) {
        expect(fromHome.path).toEqual(['/season']);
        // Nothing is joined before the notice is accepted.
        expect(Object.keys(fromHome.seasons)).toEqual(state.startsWith('before') ? [] : ['carnival-ready:2027']);
      }
    }
  });
  it('Coach opens the menu with the same list as the Coach group, and nothing else', async () => {
    await prepare();
    await home();
    const names = () => button(/.+/).map((b) => String(b.props.accessibilityLabel));
    const list = () => names().slice(names().lastIndexOf('Coach') + 1, names().lastIndexOf('Social'));
    fireEvent.press(button('Coach')[0]!);
    expect(mockPush).not.toHaveBeenCalled();
    const fromHome = list();
    later();
    fireEvent.press(closeMenu());
    fireEvent.press(button('Open menu')[0]!);
    expect(list()).toEqual([]); // closed when the menu is opened normally
    later();
    fireEvent.press(button('Coach').at(-1)!);
    expect(list()).toEqual(fromHome);
    expect(fromHome).toEqual(['Build my exercise plan', 'Workout library', 'Plans', 'Train for an event', MILESTONES, season]);
    for (const [name, path] of [['Build my exercise plan', '/coach'], ['Workout library', '/library'], ['Plans', '/plans'], ['Train for an event', '/event-plan'], [MILESTONES, '/journey']] as const) {
      fireEvent.press(button(name)[0]!);
      expect(mockPush).toHaveBeenLastCalledWith(path);
      fireEvent.press(button('Coach')[0]!);
      later();
    }
  });
});

describe('the menu opened by the Coach button', () => {
  it('the second tap of a double tap does nothing; one group open at a time; reopened from Home it is open again', async () => {
    await home();
    fireEvent.press(button('Coach')[0]!);
    fireEvent.press(button('Build my exercise plan')[0]!);
    fireEvent.press(button('Coach').at(-1)!); // would fold the group
    expect(mockPush).not.toHaveBeenCalled();
    expect(button('Workout library')).toHaveLength(1);
    later();
    fireEvent.press(button('Races').at(-1)!);
    expect(screen.queryByRole('button', { name: 'Workout library' })).toBeNull();
    expect(button('Suggest a race')).toHaveLength(1);
    fireEvent.press(closeMenu());
    fireEvent.press(button('Coach')[0]!);
    expect(button('Workout library')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Suggest a race' })).toBeNull();
  });
  it('Coach switched off: no Coach button, no season, no group', async () => {
    mockSettings = { ...mockSettings, 'coach.enabled': false };
    await home();
    fireEvent.press(button('Open menu')[0]!);
    for (const name of ['Coach', NAME, `Join ${NAME}`, MILESTONES]) expect(screen.queryByRole('button', { name })).toBeNull();
    await leave();
    render(<SeasonScreen />);
    expect(await screen.findByText('Coach is switched off at the moment.')).toBeTruthy();
  });
  it('no season running: none on Home and none in the group', async () => {
    mockSettings = { ...mockSettings, 'coach.season_overrides': [{ season: 'carnival-ready', year: 2027, starts_on: '2027-01-02', ends_on: '2027-01-10' }] };
    await home();
    expect(shortcuts().some((n) => n.includes(NAME))).toBe(false);
    fireEvent.press(button('Coach')[0]!);
    expect(button(MILESTONES)).toHaveLength(1);
    expect(screen.queryByRole('button', { name: new RegExp(NAME) })).toBeNull();
    await leave();
    await saveCoach('alice', accepted());
    render(<SeasonScreen />);
    expect(await screen.findByText('No season is running at the moment.')).toBeTruthy();
  });
});

describe('the screens behind the Coach group, without a plan', () => {
  it.each<[string, ComponentType, string, string]>([
    ['Workout library', LibraryScreen, 'library-first', 'library'],
    ['Plans', PlansScreen, 'plans-first', 'plans'],
    ['Milestones', JourneyScreen, 'journey-first', 'journey'],
    ['the season', SeasonScreen, 'season-first', 'season'],
  ])('%s: the safety notice first, then the screen itself', async (_n, Page, first, then) => {
    render(<Page />);
    await screen.findByTestId(first);
    expect(screen.getByText(w.caveatTitle)).toBeTruthy();
    fireEvent.press(screen.getByTestId('coach-caveat-tick'));
    fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByTestId(then)).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
    await waitFor(async () => expect((await loadCoach('alice')).caveat?.version).toBe(w.caveatVersion));
    expect((await loadCoach('alice')).setup).toBeUndefined();
  });
  it('Train for an event shows the notice first too', async () => {
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('coach-caveat-tick')).toBeTruthy();
  });
  it('Milestones: challenge, milestones and every link work', async () => {
    jest.setSystemTime(new Date('2026-12-26T15:00:00Z')); // the year to look back on is offered in December
    await saveCoach('alice', accepted());
    render(<JourneyScreen />);
    fireEvent.press(await screen.findByTestId('challenge-join'));
    expect(await screen.findByTestId('challenge-progress')).toBeTruthy();
    fireEvent.press(screen.getByTestId('milestones-on'));
    expect(await screen.findByTestId('milestones-off')).toBeTruthy();
    await waitFor(async () => { const d = await loadCoach('alice'); expect([d.milestones.on, Object.keys(d.challenges)]).toEqual([true, ['2026-12']]); });
    fireEvent.press(screen.getByText('My time with Coach so far'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/coach-review', params: { kind: 'six-month' } });
    fireEvent.press(screen.getByText(`${w.yearTitle}: 2026`));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/coach-review', params: { kind: 'year-2026' } });
    fireEvent.press(screen.getByText(w.whatsNext));
    expect(mockPush).toHaveBeenLastCalledWith('/whats-next');
  });
  it('Milestones: the newest stays in view, the older ones fold, and the switch stays beside them', async () => {
    const d = accepted();
    const [a, b, c] = coachLibrary().milestones.map(({ id }) => ({ id })) as unknown as [{ id: string }, { id: string }, { id: string }];
    await saveCoach('alice', { ...d, milestones: { ...d.milestones, on: true, reached: { [a.id]: '2027-01-10', [b.id]: '', [c.id]: '2027-01-05' } } });
    render(<JourneyScreen />);
    expect(await screen.findByTestId(`milestone-${a.id}`)).toBeTruthy();
    expect(screen.getByTestId('challenge-join')).toBeTruthy();
    expect(screen.getByTestId('milestones-off')).toBeTruthy();
    for (const m of [b, c]) expect(screen.queryByTestId(`milestone-${m.id}`)).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Older milestones, 2 milestones' }));
    for (const m of [a, b, c]) expect(screen.getAllByTestId(`milestone-${m.id}`)).toHaveLength(1);
  });
  it.each([['six-month', 'review-six'], ['year-2026', 'review-year']])('look back %s opens', async (kind, id) => {
    await saveCoach('alice', accepted());
    mockParams = { kind };
    render(<ReviewScreen />);
    expect(await screen.findByTestId(id)).toBeTruthy();
  });
  it.each([['next-keep', '/coach'], ['next-event', '/event-plan'], ['next-new', '/coach']])('What’s next, %s: leads to the questions', async (id, path) => {
    await saveCoach('alice', accepted());
    render(<WhatsNextScreen />);
    fireEvent.press(await screen.findByTestId(id));
    expect(mockPush).toHaveBeenLastCalledWith(path);
    await leave();
    if (path === '/coach') {
      render(<CoachScreen />);
      expect(await screen.findByText('Make my plan')).toBeTruthy();
      expect(screen.queryByText(w.carryNote)).toBeNull(); // there is no level to start from
    } else {
      render(<EventPlanScreen />);
      expect(await screen.findByTestId('event-setup')).toBeTruthy();
    }
  });
});

describe('the season by itself', () => {
  it('no plan: join, start a guided session, leave', async () => {
    await saveCoach('alice', accepted());
    render(<SeasonScreen />);
    fireEvent.press(await screen.findByTestId('coach-season-join'));
    fireEvent.press(await screen.findByTestId('coach-season-start-0-0'));
    expect(mockPush).toHaveBeenLastCalledWith('/run');
    fireEvent.press(screen.getByTestId('coach-season-leave'));
    await waitFor(async () => expect((await loadCoach('alice')).seasons).toEqual({}));
  });
  it.each([['no plan', accepted], ['with a plan', planned]])('paused for pain, %s: the pause and Resume are there, no session starts until Resume', async (_n, make) => {
    await pain(joined(make()));
    render(<SeasonScreen />);
    expect(await screen.findByTestId('pain-pause')).toHaveTextContent(w.pain, { exact: false });
    const starts = screen.getAllByTestId(/^coach-season-start-/);
    starts.forEach((b) => { expect(b.props.accessibilityState).toMatchObject({ disabled: true }); fireEvent.press(b); });
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockChoose).not.toHaveBeenCalled();
    expect(screen.getAllByText(/press Resume Coach at the top of this screen/)).toHaveLength(starts.length);
    const alert = jest.spyOn(jest.requireActual('react-native').Alert, 'alert').mockImplementation(() => undefined);
    fireEvent.press(screen.getByRole('button', { name: 'Resume Coach' }));
    const choices = alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[];
    await act(async () => { choices.find((c) => c.text === 'Resume')!.onPress!(); });
    await waitFor(() => expect(screen.queryByTestId('pain-pause')).toBeNull());
    expect(painPaused(await loadCoach('alice'))).toBe(false);
    fireEvent.press(screen.getByTestId('coach-season-start-0-0'));
    expect(mockPush).toHaveBeenLastCalledWith('/run');
    alert.mockRestore();
  });
});
