import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { afterRace, coachRules, dateOf, day, eventPlan, trainingWeeks, typedDate } from '@runlime/shared/training';
import EventPlanScreen from '../app/(app)/event-plan';
import CoachScreen from '../app/(app)/coach';
import { advance, answerEventLevel, applyRaceChange, beginEvent, beginPlan, currentEvent, emptyCoach, eventStage, loadCoach, painPaused, raceDone, recordFeel, recordOuting, reportPain, saveCoach, ticks, type CoachData } from '@/lib/coachStore';
import { canPlan, chooseRace, planRace, takeRace } from '@/lib/planPreset';
import { oldPlans, savedPlan, writePlan } from '@/lib/planStore';
import { startState } from '@/lib/workoutStart';
import { StartGate } from '@/components/StartGate';
import { checkRaceDate, tellOldRacePlans } from '@/lib/raceCheck';

// B12-2 (owner, 26 Dec 2026): a race plan follows the date in the race calendar, and ends on race day or when the race is cancelled.
const mockStore = new Map<string, string>();
let mockWriteFails = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => { if (mockWriteFails) throw new Error('full'); mockStore.set(k, v); },
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false }) }));
type Load = { state: string; race: unknown; offline: boolean };
let mockLoad: () => Promise<Load>;
jest.mock('@/lib/raceDetail', () => ({ fetchRace: () => mockLoad() }));
jest.mock('@/lib/calendar', () => ({ useCalendar: () => ({ events: [] }) }));
const mockAlert = jest.fn();
jest.mock('@/lib/coachAlerts', () => ({ coachAlert: (...a: unknown[]) => mockAlert(...a) }));
let mockRuns: { started_at: string }[] = [];
jest.mock('@/lib/runDb', () => ({ localRuns: () => mockRuns }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));

const setNow = (date: string) => jest.setSystemTime(new Date(`${date}T15:00:00Z`));
beforeAll(() => {
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'] });
});
afterAll(() => { jest.useRealTimers(); });
const w = coachRules.wording;
const RACE = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const START = '2027-03-03'; // Wednesday
const input = { today: START, raceDate: '2027-06-13', distance: '10k' as const, ability: 'novice' as const, days: 4 };
const row = (x: object = {}) => ({ id: RACE, name: 'Savannah 10K', starts_at: '2027-06-13T06:00:00-04:00', original_starts_at: null, status: 'published', distances: [{ distance_km: 10 }], ...x });
const postponedTo = (date: string) => row({ starts_at: `${date}T06:00:00-04:00`, original_starts_at: '2027-06-13T06:00:00-04:00', status: 'postponed' });
const online = (race: unknown) => { mockLoad = async () => ({ state: 'ready', race, offline: false }); };
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: w.caveatVersion, at: '2027-03-01T10:00:00Z' } });
const withEvent = (d = accepted()) => beginEvent(d, input, { id: RACE, name: 'Savannah 10K' });
const goal = () => beginPlan(accepted(), { goal: 'maintenance', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false } as never, day.parse('2027-03-01'));
const at = (iso: string) => day.parse(iso);
/** Sessions done on these days. */
const did = (d: CoachData, ...on: string[]) => on.reduce((x, iso) => recordFeel(x, iso, 'manageable'), d);
const dates = (d: CoachData) => currentEvent(d)!.weeks.flatMap((x) => x.sessions).map((x) => x.date);
beforeEach(() => { mockStore.clear(); mockWriteFails = false; mockRuns = []; takeRace(); jest.clearAllMocks(); setNow(START); online(row()); });

// Drawing a screen for the first time loads all its code: several seconds on a machine with an empty cache. These two have the time
// for it, so the ones after them keep the ordinary limit.
it.each([['Coach', CoachScreen, 'coach-event-leads'], ['Train for an event', EventPlanScreen, 'event-week']])('%s shows a race plan', async (_, Page, id) => {
  await saveCoach('alice', withEvent(goal()));
  render(<Page />);
  expect(await screen.findByTestId(id, {}, { timeout: 30_000 })).toBeTruthy();
}, 60_000);

describe('2. the race moves', () => {
  // Five weeks in: every session up to 9 April was done.
  const TODAY = '2027-04-09';
  const five = () => dates(withEvent()).filter((x) => x < TODAY).reduce((d, x) => recordFeel(d, x, 'manageable'), withEvent());
  it.each([['later', '2027-07-04'], ['earlier', '2027-05-23']])('%s: rebuilt around the new date, the weeks done are kept, told once', (_, date) => {
    const old = five();
    const { data, message } = applyRaceChange(old, { date, status: 'postponed' }, at(TODAY));
    expect(message).toBe(data.raceNote);
    expect(message).toMatch(date === '2027-07-04' ? /4 July 2027/ : /23 May 2027/);
    const plan = currentEvent(data)!;
    // Every session before today stands as it was; from today on it is the plan for the new date, week numbers go on.
    expect(dates(data).filter((x) => x < TODAY)).toEqual(dates(old).filter((x) => x < TODAY));
    expect(plan.weeks.map((x) => x.index)).toEqual(plan.weeks.map((_x, i) => i + 1));
    expect(plan.weeks.find((x) => x.from <= TODAY && TODAY < '2027-04-12' && x.from === '2027-04-05')!.index).toBe(6);
    expect(plan.input.weeksDone).toBe(5);
    expect(new Set(dates(data)).size).toBe(dates(data).length);
    expect(trainingWeeks(plan).at(-1)!.sessions.at(-1)).toMatchObject({ kind: 'race', date });
    // Nothing done is lost from the history, now or when the plan is replaced later.
    expect(ticks(data, at(TODAY)).map((x) => x.date)).toEqual(ticks(old, at(TODAY)).map((x) => x.date));
    expect(beginEvent(data, { ...input, today: TODAY }).extras.length).toBe(Object.keys(old.sessions).length);
    // The next check has nothing to tell.
    expect(applyRaceChange(data, { date, status: 'postponed' }, at(TODAY)).data).toBe(data);
  });
  it('it goes on from the minutes of this week, not from the start again', () => {
    const { data } = applyRaceChange(five(), { date: '2027-07-04', status: 'scheduled' }, at(TODAY));
    const before = eventPlan(input).weeks.find((x) => x.from === '2027-04-05')!;
    const fresh = eventPlan({ ...input, today: TODAY, raceDate: '2027-07-04', weeksDone: 5, recentWeeklyMinutes: before.reached });
    expect(before.reached).toBeGreaterThan(eventPlan(input).weeks[0]!.reached);
    expect(currentEvent(data)!.weeks.find((x) => x.from === '2027-04-05')!.reached).toBe(before.reached);
    expect(currentEvent(data)!.weeks.flatMap((x) => x.sessions).filter((x) => x.date >= TODAY)).toEqual(fresh.weeks.flatMap((x) => x.sessions));
  });
  it('today’s session is done already: it stays done, and today gets no second one', () => {
    const first = dates(withEvent())[0]!;
    const old = recordFeel(withEvent(), first, 'manageable');
    const { data } = applyRaceChange(old, { date: '2027-07-04', status: 'scheduled' }, at(first));
    expect(dates(data).filter((x) => x === first)).toHaveLength(1);
    expect(ticks(data, at(first))).toEqual(ticks(old, at(first)));
  });
  it('moved twice: all weeks are kept, once each', () => {
    const a = applyRaceChange(five(), { date: '2027-07-04', status: 'postponed' }, at(TODAY)).data;
    const b = applyRaceChange(did(a, '2027-04-13', '2027-04-19'), { date: '2027-08-01', status: 'postponed' }, at('2027-04-23')).data;
    const plan = currentEvent(b)!;
    expect(plan.weeks.map((x) => x.index)).toEqual(plan.weeks.map((_x, i) => i + 1));
    expect(new Set(dates(b)).size).toBe(dates(b).length);
    expect(plan.weeks.flatMap((x) => x.sessions).filter((x) => x.kind === 'race').map((x) => x.date)).toEqual(['2027-08-01']);
    expect(plan.weeks[7]!.from).toBe('2027-04-19');
    expect(plan.input.weeksDone).toBe(7);
  });
  it('moved to less than three weeks away: a short plan up to the race, at the minutes reached', () => {
    const { data } = applyRaceChange(five(), { date: '2027-04-25', status: 'scheduled' }, at(TODAY));
    const plan = currentEvent(data)!;
    expect(eventStage(data, at(TODAY))).toBe('active');
    expect(plan.short).toBe(true);
    expect(trainingWeeks(plan).at(-1)!.sessions.at(-1)).toMatchObject({ kind: 'race', date: '2027-04-25' });
    const before = eventPlan(input).weeks.find((x) => x.from === '2027-04-05')!;
    for (const x of plan.weeks.filter((k) => k.from >= '2027-04-05' && k.phase !== 'recovery')) expect(x.budget).toBeLessThanOrEqual(before.reached);
  });
  it('moved to a day that has passed while the phone was off: the training plan ended on that day', () => {
    const { data, message } = applyRaceChange(five(), { date: '2027-04-04', status: 'scheduled' }, at(TODAY));
    expect(message).toBe(w.eventMovedPast.replace('{date}', '4 April 2027'));
    expect(raceDone(data, at(TODAY))).toBe(true);
    expect(eventStage(data, at(TODAY))).toBe('active'); // the easy days
    expect(eventStage(data, at('2027-04-10'))).toBe('next');
  });
});

describe('3. postponed with no new date', () => {
  it('waits, and goes on when there is a date; the waiting weeks do not count as weeks done', () => {
    const waiting = applyRaceChange(did(withEvent(), '2027-03-15'), { date: null, status: 'postponed' }, at('2027-03-24'));
    expect(waiting.message).toBe(w.eventPostponed);
    expect(eventStage(waiting.data, at('2027-08-01'))).toBe('paused'); // also long after the old date
    const kept = did(waiting.data, ...Array.from({ length: 13 }, (_, i) => dateOf(at('2027-03-29') + i * 7)));
    const on = applyRaceChange(kept, { date: '2027-10-10', status: 'postponed' }, at('2027-06-23')).data;
    expect(eventStage(on, at('2027-06-23'))).toBe('active');
    expect(on.event!.input.weeksDone).toBe(4); // three full weeks and the one it stopped in
    expect(dates(on).filter((x) => x > '2027-03-24' && x < '2027-06-23')).toEqual([]);
    expect(currentEvent(on)!.weeks.find((x) => x.from === '2027-06-21')!.index).toBe(5);
  });
  const off = (d: CoachData, iso: string) => applyRaceChange(d, { date: null, status: 'postponed' }, at(iso));
  it('the ordinary Coach plan goes on meanwhile', async () => {
    const waiting = off(withEvent(goal()), START);
    expect(waiting.message).toBe(`${w.eventPostponed} ${w.eventPostponedCoach}`);
    await saveCoach('alice', waiting.data);
    online(row({ status: 'postponed' }));
    render(<CoachScreen />);
    expect(await screen.findByText(waiting.message!)).toBeTruthy();
    expect(screen.queryByTestId('coach-event-leads')).toBeNull();
    expect(screen.getByTestId('coach-day-0')).toBeTruthy();
    expect(screen.getAllByText(w.startSession).length).toBeGreaterThan(0);
  });
  it('the race plan leads again when there is a date', async () => {
    await saveCoach('alice', off(withEvent(goal()), START).data);
    online(postponedTo('2027-10-10'));
    expect(await checkRaceDate('alice')).toBe(true);
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-event-leads')).toBeTruthy();
    expect(screen.queryByTestId('coach-day-0')).toBeNull();
  });
  it('without an ordinary Coach plan the message does not speak of one', () => {
    expect(off(withEvent(), START).message).toBe(w.eventPostponed);
  });
  it('a pain pause still holds everything while the race plan waits', async () => {
    await saveCoach('alice', off(withEvent(goal()), START).data);
    await reportPain('alice');
    expect(eventStage(await loadCoach('alice'), at(START))).toBe('pain');
    online(row({ status: 'postponed' }));
    render(<CoachScreen />);
    await screen.findByTestId('coach-plan');
    expect(painPaused(await loadCoach('alice'))).toBe(true);
    expect(screen.queryByText(w.startSession)).toBeNull();
    expect(screen.queryByTestId('coach-day-0')).toBeNull();
  });
  it('sessions done while waiting are Coach sessions: never race sessions, now or later', () => {
    const plan = goal();
    const coachDay = '2027-03-08'; // Monday: a session in both plans
    expect(dates(withEvent())).toContain(coachDay);
    const waiting = recordFeel(off(withEvent(plan), '2027-03-05').data, coachDay, 'manageable');
    const own = ticks(recordFeel(plan, coachDay, 'manageable'), at(coachDay));
    expect(own).toHaveLength(1);
    expect(ticks(waiting, at(coachDay))).toEqual(own);
    // The date comes on that same day: today's session is done, and the race plan starts tomorrow.
    for (const date of ['2027-10-10', '2027-06-13']) {
      const on = applyRaceChange(waiting, { date, status: 'postponed' }, at(coachDay)).data;
      expect(eventStage(on, at(coachDay))).toBe('active');
      expect(dates(on)).not.toContain(coachDay);
      expect(ticks(on, at(coachDay))).toEqual(own);
    }
    // Cancelled instead: it is not put in the history as a race session.
    expect(applyRaceChange(waiting, { date: '2027-06-13', status: 'cancelled' }, at(coachDay)).data.extras).toEqual([]);
  });
  it('stopped on its first day, with that day’s Coach session done before the date came', () => {
    const day1 = dates(withEvent())[0]!;
    const start = beginEvent(accepted(), { ...input, today: day1 }, { id: RACE, name: 'Savannah 10K' });
    const on = applyRaceChange(recordFeel(off(start, day1).data, day1, 'manageable'), { date: '2027-10-10', status: 'postponed' }, at(day1)).data;
    expect(dates(on)).not.toContain(day1);
    expect(dates(on)[0]! > day1).toBe(true);
  });
  it('the same date again after three weeks: it goes on from the week it stopped in', () => {
    const waiting = did(off(did(withEvent(), '2027-03-22'), '2027-03-24').data, '2027-03-31', '2027-04-07');
    const back = applyRaceChange(waiting, { date: '2027-06-13', status: 'scheduled' }, at('2027-04-14'));
    expect(back.message).toBe(w.eventResumed);
    const plan = currentEvent(back.data)!;
    const week = (iso: string) => plan.weeks.find((x) => x.from === iso)!;
    expect(week('2027-04-12').reached).toBe(eventPlan(input).weeks.find((x) => x.from === '2027-03-22')!.reached);
    expect(week('2027-04-12').index).toBe(5);
    expect(dates(back.data).filter((x) => x >= '2027-03-24' && x < '2027-04-14')).toEqual([]);
    expect(applyRaceChange(back.data, { date: '2027-06-13', status: 'scheduled' }, at('2027-04-14')).data).toBe(back.data);
  });
  it('a plan that build 12 paused by mistake, after a postponed race got its date, goes on again', () => {
    const d = { ...withEvent(), event: { ...withEvent().event!, paused: w.eventPostponed } };
    const next = applyRaceChange(d, { date: '2027-06-13', status: 'postponed' }, at(START));
    expect(eventStage(next.data, at(START))).toBe('active');
  });
});

describe('14 days or more without training: the level question first (owner, 26 Dec 2026, choice A)', () => {
  const STOP = '2027-03-24'; // the race loses its date; the last session was on 23 March
  const waiting = (plan = accepted()) => applyRaceChange(did(withEvent(plan), '2027-03-08', '2027-03-15', '2027-03-23'), { date: null, status: 'postponed' }, at(STOP)).data;
  const dated = { date: '2027-10-10', status: 'postponed' as const };
  const reached = eventPlan(input).weeks.find((x) => x.from === '2027-03-22')!.reached;
  const next = (d: CoachData, iso: string, runs?: string[]) => applyRaceChange(d, dated, at(iso), runs);
  it.each([['13 days', '2027-04-06', false], ['14 days', '2027-04-07', true]])('%s off', (_, today, asked) => {
    const on = next(waiting(), today);
    expect(eventStage(on.data, at(today))).toBe(asked ? 'restart' : 'active');
    expect(on.message).toContain('10 October 2027');
    expect(on.message === (asked ? w.eventRedatedAsk : w.eventRedated).replace('{date}', '10 October 2027')).toBe(true);
    if (!asked) expect(currentEvent(on.data)!.weeks.find((x) => x.from === '2027-04-05')!.reached).toBe(reached);
  });
  it.each([
    ['Coach sessions', (d: CoachData, iso: string) => did(d, iso), []],
    ['a coached outing', (d: CoachData, iso: string) => recordOuting(d, iso, `run-${iso}`), []],
    ['outings saved on this phone', (d: CoachData) => d, ['2027-04-02T09:00:00Z', '2027-04-14T09:00:00Z', '2027-04-27T09:00:00Z']],
  ] as [string, (d: CoachData, iso: string) => CoachData, string[]][])('kept training (%s): not asked, and goes on from where they are', (_, train, runs) => {
    const d = ['2027-04-02', '2027-04-14', '2027-04-27'].reduce((x, iso) => train(x, iso), waiting());
    const on = next(d, '2027-05-05', runs).data;
    expect(eventStage(on, at('2027-05-05'))).toBe('active');
    expect(currentEvent(on)!.weeks.find((x) => x.from === '2027-05-03')!.reached).toBe(reached);
  });
  it('a new Coach plan made while waiting does not lose the training before it', () => {
    const d = beginPlan(advance(did(waiting(goal()), '2027-04-05'), at('2027-04-12')), goal().setup!, at('2027-04-12'));
    expect(eventStage(next(d, '2027-04-14').data, at('2027-04-14'))).toBe('active');
  });
  it('one short session after a long break does not take the question away', () => {
    expect(eventStage(next(did(waiting(), '2027-05-04'), '2027-05-05').data, at('2027-05-05'))).toBe('restart');
  });
  it('the days count in Trinidad and Tobago time', async () => {
    await saveCoach('alice', waiting());
    online(row({ starts_at: '2027-10-10T06:00:00-04:00', original_starts_at: '2027-06-13T06:00:00-04:00', status: 'postponed' }));
    jest.setSystemTime(new Date('2027-04-07T03:59:00Z')); // 6 April, 11:59 pm
    await checkRaceDate('alice');
    expect((await loadCoach('alice')).event!.ask).toBeUndefined();
    await saveCoach('alice', { ...waiting(), raceRev: 9 });
    jest.setSystemTime(new Date('2027-04-07T04:01:00Z')); // 7 April, 12:01 am
    await checkRaceDate('alice');
    expect((await loadCoach('alice')).event!.ask).toBe(true);
  });
  it('an outing saved on this phone counts in the check itself', async () => {
    mockRuns = [{ started_at: '2027-03-31T10:00:00Z' }];
    await saveCoach('alice', waiting());
    online(postponedTo('2027-10-10'));
    setNow('2027-04-08');
    await checkRaceDate('alice');
    expect((await loadCoach('alice')).event!.ask).toBeUndefined();
  });
  it('the same date again, and a race that moved while RunLime was closed the whole time, ask too', () => {
    const back = applyRaceChange(waiting(), { date: '2027-06-13', status: 'scheduled' }, at('2027-05-05'));
    expect(back.message).toBe(w.eventResumedAsk);
    expect(eventStage(back.data, at('2027-05-05'))).toBe('restart');
    const closed = applyRaceChange(did(withEvent(), '2027-03-23'), dated, at('2027-05-05')).data;
    expect(eventStage(closed, at('2027-05-05'))).toBe('restart');
  });
  it('the answer: from its own start up to the race date, with the weeks done before kept', () => {
    const asked = next(waiting(), '2027-05-05').data;
    const d = answerEventLevel(asked, 'beginner', at('2027-05-06'));
    expect(eventStage(d, at('2027-05-06'))).toBe('active');
    const fresh = eventPlan({ ...input, today: '2027-05-06', raceDate: '2027-10-10', ability: 'beginner' });
    expect(currentEvent(d)!.weeks.flatMap((x) => x.sessions).filter((x) => x.date >= '2027-05-06')).toEqual(fresh.weeks.flatMap((x) => x.sessions));
    expect(dates(d).filter((x) => x < STOP)).toEqual(dates(withEvent()).filter((x) => x < STOP));
    expect(dates(d).filter((x) => x >= STOP && x < '2027-05-06')).toEqual([]);
    expect(ticks(d, at('2027-05-06')).map((x) => x.date)).toEqual(ticks(waiting(), at('2027-05-06')).map((x) => x.date));
    expect(applyRaceChange(d, dated, at('2027-05-06')).data).toBe(d);
  });
  it('moved again, or without a date again, before the answer: still asked, and nothing counts as done', () => {
    const asked = next(waiting(), '2027-05-05').data;
    const again = applyRaceChange(asked, { date: '2027-11-07', status: 'postponed' }, at('2027-05-12')).data;
    expect(eventStage(again, at('2027-05-12'))).toBe('restart');
    expect(again.event!.earlier).toEqual(asked.event!.earlier);
    const off = applyRaceChange(asked, { date: null, status: 'postponed' }, at('2027-05-12')).data;
    expect(eventStage(off, at('2027-05-12'))).toBe('paused');
    expect(eventStage(applyRaceChange(off, dated, at('2027-05-13')).data, at('2027-05-13'))).toBe('restart');
  });
  it('on the screen: nothing to start until it is answered, then the plan', async () => {
    setNow('2027-05-05');
    await saveCoach('alice', next(waiting(), '2027-05-05').data);
    online(postponedTo('2027-10-10'));
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-ask-level')).toBeTruthy();
    expect(screen.getByText(w.restart)).toBeTruthy();
    expect(screen.queryByTestId('event-week')).toBeNull();
    expect(screen.queryByTestId(/event-start-/)).toBeNull();
    fireEvent.press(screen.getByTestId('event-level-done')); // nothing is chosen for the person
    expect(screen.getByText('Choose the sentence that fits you best.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('event-ability-beginner'));
    fireEvent.press(screen.getByTestId('event-level-done'));
    expect(await screen.findByTestId('event-week')).toBeTruthy();
    expect(screen.queryByTestId('event-ask-level')).toBeNull();
    await waitFor(async () => expect((await loadCoach('alice')).event).toMatchObject({ input: { ability: 'beginner' } }));
    expect((await loadCoach('alice')).event!.ask).toBeUndefined();
  });
  it('Coach starts nothing guided until it is answered', async () => {
    const d = waiting(beginPlan(accepted(), goal().setup!, at('2027-03-01')));
    await saveCoach('alice', { ...next(d, '2027-04-07').data, start: '2027-04-05', state: { ...goal().state! } });
    setNow('2027-04-07');
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-event-leads')).toHaveTextContent(w.restart, { exact: false });
    expect(screen.queryByText(w.startSession)).toBeNull();
    expect(screen.queryByTestId('coach-day-0')).toBeNull();
  });
  it('no guided workout of any kind starts until it is answered; a pain pause comes first', async () => {
    const asked = next(waiting(), '2027-05-05').data;
    setNow('2027-05-05');
    expect(startState({ data: asked })).toBe('level');
    expect(startState({ data: answerEventLevel(asked, 'novice', at('2027-05-05')) })).toBe('ready');
    expect(startState({ data: { ...asked, pain: { n: 1, on: true } } })).toBe('paused');
    render(<StartGate coach={{ data: asked, update: jest.fn(), check: jest.fn() }} />);
    fireEvent.press(screen.getByText('Open my race plan'));
    expect(mockPush).toHaveBeenCalledWith('/event-plan');
    setNow('2027-10-11'); // the race is over: there is nothing left to ask for
    expect(startState({ data: asked })).toBe('ready');
  });
  it('paused for pain: the pause first and until Resume, then the question', async () => {
    setNow('2027-05-05');
    await saveCoach('alice', waiting());
    await reportPain('alice');
    online(postponedTo('2027-10-10'));
    await checkRaceDate('alice');
    expect(eventStage(await loadCoach('alice'))).toBe('pain');
    render(<EventPlanScreen />);
    expect(await screen.findByText(w.pain)).toBeTruthy();
    expect(screen.queryByTestId('event-ask-level')).toBeNull();
    expect(screen.queryByTestId(/event-start-/)).toBeNull();
    const alert = jest.spyOn(Alert, 'alert');
    fireEvent.press(screen.getByText('Resume Coach'));
    act(() => { (alert.mock.calls[0]![2] as { text: string; onPress?: () => void }[]).find((x) => x.text === 'Resume')!.onPress!(); });
    expect(await screen.findByTestId('event-ask-level')).toBeTruthy();
    expect(screen.queryByTestId(/event-start-/)).toBeNull();
  });
});

describe('4. cancelled', () => {
  it('the plan ends, the sessions done stay in the history, and the ordinary Coach plan goes on', async () => {
    const first = dates(withEvent())[0]!;
    const d = recordFeel(withEvent(goal()), first, 'manageable');
    await saveCoach('alice', recordOuting(d, dates(d)[1]!, 'run-1'));
    online(row({ status: 'cancelled' }));
    expect(await checkRaceDate('alice')).toBe(true);
    const after = await loadCoach('alice');
    expect(after.event).toBeUndefined();
    expect(after.extras).toContainEqual(expect.objectContaining({ date: first, plan: true }));
    expect(after.linked).toEqual({ [dates(d)[1]!]: 'run-1' });
    expect(after.state).toMatchObject({ status: 'active' });
    expect(await checkRaceDate('alice')).toBe(false);
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, `${w.eventEnded} ${w.eventEndedCoach}`);
    render(<CoachScreen />);
    expect(await screen.findByText(`${w.eventEnded} ${w.eventEndedCoach}`)).toBeTruthy();
    expect(screen.getByTestId('coach-plan')).toBeTruthy();
    expect(screen.queryByTestId('coach-event-leads')).toBeNull();
    fireEvent.press(screen.getByTestId('race-note-ok'));
    expect(screen.queryByTestId('race-note')).toBeNull();
    await waitFor(async () => expect((await loadCoach('alice')).raceNote).toBeUndefined());
  });
  it('a plan that build 12 had paused for a cancelled race ends too', () => {
    const d = { ...withEvent(), event: { ...withEvent().event!, paused: 'Your race was cancelled, so your plan is paused. You can choose another race or keep training with Coach.' } };
    expect(applyRaceChange(d, { date: '2027-06-13', status: 'cancelled' }, at(START)).data.event).toBeUndefined();
  });
  it('without an ordinary Coach plan the message does not speak of one', () => {
    expect(applyRaceChange(withEvent(), { date: '2027-06-13', status: 'cancelled' }, at(START)).message).toBe(w.eventEnded);
  });
});

describe('5. race day', () => {
  it('the training plan has no days after the race; they are under “After your race”', () => {
    const plan = currentEvent(withEvent())!;
    expect(trainingWeeks(plan).flatMap((x) => x.sessions).at(-1)).toMatchObject({ kind: 'race', date: '2027-06-13' });
    expect(afterRace(plan).length).toBeGreaterThan(0);
    expect([...trainingWeeks(plan).flatMap((x) => x.sessions), ...afterRace(plan)].length).toBe(plan.weeks.flatMap((x) => x.sessions).length);
  });
  it('before, on and after race day on the screen', async () => {
    await saveCoach('alice', withEvent());
    const n = trainingWeeks(eventPlan(input)).length;
    const first = render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-week')).toHaveTextContent(new RegExp(`^Week 1 of ${n} `));
    expect(screen.queryByTestId('event-after')).toBeNull();
    expect(screen.getByText('Savannah 10K · 10 km · 13 June 2027')).toBeTruthy();
    first.unmount();
    setNow('2027-06-13');
    const raceDay = render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-week')).toHaveTextContent(/Race week/);
    expect(within(screen.getByTestId('event-after')).getByText(w.eventAfterRace)).toBeTruthy();
    raceDay.unmount();
    setNow('2027-06-15');
    const easy = render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-over')).toHaveTextContent('Your training plan ended on race day, 13 June 2027.');
    expect(screen.queryByTestId('event-week')).toBeNull();
    fireEvent.press(within(screen.getByTestId('event-after')).getByTestId('event-start-2027-06-15'));
    expect(mockPush).toHaveBeenCalledWith('/run');
    easy.unmount();
    setNow('2027-06-19');
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-whats-next')).toBeTruthy();
  });
});

describe('6. the check when RunLime opens or comes back', () => {
  beforeEach(async () => { await saveCoach('alice', withEvent()); });
  it.each([
    ['no connection, nothing saved', async () => ({ state: 'error', race: null, offline: true })],
    ['no connection, an older copy on this phone says cancelled', async () => ({ state: 'ready', race: row({ status: 'cancelled' }), offline: true })],
    ['no connection, an older copy has another date', async () => ({ state: 'ready', race: postponedTo('2027-07-04'), offline: true })],
    ['the race can’t be read or is not listed', async () => ({ state: 'notFound', race: null, offline: false })],
    ['the request fails', async () => { throw new Error('network'); }],
  ])('%s: nothing changes and nobody is told; the next check works', async (_, load) => {
    const before = new Map(mockStore);
    mockLoad = load;
    expect(await checkRaceDate('alice')).toBe(false);
    expect(mockStore).toEqual(before);
    expect(mockAlert).not.toHaveBeenCalled();
    online(postponedTo('2027-07-04'));
    expect(await checkRaceDate('alice')).toBe(true);
    expect((await loadCoach('alice')).event!.input.raceDate).toBe('2027-07-04');
  });
  it('the change could not be saved: nobody is told, and the next check does it', async () => {
    online(postponedTo('2027-07-04'));
    mockWriteFails = true;
    expect(await checkRaceDate('alice')).toBe(false);
    mockWriteFails = false;
    expect(mockAlert).not.toHaveBeenCalled();
    expect(await checkRaceDate('alice')).toBe(true);
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
  it('two checks at the same time tell once', async () => {
    online(postponedTo('2027-07-04'));
    await Promise.all([checkRaceDate('alice'), checkRaceDate('alice'), checkRaceDate('alice')]);
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
  it('signed out while the answer was on its way: nothing', async () => {
    online(postponedTo('2027-07-04'));
    let on = true;
    const job = checkRaceDate('alice', () => on);
    on = false;
    expect(await job).toBe(false);
    expect(mockAlert).not.toHaveBeenCalled();
  });
  it('another account on this phone is not touched', async () => {
    await saveCoach('bob', withEvent());
    online(postponedTo('2027-07-04'));
    expect(await checkRaceDate('alice')).toBe(true);
    expect((await loadCoach('bob')).event!.input.raceDate).toBe('2027-06-13');
    expect((await loadCoach('bob')).raceNote).toBeUndefined();
    expect(await checkRaceDate('bob')).toBe(true);
  });
  it('a screen that is open shows the change, and an older copy cannot undo it', async () => {
    render(<EventPlanScreen />);
    await screen.findByText('Savannah 10K · 10 km · 13 June 2027');
    const older = recordFeel(await loadCoach('alice'), START, 'manageable');
    online(postponedTo('2027-07-04'));
    await act(async () => { await checkRaceDate('alice'); });
    expect(await screen.findByText('Savannah 10K · 10 km · 4 July 2027')).toBeTruthy();
    const saved = await saveCoach('alice', older);
    expect(saved.event!.input.raceDate).toBe('2027-07-04');
    expect(saved.sessions[START]).toBe('manageable');
    online(row({ status: 'cancelled' }));
    await act(async () => { await checkRaceDate('alice'); });
    expect((await saveCoach('alice', older)).event).toBeUndefined();
    expect(await checkRaceDate('alice')).toBe(false);
    expect(mockAlert).toHaveBeenCalledTimes(2);
  });
  // IR13-01: they are one check. The first answer is older than the second question, so it is not used, whatever it says.
  it.each([['the old date', row()], ['cancelled', row({ status: 'cancelled' })], ['the new date', postponedTo('2027-07-04')]])('the check at opening and the one of the screen at the same moment, the first answer says %s: the screen shows the new date', async (_, first) => {
    const answers: ((race: unknown) => void)[] = [];
    mockLoad = () => new Promise((r) => { answers.push((race) => r({ state: 'ready', race, offline: false })); });
    render(<EventPlanScreen />);
    void checkRaceDate('alice');
    const say = (i: number, race: unknown) => act(async () => { answers[i]!(race); await new Promise((r) => { setTimeout(r, 50); }); });
    await waitFor(() => expect(answers).toHaveLength(1));
    await act(async () => { await new Promise((r) => { setTimeout(r, 50); }); });
    await say(0, first);
    await waitFor(() => expect(answers).toHaveLength(2));
    await say(1, postponedTo('2027-07-04'));
    expect(screen.getByText('Savannah 10K · 10 km · 4 July 2027')).toBeTruthy();
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
  it('an older copy does not make the note about old plans come twice', async () => {
    const older = await loadCoach('alice');
    await writePlan('alice', `plan.alice.${OTHER}.2027-05-02`, savedPlan.parse({ today: START, level: 'beginner', runsPerWeek: 3, distanceKm: 5 }));
    await tellOldRacePlans('alice');
    await saveCoach('alice', older);
    await tellOldRacePlans('alice');
    expect(mockAlert).toHaveBeenCalledTimes(1);
  });
  it('no race plan, or a plan for a typed date: no request', async () => {
    const load = jest.fn();
    mockLoad = load;
    await saveCoach('alice', beginEvent(accepted(), input));
    expect(await checkRaceDate('alice')).toBe(false);
    expect(await checkRaceDate('bob')).toBe(false);
    expect(load).not.toHaveBeenCalled();
  });
});

describe('the pain pause stays through every change', () => {
  it.each([
    ['a new date', postponedTo('2027-07-04')],
    ['postponed with no date', row({ status: 'postponed' })],
    ['cancelled', row({ status: 'cancelled' })],
  ])('%s', async (_, race) => {
    await saveCoach('alice', withEvent(goal()));
    await reportPain('alice');
    online(race);
    expect(await checkRaceDate('alice')).toBe(true);
    const d = await loadCoach('alice');
    expect(painPaused(d)).toBe(true);
    expect(d.state!.status).toBe('paused');
    online(row());
    await checkRaceDate('alice');
    expect(painPaused(await loadCoach('alice'))).toBe(true);
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    expect(screen.queryByTestId(/^event-(start|tick)-/)).toBeNull();
  });
});

describe('1. one plan maker', () => {
  const pick = (x: object = {}) => planRace(row({ id: OTHER, name: 'San Fernando Half', starts_at: '2027-09-05T06:00:00-04:00', distances: [{ distance_km: 21.1 }], ...x }));
  it('one distance is chosen already; the race need not be in the calendar list', async () => {
    await saveCoach('alice', accepted());
    chooseRace(pick());
    render(<EventPlanScreen />);
    expect(await screen.findByText('✓ San Fernando Half · 5 September 2027')).toBeTruthy();
    fireEvent.press(screen.getByTestId('event-ability-novice'));
    fireEvent.press(screen.getByTestId('event-days-4'));
    fireEvent.press(screen.getByTestId('event-create'));
    expect(await screen.findByTestId('event-plan')).toBeTruthy();
    expect((await loadCoach('alice')).event).toMatchObject({ raceId: OTHER, input: { raceDate: '2027-09-05', distance: 'half' } });
  });
  it('more than one distance: the person picks', async () => {
    await saveCoach('alice', accepted());
    chooseRace(pick({ distances: [{ distance_km: 5 }, { distance_km: 10 }, { distance_km: 3 }] }));
    render(<EventPlanScreen />);
    await screen.findByTestId('event-setup');
    fireEvent.press(screen.getByTestId('event-ability-novice'));
    fireEvent.press(screen.getByTestId('event-days-4'));
    fireEvent.press(screen.getByTestId('event-create'));
    expect(screen.getByText('Choose the distance.')).toBeTruthy();
    expect(screen.queryByTestId('event-distance-half')).toBeNull();
  });
  it('the Coach safety notice comes first', async () => {
    chooseRace(pick());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('coach-caveat-tick'));
    fireEvent.press(screen.getByText('Continue'));
    expect(await screen.findByText('✓ San Fernando Half · 5 September 2027')).toBeTruthy();
  });
  it('a plan for this race: it opens', async () => {
    await saveCoach('alice', withEvent());
    chooseRace(planRace(row()));
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-plan')).toBeTruthy();
  });
  it('a plan for another race: asked first; Keep keeps it, and it goes only when the new one is made', async () => {
    const first = dates(withEvent())[0]!;
    await saveCoach('alice', recordFeel(withEvent(), first, 'manageable'));
    chooseRace(pick());
    const one = render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-replace')).toHaveTextContent(/Savannah 10K, 10 km, 13 June 2027\..*San Fernando Half/);
    fireEvent.press(screen.getByTestId('event-replace-keep'));
    expect(screen.getByTestId('event-plan')).toBeTruthy();
    one.unmount();
    chooseRace(pick());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('event-replace-new'));
    expect(screen.getByTestId('event-setup')).toBeTruthy();
    expect((await loadCoach('alice')).event!.raceId).toBe(RACE);
    fireEvent.press(screen.getByTestId('event-ability-novice'));
    fireEvent.press(screen.getByTestId('event-days-4'));
    fireEvent.press(screen.getByTestId('event-create'));
    await waitFor(async () => expect((await loadCoach('alice')).event!.raceId).toBe(OTHER));
    expect((await loadCoach('alice')).extras).toContainEqual(expect.objectContaining({ date: first }));
  });
  it.each([
    [{ status: 'postponed' }, /has no new date yet/],
    [{ status: 'cancelled' }, /is cancelled/],
    [{ starts_at: '2027-03-03T06:00:00-04:00' }, /3 March 2027\. Plans are for races after today/],
    [{ distances: [{ distance_km: 7 }] }, /no plan for the distances/],
  ])('a race that can’t have a plan now says why: %j', async (x, text) => {
    await saveCoach('alice', accepted());
    expect(canPlan(pick(x), START)).toBe(false);
    chooseRace(pick(x));
    render(<EventPlanScreen />);
    expect(await screen.findByText(text)).toBeTruthy();
  });
  it('8. a date can be typed in words', async () => {
    expect(['11 January 2027', '11 jan 2027', '2027-01-11', '31 February 2027', 'soon', '11 Foo 2027'].map(typedDate)).toEqual(['2027-01-11', '2027-01-11', '2027-01-11', null, null, null]);
    await saveCoach('alice', accepted());
    render(<EventPlanScreen />);
    fireEvent.changeText(await screen.findByTestId('event-date'), 'tomorrow');
    fireEvent.press(screen.getByTestId('event-create'));
    expect(screen.getByText(/type its date like this: \d+ \w+ 2027/)).toBeTruthy();
  });
});

describe('7. plans made on the old screen', () => {
  const key = (id: string, date: string) => `plan.alice.${id}.${date}`;
  const old = savedPlan.parse({ today: '2027-02-01', level: 'intermediate', runsPerWeek: 2, distanceKm: 10, links: { '2027-02-02': 'run-9' } });
  const removes = () => jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, b) => b?.find((x) => x.text === 'Remove')?.onPress?.());
  beforeEach(async () => { await writePlan('alice', key(RACE, '2027-06-13'), old); });
  it('told once', async () => {
    await tellOldRacePlans('alice');
    await tellOldRacePlans('alice');
    await tellOldRacePlans('bob');
    expect(mockAlert).toHaveBeenCalledTimes(1);
    expect(mockAlert).toHaveBeenCalledWith(w.eventNotifyTitle, w.oldRacePlanNotice);
  });
  it('from Coach it moves to Train for an event with the race and answers filled in; the old one goes when the new one is saved', async () => {
    await saveCoach('alice', goal());
    online(postponedTo('2027-07-04'));
    const coach = render(<CoachScreen />);
    fireEvent.press(await screen.findByTestId(`old-plan-move-${RACE}`));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/event-plan'));
    coach.unmount();
    expect(await oldPlans('alice')).toHaveLength(1);
    render(<EventPlanScreen />);
    await screen.findByText('✓ Savannah 10K · 4 July 2027');
    fireEvent.press(screen.getByTestId('event-create'));
    expect(await screen.findByTestId('event-plan')).toBeTruthy();
    expect((await loadCoach('alice')).event).toMatchObject({ raceId: RACE, input: { raceDate: '2027-07-04', distance: '10k', ability: 'intermediate', days: 3 } });
    await waitFor(async () => expect(await oldPlans('alice')).toEqual([]));
  });
  it('can be removed, also when the race can’t be read', async () => {
    await saveCoach('alice', accepted());
    mockLoad = async () => ({ state: 'error', race: null, offline: true });
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId(`old-plan-move-${RACE}`));
    expect(await screen.findByText(/could not read this race now/)).toBeTruthy();
    expect(await oldPlans('alice')).toHaveLength(1);
    removes();
    await act(async () => { fireEvent.press(screen.getByTestId(`old-plan-remove-${RACE}`)); await new Promise((r) => { setTimeout(r, 50); }); });
    expect(screen.queryByTestId('old-race-plans')).toBeNull();
    expect(await oldPlans('alice')).toEqual([]);
  });
  it('a plan for the same race is there already: only Remove', async () => {
    await saveCoach('alice', withEvent());
    render(<EventPlanScreen />);
    expect(await screen.findByTestId(`old-plan-remove-${RACE}`)).toBeTruthy();
    expect(screen.queryByTestId(`old-plan-move-${RACE}`)).toBeNull();
  });
});

// IR13-05 (independent review, 26 Dec 2026): what could not be saved never looks saved. One dialog for every plan and answer.
describe('a phone that cannot save', () => {
  const NOT_SAVED = 'Not saved on this phone';
  let asked: jest.SpyInstance;
  beforeEach(() => { asked = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined); });
  afterEach(() => { mockWriteFails = false; asked.mockRestore(); });
  const press = (text: string) => act(async () => { (asked.mock.calls.at(-1)![2] as { text: string; onPress?: () => void }[]).find((b) => b.text === text)!.onPress!(); await new Promise((r) => { setTimeout(r, 50); }); });
  const told = async (title: string, n = 1) => { await waitFor(() => expect(asked).toHaveBeenCalledTimes(n)); expect(asked.mock.calls.at(-1)![0]).toBe(title); };
  const race = (x: object = {}) => planRace(row({ id: OTHER, name: 'San Fernando Half', starts_at: '2027-09-05T05:00:00-04:00', distances: [{ distance_km: 10 }], ...x }));
  const create = async () => {
    await screen.findByTestId('event-setup');
    fireEvent.press(screen.getByTestId('event-ability-novice'));
    fireEvent.press(screen.getByTestId('event-days-4'));
    fireEvent.press(screen.getByTestId('event-create'));
  };
  it('a new plan: said at once; Try again saves it; reopened it is there', async () => {
    await saveCoach('alice', accepted());
    chooseRace(race());
    const page = render(<EventPlanScreen />);
    await screen.findByTestId('event-setup');
    mockWriteFails = true;
    await create();
    await told(NOT_SAVED);
    expect((await loadCoach('alice')).event).toBeUndefined();
    await press('Try again');
    await told(NOT_SAVED, 2); // still full
    mockWriteFails = false;
    await press('Try again');
    expect((await loadCoach('alice')).event!.raceId).toBe(OTHER);
    expect(screen.getByTestId('event-plan')).toBeTruthy();
    page.unmount();
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-plan')).toBeTruthy();
    expect(asked).toHaveBeenCalledTimes(2);
  });
  it('a new plan, not now: the screen shows what is saved (no plan), with the race still chosen', async () => {
    await saveCoach('alice', accepted());
    chooseRace(race());
    render(<EventPlanScreen />);
    await screen.findByTestId('event-setup');
    mockWriteFails = true;
    await create();
    await told(NOT_SAVED);
    await press('Not now');
    expect(await screen.findByText('✓ San Fernando Half · 5 September 2027')).toBeTruthy();
    expect(screen.queryByTestId('event-plan')).toBeNull();
  });
  it('replacing a plan: the plan they had stays until the new one is saved', async () => {
    await saveCoach('alice', withEvent());
    chooseRace(race());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('event-replace-new'));
    mockWriteFails = true;
    await create();
    await told(NOT_SAVED);
    await press('Not now');
    expect((await loadCoach('alice')).event!.raceId).toBe(RACE);
    expect(screen.queryByText(/San Fernando Half · 10 km/)).toBeNull();
  });
  it('a plan of the old screen goes only when the new one is saved, also at Try again', async () => {
    await saveCoach('alice', accepted());
    const key = `plan.alice.${OTHER}.2027-09-05`;
    await writePlan('alice', key, savedPlan.parse({ today: START, level: 'beginner', runsPerWeek: 4, distanceKm: 10 }));
    chooseRace({ ...race(), oldKey: key });
    render(<EventPlanScreen />);
    await screen.findByTestId('event-setup');
    mockWriteFails = true;
    await create();
    await told(NOT_SAVED);
    expect(await oldPlans('alice')).toHaveLength(1);
    mockWriteFails = false;
    await press('Try again');
    await waitFor(async () => expect(await oldPlans('alice')).toEqual([]));
  });
  it('a session done: not shown as done until it is saved', async () => {
    const first = dates(withEvent())[0]!;
    setNow(first);
    await saveCoach('alice', withEvent());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId(`event-tick-${first}`));
    mockWriteFails = true;
    fireEvent.press(screen.getByTestId(`event-tick-${first}-manageable`));
    await told(NOT_SAVED);
    await press('Not now');
    expect(await screen.findByTestId(`event-tick-${first}`)).toBeTruthy();
    fireEvent.press(screen.getByTestId(`event-tick-${first}`));
    fireEvent.press(screen.getByTestId(`event-tick-${first}-manageable`));
    await told(NOT_SAVED, 2);
    mockWriteFails = false;
    await press('Try again');
    expect((await loadCoach('alice')).sessions).toEqual({ [first]: 'manageable' });
  });
  it('pain: the pause is on in every case; Try again saves the pause and the answer', async () => {
    const first = dates(withEvent())[0]!;
    setNow(first);
    await saveCoach('alice', withEvent());
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId(`event-tick-${first}`));
    mockWriteFails = true;
    fireEvent.press(screen.getByTestId(`event-tick-${first}-pain`));
    await told('Your pause could not be saved');
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    await press('Not now');
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    expect(painPaused(await loadCoach('alice'))).toBe(true);
    mockWriteFails = false;
    fireEvent.press(screen.getByText('Resume Coach'));
    await press('Resume');
    await waitFor(async () => expect(painPaused(await loadCoach('alice'))).toBe(false));
    fireEvent.press(await screen.findByTestId(`event-tick-${first}`));
    mockWriteFails = true;
    fireEvent.press(screen.getByTestId(`event-tick-${first}-pain`));
    await waitFor(() => expect(asked.mock.calls.at(-1)![0]).toBe('Your pause could not be saved'));
    mockWriteFails = false;
    await press('Try again');
    expect(await loadCoach('alice')).toMatchObject({ sessions: { [first]: 'pain' }, pain: { on: true } });
  });
  it('Resume that could not be saved: the pause stays on the screen too', async () => {
    await saveCoach('alice', withEvent());
    await reportPain('alice');
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByText('Resume Coach'));
    mockWriteFails = true;
    await press('Resume');
    await waitFor(() => expect(asked.mock.calls.at(-1)![0]).toBe(NOT_SAVED));
    await press('Not now');
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
    expect(painPaused(await loadCoach('alice'))).toBe(true);
  });
  it('the safety notice', async () => {
    render(<EventPlanScreen />);
    fireEvent.press(await screen.findByTestId('coach-caveat-tick'));
    mockWriteFails = true;
    fireEvent.press(screen.getByText('Continue'));
    await told(NOT_SAVED);
    mockWriteFails = false;
    await press('Try again');
    expect((await loadCoach('alice')).caveat).toBeTruthy();
  });
});
