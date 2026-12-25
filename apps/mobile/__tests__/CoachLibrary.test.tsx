import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { coachLibrary, coachRules, day, moduleWorkout, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import LibraryScreen from '../app/(app)/library';
import { advance, beginPlan, emptyCoach, recordTimerSession, saveCoach, thisWeek, type CoachData } from '@/lib/coachStore';
import { takeWorkout } from '@/lib/guided';

// Message 2026-12-21-11 §3 (map C-42): the workout library, strength days on the circuit timer, rain-day swaps.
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

const fakeNow = (iso: string) => jest.useFakeTimers({
  now: new Date(iso),
  doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
});
afterEach(() => jest.useRealTimers());
afterAll(() => expect(mockNetwork).not.toHaveBeenCalled());
beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  takeWorkout();
});
const setup = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'get_stronger', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false, ...over });
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-01-04T10:00:00Z' } });
async function openPlan(d: CoachData) {
  await saveCoach('alice', d);
  render(<CoachScreen />);
  expect(await screen.findByTestId('coach-plan')).toBeTruthy();
}

describe('Coach strength days open a library circuit on the timer (21-11 §2 + §3)', () => {
  it('"Start … circuit" opens the timer with this week\'s circuit, level 1 in block 1, linked to the day', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await openPlan(beginPlan(accepted(), setup(), day.parse('2027-01-04')));
    const button = (await screen.findAllByTestId(/^coach-circuit-/))[0]!;
    fireEvent.press(button);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/session-timer', params: expect.objectContaining({ module: 'whole-body', level: '1', coach: expect.stringMatching(/^2027-01-/) }) });
  });
  it('someone who cannot walk 30 minutes yet starts with the chair circuit', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await openPlan(beginPlan(accepted(), setup({ level: 'cant_walk_30' }), day.parse('2027-01-04')));
    fireEvent.press((await screen.findAllByTestId(/^coach-circuit-/))[0]!);
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ params: expect.objectContaining({ module: 'chair-circuit' }) }));
  });
});

describe('rain-day swaps, June to December (21-11 §3)', () => {
  const walker = () => beginPlan(accepted(), setup({ goal: 'walk_more', days: 4 }), day.parse('2027-07-05'));
  it('in July today\'s walk offers an indoor session on the timer, marked as an indoor swap', async () => {
    fakeNow('2027-07-05T15:00:00Z');
    await openPlan(walker());
    const swap = await screen.findByTestId('coach-rain-swap');
    expect(swap).toHaveTextContent(/^Raining\? Do this indoors: /);
    fireEvent.press(swap);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/session-timer', params: expect.objectContaining({ coach: '2027-07-05', indoor: '1', level: '1' }) });
    const id = (mockPush.mock.calls[0]![0] as { params: { module: string } }).params.module;
    expect(coachLibrary().moduleById.get(id)!.type).toBe('rain-day');
  });
  it('not in the dry season (February)', async () => {
    fakeNow('2027-02-08T15:00:00Z');
    await openPlan(beginPlan(accepted(), setup({ goal: 'walk_more', days: 4 }), day.parse('2027-02-08')));
    expect(screen.queryByTestId('coach-rain-swap')).toBeNull();
  });
  it('an indoor session counts as done (with its feel) but, like any easier swap, never as a qualifying week', () => {
    const days = thisWeek(walker(), day.parse('2027-07-05'))!.sessions.map((x) => new Date((day.parse('2027-07-05') + x.day) * 86400000).toISOString().slice(0, 10));
    let outdoors = walker();
    let indoors = walker();
    for (const d of days) {
      outdoors = recordTimerSession(outdoors, d, 'easy');
      indoors = recordTimerSession(indoors, d, 'easy', 'indoor-walk');
    }
    expect(Object.keys(indoors.indoor)).toHaveLength(days.length);
    outdoors = advance(outdoors, day.parse('2027-07-12'));
    indoors = advance(indoors, day.parse('2027-07-12'));
    expect(outdoors.state!.qualifying).toBe(1); // control: the same week done outdoors qualifies
    expect(indoors.state!.week).toBe(2);
    expect(indoors.state!.qualifying).toBe(0);
  });
  it('"Pain or unwell" after a timer session pauses Coach, as after any outing', () => {
    const d = recordTimerSession(walker(), '2027-07-05', 'pain');
    expect(d.state!.status).toBe('paused');
  });
});

const seeLibrary = async () => { await saveCoach('alice', accepted()); render(<LibraryScreen />); };
const openGroup = async (name: RegExp) => fireEvent.press(await screen.findByRole('button', { name }));

describe('workout library screen (21-11 §3)', () => {
  it('Q14: the groups fold like the menu: all closed at first, one open at a time, each with its number of workouts', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await seeLibrary();
    await screen.findByTestId('library-group-walk');
    const heads = screen.getAllByRole('button', { name: /, \d+ workouts?$/ });
    expect(heads.map((h) => String(h.props.accessibilityLabel).split(',')[0])).toEqual(['Walks', 'Runs', 'Strength circuits', 'Mobility', 'Recovery', 'Indoor', 'Cross-training'].filter((n) => heads.some((h) => String(h.props.accessibilityLabel).startsWith(n))));
    for (const h of heads) expect(h.props.accessibilityState).toMatchObject({ expanded: false });
    expect(screen.queryAllByText('Start guided session')).toHaveLength(0);
    for (const name of [/^Runs, /, /^Strength circuits, /]) {
      await openGroup(name);
      const said = Number(/(\d+) workout/.exec(String(screen.getByRole('button', { name }).props.accessibilityLabel))![1]);
      expect(screen.getAllByText('Level 2')).toHaveLength(said); // only this group is open, and it holds what it says
    }
    await openGroup(/^Strength circuits, /);
    expect(screen.queryAllByText('Level 2')).toHaveLength(0); // the same tap closes it
  });
  it('lists core sessions by type, hides long-term and event-only ones in the first 6 months, and says how many unlock later', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await seeLibrary();
    await openGroup(/^Runs, /);
    expect(await screen.findByTestId('library-hill-repeats')).toBeTruthy();
    expect(screen.getByText(/more sessions unlock after 6 months on Coach/)).toBeTruthy();
    expect(screen.queryByTestId('library-second-day')).toBeNull(); // event-only back-to-back (CX-33)
    expect(screen.queryByTestId('library-ladder')).toBeNull(); // long-term
  });
  it('a run module opens the run screen as a guided session with its own cues; a circuit opens the timer; pool has no audio', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await seeLibrary();
    await openGroup(/^Runs, /);
    fireEvent.press(await screen.findByTestId('library-start-hill-repeats'));
    expect(mockPush).toHaveBeenCalledWith('/run');
    const g = takeWorkout()!;
    expect(g.activity).toBe('run');
    expect(g.workout).toEqual(moduleWorkout(coachLibrary().moduleById.get('hill-repeats')!, 1, day.parse('2027-01-04')));
    await openGroup(/^Strength circuits, /);
    fireEvent.press(screen.getByTestId('library-start-whole-body'));
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/session-timer', params: expect.objectContaining({ module: 'whole-body', level: '1' }) });
  });
  it('BR-1: after "Pain or unwell" the same pause and Resume show here and nothing guided starts until Resume', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    const plan = beginPlan(accepted(), setup(), day.parse('2027-01-04'));
    await saveCoach('alice', recordTimerSession(plan, '2027-01-04', 'pain'), 'pain');
    render(<LibraryScreen />);
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    fireEvent.press(screen.getByTestId('library-open-strength'));
    fireEvent.press(screen.getByTestId('library-start-whole-body'));
    fireEvent.press(screen.getByTestId('library-open-run'));
    const held = screen.getAllByText('Start guided session');
    for (const b of held) fireEvent.press(b);
    // BR-4: the notice may be out of view, so each held button says why itself.
    expect(screen.getAllByText('Paused because you felt pain or unwell. To start again, press Resume Coach at the top of this screen.')).toHaveLength(held.length);
    expect(mockPush).not.toHaveBeenCalled();
    expect(takeWorkout()).toBeUndefined();
    const ask = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    fireEvent.press(screen.getByText('Resume Coach'));
    await act(async () => { ask.mock.calls[0]![2]!.find((b) => b.text === 'Resume')!.onPress!(); });
    await waitFor(() => expect(screen.queryByTestId('pain-pause')).toBeNull());
    expect(screen.queryByTestId('paused-here')).toBeNull();
    fireEvent.press(screen.getAllByText('Start guided session')[0]!);
    expect(mockPush).toHaveBeenCalledWith('/run');
  });
  it('after 6 months on Coach the long-term sessions appear; pool sessions say there is no spoken guidance', async () => {
    fakeNow('2027-07-05T15:00:00Z');
    await saveCoach('alice', beginPlan(accepted(), setup(), day.parse('2027-01-04')));
    render(<LibraryScreen />);
    await openGroup(/^Runs, /);
    expect(await screen.findByTestId('library-ladder')).toBeTruthy();
    expect(screen.queryByTestId('library-second-day')).toBeNull();
    await openGroup(/^Cross-training, /);
    expect(screen.getByTestId('library-pool-lengths')).toBeTruthy();
    expect(screen.queryByTestId('library-start-pool-lengths')).toBeNull();
    expect(screen.getAllByText(/No spoken guidance in the pool/).length).toBeGreaterThan(0);
  });
});

describe('build 12: the library from the menu, without a plan', () => {
  it('Q17: the Coach safety notice comes first; accepted once, it is kept and the list opens', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    render(<LibraryScreen />);
    expect(await screen.findByTestId('coach-first-open')).toHaveTextContent(coachRules.wording.caveat, { exact: false });
    expect(screen.queryByTestId('library-group-walk')).toBeNull();
    fireEvent.press(screen.getByText('Continue')); // not ticked yet
    expect(screen.queryByTestId('library-group-walk')).toBeNull();
    fireEvent.press(screen.getByTestId('coach-caveat-tick'));
    fireEvent.press(screen.getByText('Continue'));
    expect(await screen.findByTestId('library-group-walk')).toBeTruthy();
    screen.unmount();
    render(<LibraryScreen />);
    expect(await screen.findByTestId('library-group-walk')).toBeTruthy();
  });
  it('Q18: "Walk and short jog" is first under Runs and marked for beginners; continuous runs say so', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await seeLibrary();
    await openGroup(/^Runs, /);
    const ids = screen.getAllByTestId(/^library-start-/).map((x) => String(x.props.testID));
    expect(ids[0]).toBe('library-start-walk-run');
    expect(screen.getByTestId('library-beginners')).toHaveTextContent(/New to running\? Start here/);
    expect(screen.queryByTestId('library-continuous-walk-run')).toBeNull();
    expect(screen.queryByTestId('library-continuous-hill-repeats')).toBeNull();
    for (const id of ['easy-run', 'recovery-run', 'long-run', 'first-loop', 'progression']) {
      expect(screen.getByTestId(`library-continuous-${id}`)).toHaveTextContent(/^Continuous run: no timed walk breaks/);
    }
  });
});
