import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { coachRules, day, eventPlan } from '@runlime/shared/training';
import EventPlanScreen from '../app/(app)/event-plan';
import CoachScreen from '../app/(app)/coach';
import { loadForecast } from '@/lib/coachWeather';
import { applyRaceChange, beginEvent, beginPlan, emptyCoach, eventStage, finishTimerSession, linkCoachOuting, loadCoach, saveCoach, type CoachData } from '@/lib/coachStore';

// Train for an event (message 2026-12-21-11 §5, map C-45): the plan on this phone, re-dated or paused when the race
// in the calendar moves, with a local notification; the race plan leads over the weight goal.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false }) }));
// The plan never touches the network; only the public race calendar and race page are read.
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
const RACE = '11111111-1111-4111-8111-111111111111';
let mockRace: { starts_at: string; original_starts_at: string | null; status: string } | null = null;
jest.mock('@/lib/raceDetail', () => ({ fetchRace: async () => mockRace ? { state: 'ready', race: mockRace } : { state: 'error', race: null } }));
jest.mock('@/lib/calendar', () => ({
  useCalendar: () => ({ events: [
    { id: RACE, name: 'Savannah 10K', starts_at: '2027-06-13T06:00:00-04:00', status: 'published', distances: [{ distance_km: 10, label: '10K' }, { distance_km: 3, label: 'Fun run' }] },
    { id: '22222222-2222-4222-8222-222222222222', name: 'Trail 7K', starts_at: '2027-05-02T06:00:00-04:00', status: 'published', distances: [{ distance_km: 7, label: '7K' }] },
  ] }),
}));
const mockAlert = jest.fn();
jest.mock('@/lib/coachAlerts', () => ({ coachAlert: (...a: unknown[]) => mockAlert(...a) }));
const mockChoose = jest.fn();
jest.mock('@/lib/guided', () => ({ chooseWorkout: (x: unknown) => mockChoose(x) }));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [] }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));

const NOW = '2027-03-03T15:00:00Z'; // Wednesday
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date(NOW),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); expect(mockNetwork).not.toHaveBeenCalled(); });
beforeEach(() => { mockStore.clear(); mockRace = null; jest.clearAllMocks(); });
const w = coachRules.wording;
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: w.caveatVersion, at: '2027-03-01T10:00:00Z' } });
const TODAY = day.parse('2027-03-03');
const input = { today: '2027-03-03', raceDate: '2027-06-13', distance: '10k' as const, ability: 'novice' as const, days: 4 };
const withEvent = () => beginEvent(accepted(), input, { id: RACE, name: 'Savannah 10K' });

describe('event plan store', () => {
  it('a new date re-dates the plan; cancelled or undated pauses; back on resumes; each change gives a message once', () => {
    const d = withEvent();
    expect(applyRaceChange(d, { date: '2027-06-13', status: 'scheduled' }, TODAY)).toEqual({ data: d });
    const moved = applyRaceChange(d, { date: '2027-07-04', status: 'postponed' }, TODAY);
    expect(moved.message).toContain('2027-07-04');
    expect(moved.data.event!.input.raceDate).toBe('2027-07-04');
    const off = applyRaceChange(moved.data, { date: '2027-07-04', status: 'cancelled' }, TODAY);
    expect(off.message).toBe(w.eventPaused);
    expect(eventStage(off.data, TODAY)).toBe('paused');
    expect(applyRaceChange(off.data, { date: '2027-07-04', status: 'cancelled' }, TODAY).message).toBeUndefined();
    const undated = applyRaceChange(d, { date: null, status: 'postponed' }, TODAY);
    expect(undated.message).toBe(w.eventPostponed);
    const back = applyRaceChange(off.data, { date: '2027-07-04', status: 'scheduled' }, TODAY);
    expect(back.message).toBe(w.eventResumed);
    expect(eventStage(back.data, TODAY)).toBe('active');
  });
  it('after the recovery week the plan asks "What\'s next?"', () => {
    const d = withEvent();
    const until = day.parse(eventPlan(input).recoveryUntil);
    expect(eventStage(d, until)).toBe('active');
    expect(eventStage(d, until + 1)).toBe('next');
  });
});

describe('event plan screen', () => {
  it('builds a plan from a calendar race: only races with a plan distance are offered, and only their distances', async () => {
    await saveCoach('alice', accepted());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId(`event-race-${RACE}`));
    expect(screen.queryByTestId('event-race-22222222-2222-4222-8222-222222222222')).toBeNull();
    expect(screen.queryByTestId('event-distance-half')).toBeNull();
    fireEvent.press(screen.getByTestId('event-distance-10k'));
    fireEvent.press(screen.getByTestId('event-ability-beginner'));
    fireEvent.press(screen.getByTestId('event-days-3'));
    fireEvent.changeText(screen.getByTestId('event-goal'), '1:10:00');
    fireEvent.press(screen.getByTestId('event-create'));
    expect(await screen.findByTestId('event-plan')).toBeTruthy();
    expect(screen.getByTestId('event-week')).toHaveTextContent(/Week 1 of \d+ · Base/);
    const stored = await loadCoach('alice');
    expect(stored.event).toMatchObject({ raceId: RACE, raceName: 'Savannah 10K', input: { raceDate: '2027-06-13', distance: '10k', ability: 'beginner', days: 3, goalTimeS: 4200 } });
  });
  it('a typed date works without a race; mistakes are explained and nothing is saved', async () => {
    await saveCoach('alice', accepted());
    render(<EventPlanScreen />);
    fireEvent.changeText(await screen.findByTestId('event-date'), '2027-02-01');
    fireEvent.press(screen.getByTestId('event-create'));
    expect(await screen.findByText('Choose a race date after today.')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('event-date'), '2027-03-06');
    fireEvent.press(screen.getByTestId('event-distance-half'));
    fireEvent.press(screen.getByTestId('event-ability-novice'));
    fireEvent.press(screen.getByTestId('event-days-4'));
    fireEvent.press(screen.getByTestId('event-create'));
    expect(await screen.findByText(w.eventShortBuild)).toBeTruthy();
    expect((await loadCoach('alice')).event?.raceId).toBeUndefined();
  });
  it('today\'s strength day opens the circuit timer; a running day opens the run screen with guided steps linked to the plan date', async () => {
    await saveCoach('alice', withEvent());
    const view = render(<EventPlanScreen />);
    expect(eventPlan(input).weeks[0]!.sessions.find((x) => x.date === '2027-03-03')!.kind).toBe('strength');
    fireEvent.press(await screen.findByTestId('event-start-2027-03-03'));
    expect(mockPush).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/session-timer', params: expect.objectContaining({ coach: '2027-03-03' }) }));
    view.unmount();
    const six = { ...input, days: 6 };
    const run = eventPlan(six).weeks[0]!.sessions.find((x) => x.date === '2027-03-03')!;
    expect(run.kind).not.toBe('strength');
    await saveCoach('alice', beginEvent(accepted(), six));
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('event-start-2027-03-03'));
    expect(mockChoose).toHaveBeenCalledWith(expect.objectContaining({ coach: { date: '2027-03-03' }, workout: expect.objectContaining({ steps: expect.any(Array) }) }));
    expect(mockPush).toHaveBeenCalledWith('/run');
  });
  it('a postponed race with a new date re-dates the plan on open and posts a local notification', async () => {
    await saveCoach('alice', withEvent());
    mockRace = { starts_at: '2027-07-04T06:00:00-04:00', original_starts_at: '2027-06-13T06:00:00-04:00', status: 'postponed' };
    render(<EventPlanScreen />);
    expect(await screen.findByText(w.eventRedated.replace('{date}', '2027-07-04'))).toBeTruthy();
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, w.eventRedated.replace('{date}', '2027-07-04'));
    await waitFor(async () => expect((await loadCoach('alice')).event?.input.raceDate).toBe('2027-07-04'));
  });
  it('a cancelled race pauses the plan: no sessions to start, the message shown and notified', async () => {
    await saveCoach('alice', withEvent());
    mockRace = { starts_at: '2027-06-13T06:00:00-04:00', original_starts_at: null, status: 'cancelled' };
    render(<EventPlanScreen />);
    expect(await screen.findByText(w.eventPaused)).toBeTruthy();
    expect(screen.queryByTestId(/event-session-/)).toBeNull();
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, w.eventPaused);
  });
  it('asks the person to read the Coach caveat first', async () => {
    render(<EventPlanScreen />);
    expect(await screen.findByText('Open Coach first and read how it works.')).toBeTruthy();
  });
});

describe('the race plan leads over weight (21-11 §5)', () => {
  it('Coach shows the race-plan note and hides the goal week while a race plan runs', async () => {
    const d = beginPlan(accepted(), { goal: 'lose_weight', days: 4, sessionMinutes: 45, level: 'walk_30', weightKg: 90, paceKg: 0.5, readiness: {}, acceptedRisk: false }, day.parse('2027-03-01'));
    await saveCoach('alice', { ...d, event: withEvent().event });
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-event-leads')).toHaveTextContent(w.eventLeads, { exact: false });
    expect(screen.queryByTestId('coach-day-0')).toBeNull();
    fireEvent.press(screen.getByTestId('coach-open-event'));
    expect(mockPush).toHaveBeenCalledWith('/event-plan');
  });
});

describe('W-2 (owner message 2026-12-21-18): rain and thunderstorm messages on race-plan days', () => {
  const plan = () => eventPlan(input).weeks.flatMap((x) => x.sessions);
  const forecastFor = (date: string, code: number, rain: number) => ({
    time: Array.from({ length: 24 }, (_, h) => `${date}T${String(h).padStart(2, '0')}:00`),
    precipitation_probability: Array.from({ length: 24 }, (_, h) => (h === 16 ? rain : 5)), weather_code: Array.from({ length: 24 }, (_, h) => (h === 16 ? code : 1)),
  });
  afterEach(() => { jest.setSystemTime(new Date(NOW)); jest.mocked(loadForecast).mockResolvedValue(null); });
  it('60 % rain today: the message and an indoor option for today’s run; it is recorded on the race plan', async () => {
    const x = plan().find((s) => s.kind === 'easy' && s.date >= '2027-03-03')!;
    jest.setSystemTime(new Date(`${x.date}T15:00:00Z`));
    jest.mocked(loadForecast).mockResolvedValue(forecastFor(x.date, 1, 60));
    await saveCoach('alice', withEvent());
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('coach-weather-banner')).toHaveTextContent("Rain expected around 4 pm: here's an indoor option.");
    fireEvent.press(screen.getByTestId('coach-weather-swap-0'));
    expect(mockPush.mock.calls[0]![0]).toMatchObject({ pathname: '/session-timer', params: { coach: x.date, indoor: '1' } });
    await finishTimerSession('alice', x.date, 'easy', 'indoor-walk'); // no goal set-up on this phone: still recorded
    expect((await loadCoach('alice')).sessions[x.date]).toBe('easy');
  });
  it('thunderstorm: the firmer message and the safety note; no treadmill', async () => {
    const x = plan().find((s) => s.kind === 'easy' && s.date >= '2027-03-03')!;
    jest.setSystemTime(new Date(`${x.date}T15:00:00Z`));
    jest.mocked(loadForecast).mockResolvedValue(forecastFor(x.date, 95, 10));
    await saveCoach('alice', { ...withEvent(), weather: { alerts: true, treadmill: true } });
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('coach-weather-thunder')).toBeTruthy();
    expect(screen.getByTestId('coach-weather-safety')).toBeTruthy();
    for (const b of screen.getAllByTestId(/^coach-weather-swap-/)) expect(b).not.toHaveTextContent(/treadmill/i);
  });
  it('a coached run saved without a feel answer also counts as done', async () => {
    const x = plan().find((s) => s.kind === 'easy' && s.date >= '2027-03-03')!;
    jest.setSystemTime(new Date(`${x.date}T15:00:00Z`));
    await saveCoach('alice', withEvent());
    await linkCoachOuting('alice', x.date, 'run-1');
    render(<EventPlanScreen />);
    expect(await screen.findByTestId(`event-session-${x.date}`)).toHaveTextContent(/done/);
  });
});
