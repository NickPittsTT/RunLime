import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { coachLibrary, coachRules, day, eventPlan } from '@runlime/shared/training';
import EventPlanScreen from '../app/(app)/event-plan';
import CoachScreen from '../app/(app)/coach';
import Training from '../app/(app)/training';
import { loadForecast } from '@/lib/coachWeather';
import { applyRaceChange, beginEvent, beginPlan, emptyCoach, eventStage, finishTimerSession, linkCoachOuting, loadCoach, painPaused, recordFeel, recordOuting, reportPain, resumeCoach, saveCoach, type CoachData } from '@/lib/coachStore';
import { nudgeDate, startThemed } from '@/lib/coachJourney';
import { trainingDates } from '@/lib/coachRain';
import { FocusWeek } from '@/components/Journey';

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
jest.mock('@/lib/guided', () => ({ ...jest.requireActual('@/lib/guided'), chooseWorkout: (x: unknown) => mockChoose(x) }));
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
  it('a new date re-dates the plan; undated waits; back on goes on; cancelled ends it; each change gives a message once', () => {
    const d = withEvent();
    expect(applyRaceChange(d, { date: '2027-06-13', status: 'scheduled' }, TODAY)).toEqual({ data: d });
    const moved = applyRaceChange(d, { date: '2027-07-04', status: 'postponed' }, TODAY);
    expect(moved.message).toContain('4 July 2027');
    // B12-2: the postponed race still has its new date at the next check: nothing changes (it used to wait for a date here).
    expect(applyRaceChange(moved.data, { date: '2027-07-04', status: 'postponed' }, TODAY)).toEqual({ data: moved.data });
    expect(moved.data.event!.input.raceDate).toBe('2027-07-04');
    const off = applyRaceChange(moved.data, { date: '2027-07-04', status: 'cancelled' }, TODAY);
    expect(off.message).toBe(w.eventEnded);
    expect(eventStage(off.data, TODAY)).toBe('none');
    expect(applyRaceChange(off.data, { date: '2027-07-04', status: 'cancelled' }, TODAY).message).toBeUndefined();
    const undated = applyRaceChange(d, { date: null, status: 'postponed' }, TODAY);
    expect(undated.message).toBe(w.eventPostponed);
    expect(eventStage(undated.data, TODAY)).toBe('paused');
    expect(applyRaceChange(undated.data, { date: null, status: 'postponed' }, TODAY).message).toBeUndefined();
    const back = applyRaceChange(undated.data, { date: '2027-06-13', status: 'scheduled' }, TODAY);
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
    expect(await screen.findByText(w.eventRedated.replace('{date}', '4 July 2027'))).toBeTruthy();
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, w.eventRedated.replace('{date}', '4 July 2027'));
    await waitFor(async () => expect((await loadCoach('alice')).event?.input.raceDate).toBe('2027-07-04'));
  });
  it('a cancelled race ends the plan: no sessions to start, the message shown and notified', async () => {
    await saveCoach('alice', withEvent());
    mockRace = { starts_at: '2027-06-13T06:00:00-04:00', original_starts_at: null, status: 'cancelled' };
    render(<EventPlanScreen />);
    expect(await screen.findByText(w.eventEnded)).toBeTruthy();
    expect(screen.queryByTestId(/event-session-/)).toBeNull();
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, w.eventEnded);
  });
  it('Q17: shows the Coach safety notice here first, then the race questions', async () => {
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('coach-caveat-tick'));
    expect(screen.queryByTestId('event-setup')).toBeNull();
    fireEvent.press(screen.getByText('Continue'));
    expect(await screen.findByTestId('event-setup')).toBeTruthy();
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

describe('FA-01: "Pain or unwell" pauses every plan until Resume', () => {
  const START = '2027-03-03';
  it('race plan only: an outing or a timer answer pauses it, through a save, a new race date and another plan', async () => {
    const outing = recordOuting(withEvent(), START, 'run-1', 'pain');
    expect(eventStage(outing, TODAY)).toBe('pain');
    expect(trainingDates(outing, TODAY)).toEqual([]);
    await saveCoach('alice', withEvent());
    await finishTimerSession('alice', START, 'pain');
    const stored = await loadCoach('alice');
    expect(eventStage(stored, TODAY)).toBe('pain');
    // A different race date, the race cancelled and back on, or another plan on top never lifts the pause.
    const moved = applyRaceChange(stored, { date: '2027-07-04', status: 'scheduled' }, TODAY).data;
    expect(eventStage(moved, TODAY)).toBe('pain');
    const setup = { goal: 'maintenance', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false };
    const goal = beginPlan(moved, setup as never, TODAY);
    expect(painPaused(goal)).toBe(true);
    expect(nudgeDate(goal, [], TODAY)).toBeNull();
    expect(painPaused(beginEvent(goal, input))).toBe(true);
    expect(painPaused(startThemed({ ...goal, ability: 'expert' }, 'none', TODAY))).toBe(true);
    // Later good answers do not lift it either; Resume does.
    expect(painPaused(recordFeel(stored, '2027-03-05', 'easy'))).toBe(true);
    expect(eventStage(resumeCoach(moved, TODAY), TODAY)).toBe('active');
  });
  it('pain saved by build 10 on a race plan pauses it when the new version opens, unless it was resumed or followed by a good outing', async () => {
    const left = (d: Partial<CoachData>) => { // exactly what build 10 left on the phone
      const { pain: _, ...old } = { ...withEvent(), sessions: { [START]: 'pain' as const }, ...d };
      mockStore.set('coach.v1.alice.n', '1');
      mockStore.set('coach.v1.alice.0', JSON.stringify(old));
    };
    left({});
    expect(painPaused(await loadCoach('alice'))).toBe(true);
    left({ resumedAt: '2027-03-03T18:00:00Z' });
    expect(painPaused(await loadCoach('alice'))).toBe(false);
    left({ sessions: { [START]: 'pain', '2027-03-05': 'easy' } });
    expect(painPaused(await loadCoach('alice'))).toBe(false);
  });
  it('an outing outside any plan can report pain, even with no Coach data', async () => {
    await reportPain('alice');
    expect(painPaused(await loadCoach('alice'))).toBe(true);
  });
  it('the race plan screen offers no session while paused, only the warning and Resume', async () => {
    await saveCoach('alice', recordFeel(withEvent(), START, 'pain'), 'pain');
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    expect(screen.getByText(w.pain)).toBeTruthy();
    expect(screen.queryByTestId(/^event-(session|start|tick)-/)).toBeNull();
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, b) => b?.find((x) => x.text === 'Resume')?.onPress?.());
    fireEvent.press(screen.getByRole('button', { name: 'Resume Coach' }));
    alert.mockRestore();
    expect((await screen.findAllByTestId(/^event-session-/)).length).toBeGreaterThan(0);
    await waitFor(async () => expect(painPaused(await loadCoach('alice'))).toBe(false));
  });
  it('"Mark as done" asks how it felt; pain pauses the race plan', async () => {
    const first = eventPlan(input).weeks[0]!.sessions.find((x) => x.minutes > 0)!;
    jest.setSystemTime(new Date(`${first.date}T15:00:00Z`));
    await saveCoach('alice', withEvent());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId(`event-tick-${first.date}`));
    fireEvent.press(screen.getByTestId(`event-tick-${first.date}-pain`));
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    jest.setSystemTime(new Date(NOW));
  });
  it('First 5K and guided workouts ask how it felt, and offer no session while paused', async () => {
    await saveCoach('alice', accepted());
    const first = render(<Training />);
    fireEvent.press(await screen.findByTestId('training-open-first5k'));
    fireEvent.press(await screen.findByText('Choose outing 1'));
    expect(mockChoose).toHaveBeenCalledWith(expect.objectContaining({ askFeel: true }));
    first.unmount();
    await reportPain('alice');
    render(<Training />);
    expect(await screen.findByTestId('pain-pause')).toBeTruthy(); // never folded away
    fireEvent.press(screen.getByTestId('training-open-first5k'));
    expect(screen.getByText('Week 1 of 9')).toBeTruthy();
    expect(screen.queryByText('Choose outing 1')).toBeNull();
    fireEvent.press(screen.getByTestId('training-open-workouts'));
    expect(screen.getByText(/five-minute walk at each end/)).toBeTruthy();
    expect(screen.queryByText(/^Tempo/)).toBeNull();
  });
  it('a focus programme shows no Start, Next or Repeat while paused', () => {
    const id = coachLibrary().programmes[0]!.id;
    const d = { ...accepted(), ability: 'expert' as const, themed: { id, from: START, week: 1, done: [] } };
    const { rerender } = render(<FocusWeek data={d} update={jest.fn()} />);
    expect(screen.getByTestId('focus-next')).toBeTruthy();
    rerender(<FocusWeek data={recordFeel(d, START, 'pain')} update={jest.fn()} />);
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    for (const x of ['focus-next', 'focus-repeat', 'focus-open-0', 'focus-tick-0']) expect(screen.queryByTestId(x)).toBeNull();
  });
});
