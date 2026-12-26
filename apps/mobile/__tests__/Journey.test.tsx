import { retryUnshare } from '@/lib/challengeFriends';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { challengeFor, coachLibrary, coachRules, dateOf, day, speechesFor, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import JourneyScreen from '../app/(app)/journey';
import EventPlanScreen from '../app/(app)/event-plan';
import LibraryScreen from '../app/(app)/library';
import ReviewScreen from '../app/(app)/coach-review';
import WhatsNextScreen from '../app/(app)/whats-next';
import { checkJourney, checkMilestones, closeOffer, joinChallenge, longTermOpen, moveThemed, nudgeDate, nudgeDue, reviewsDue, setMilestones, startThemed, tickThemed } from '@/lib/coachJourney';
import {
  actualDays, advance, allOutings, beginEvent, beginPlan, coachDays, emptyCoach, endEvent, loadCoach, logSession, recordFeel, recordOuting, recordTimerSession, recordWeek, resumeCoach, saveCoach, thisWeek, ticks,
  type CoachData, type PhoneOuting,
} from '@/lib/coachStore';

// Message 2026-12-21-11 §7 (after 6 months) and §9 (long-term extras); CX-32, CX-34, CX-35.
// Six screens in one file: CI's slower machine needed more than the default 5 s for one of them (run 50907214510).
jest.setTimeout(20_000);
const mockStore = new Map<string, string>();
let mockFull = false;
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => { if (mockFull) throw new Error('full'); mockStore.set(k, v); },
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, navigate: mockPush, replace: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } }, profile: { id: 'alice', home_region_id: null } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => mockSettings }));
const mockSettings = { 'coach.enabled': true, 'premium.enabled': false };
const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a), from: () => { throw new Error('network used'); } } }));
const mockRace = (id: string, date: string) => ({ id, name: `Race ${id}`, starts_at: `${date}T10:00:00Z`, status: 'published', start_lat: 10.6, start_lng: -61.4, distances: [{ distance_km: 5, label: '5K' }] });
jest.mock('@/lib/calendar', () => ({ useCalendar: () => ({ events: [mockRace('a', '2027-07-20'), mockRace('b', '2027-08-01')] }) }));
let mockRuns: PhoneOuting[] = [];
const mockKept = new Map<string, unknown>();
jest.mock('@/lib/runDb', () => ({
  localRuns: () => mockRuns, runOwner: () => 'alice',
  getKept: (k: string) => mockKept.get(k) ?? null,
  setKept: (k: string, v: unknown) => void (v === null ? mockKept.delete(k) : mockKept.set(k, v)),
}));
const mockSpeak = jest.fn();
const mockStop = jest.fn(async () => undefined);
jest.mock('expo-speech', () => ({ speak: (...a: unknown[]) => mockSpeak(...a), stop: () => mockStop() }));
const mockShare = jest.fn(async (..._a: unknown[]) => undefined);
jest.mock('expo-sharing', () => ({ shareAsync: (...a: unknown[]) => mockShare(...a) }));
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(async () => 'file://year.png') }));
jest.mock('expo-file-system', () => jest.requireActual('../test-utils/fakeFiles'));

const w = coachRules.wording;
const fakeNow = (iso: string) => jest.useFakeTimers({
  now: new Date(iso),
  doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
    'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
});
afterEach(() => jest.useRealTimers());
beforeEach(() => { mockFull = false; mockStore.clear(); mockKept.clear(); mockRuns = []; mockParams = {}; jest.clearAllMocks(); });

const D = (iso: string) => day.parse(iso);
const START = D('2027-01-04');
const setup = (over: Partial<CoachSetup> = {}): CoachSetup => ({ goal: 'walk_more', days: 3, sessionMinutes: 45, level: 'walk_30', readiness: Object.fromEntries(coachRules.readiness.map((q) => [q.id, false])), acceptedRisk: false, ...over });
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: w.caveatVersion, at: '2027-01-04T10:00:00Z' } });
const run = (id: string, date: string, minutes: number, km: number, kind: 'run' | 'walk' = 'run'): PhoneOuting => ({ id, started_at: `${date}T12:00:00Z`, moving_seconds: minutes * 60, calories_est: 100, activity_type: kind, distance_m: km * 1000 });
const complete = (d: CoachData): CoachData => ({ ...d, state: { ...d.state!, week: 14, status: 'complete' } });

describe('what was done, kept across programmes', () => {
  it('a new programme keeps the first day, the ticks, the finished programme and the weights by date', () => {
    let d = beginPlan(accepted(), setup({ weightKg: 90 }), START);
    d = recordWeek(recordFeel(d, '2027-01-04', 'easy'), 1, 'easy', 89);
    expect(allOutings(d, [], START)).toHaveLength(1);
    d = advance(d, START + 7);
    const next = beginPlan(complete(d), setup({ goal: 'maintenance', weightKg: 85 }), START + 98);
    expect(next.firstDay).toBe('2027-01-04');
    expect(coachDays(next, START + 98)).toBe(98);
    expect(next.sessions).toEqual({});
    expect(allOutings(next, [], START + 98).map((o) => o.id)).toEqual(['tick:2027-01-04']);
    expect(next.history).toEqual([{ name: 'Walk more', from: '2027-01-04', to: dateOf(START + 98), complete: true, blocks: 3 }]);
    // Before: the old plan's "week 1" weight was read as this plan's latest weight.
    expect(next.weights).toEqual({});
    expect(next.weightLog).toEqual({ '2027-01-04': 89 });
  });
  it('changing the answers in week 1 leaves no programme behind', () => {
    expect(beginPlan(beginPlan(accepted(), setup(), START), setup({ days: 4 }), START).history).toEqual([]);
  });
  it('a tick on a day with a saved outing, or with its circuit logged, is counted once', () => {
    let d = beginPlan(accepted(), setup({ goal: 'get_stronger' }), START);
    d = recordFeel(d, '2027-01-04', 'easy');
    expect(allOutings(d, [run('r1', '2027-01-04', 30, 3, 'walk')], START).map((o) => o.id)).toEqual(['r1']);
    const circuit = recordTimerSession(beginPlan(accepted(), setup({ goal: 'get_stronger' }), START), '2027-01-04', 'easy', undefined, { module: 'whole-body', kind: 'strength', minutes: 18 });
    expect(allOutings(circuit, [], START)).toMatchObject([{ id: 'plan:2027-01-04', kind: 'strength', minutes: 18 }]);
    const coached = recordOuting(beginPlan(accepted(), setup(), START), '2027-01-04', 'r1', 'easy');
    expect(ticks(coached, START)).toEqual([]);
  });
  it('cross-training adds to minutes and calories on the same day as an outing; pain pauses Coach', () => {
    const d = logSession(beginPlan(accepted(), setup({ weightKg: 70 }), START), 'log:1', '2027-01-04', { module: 'pool-lengths', kind: 'other', minutes: 30 }, 'easy');
    expect(actualDays(d, [run('r1', '2027-01-04', 30, 3)], START)).toEqual([{ date: '2027-01-04', minutes: 30, kcal: 100 }, { date: '2027-01-04', minutes: 30, kcal: 203 }]);
    expect(advance(d, START + 7).notes).toEqual(['stepBack']); // never a plan day
    expect(logSession(d, 'log:2', '2027-01-04', { kind: 'other', minutes: 30 }, 'pain').state!.status).toBe('paused');
  });
  it('race-plan ticks count with the race plan\'s minutes, and stay after the race plan ends', () => {
    fakeNow('2027-01-04T15:00:00Z');
    let d = beginEvent(accepted(), { today: '2027-01-04', raceDate: '2027-04-04', distance: '10k', ability: 'expert', days: 4 });
    const s = JSON.stringify(d.event) && allOutings(recordFeel(d, '2027-01-04', 'easy'), [], START);
    expect(s).toHaveLength(1);
    d = endEvent(recordFeel(d, '2027-01-04', 'easy'));
    expect(allOutings(d, [], START)).toHaveLength(1);
    expect([d.ability, d.firstDay, longTermOpen(d, START)]).toEqual(['expert', '2027-01-04', true]);
  });
  it('data saved by an earlier build gets its first day from the plan that is running', async () => {
    const { firstDay: _, ...old } = beginPlan(accepted(), setup(), START);
    await saveCoach('alice', old);
    expect((await loadCoach('alice')).firstDay).toBe('2027-01-04');
  });
});

describe('personal milestones (CX-32)', () => {
  const on = () => setMilestones(beginPlan(accepted(), setup(), START), true);
  it('off by default; the first look gives nothing for the past', () => {
    expect(emptyCoach().milestones.on).toBe(false);
    const d = checkMilestones(on(), allOutings(on(), [run('r1', '2026-12-01', 90, 12)], START), START);
    expect(d.milestones.offer).toBeUndefined();
    expect(d.milestones.reached['ten-km']).toBe('');
  });
  it('one note at a time, the newest replaces an unopened one, nothing is queued or repeated', () => {
    let d = checkJourney(on(), [], START);
    d = checkJourney(d, [run('r1', '2027-01-04', 20, 1.5)], START);
    const first = d.milestones.offer!;
    expect(first).toBeTruthy();
    expect(Object.keys(d.milestones.reached).length).toBeGreaterThan(1);
    expect(checkJourney(d, [run('r1', '2027-01-04', 20, 1.5)], START)).toBe(d); // a second look changes nothing
    const later = checkJourney(d, [run('r1', '2027-01-04', 20, 1.5), run('r2', '2027-01-05', 20, 4)], START + 1);
    expect(later.milestones.offer).not.toBe(first);
    expect(checkJourney(closeOffer(later), [run('r1', '2027-01-04', 20, 1.5), run('r2', '2027-01-05', 20, 4)], START + 1).milestones.offer).toBeUndefined();
  });
  it('while off, milestones pass quietly and are not given when it is turned on later', () => {
    let d = checkJourney(beginPlan(accepted(), setup(), START), [], START);
    d = checkJourney(d, [run('r1', '2027-01-04', 20, 1.5)], START);
    expect(d.milestones.offer).toBeUndefined();
    expect(checkJourney(setMilestones(d, true), [run('r1', '2027-01-04', 20, 1.5)], START).milestones.offer).toBeUndefined();
  });
  it('the first outing after pressing Resume; finishing a programme wins over a count', () => {
    fakeNow('2027-01-06T10:00:00Z');
    let d = checkJourney(on(), [], START);
    d = resumeCoach(recordFeel(d, '2027-01-05', 'pain'), START + 2);
    expect(checkJourney(d, [run('r1', '2027-01-06', 20, 1)], START + 2).milestones.reached['return-outing']).toBeTruthy();
    const done = checkJourney(complete(checkJourney(on(), [], START)), [run('r1', '2027-04-01', 20, 1.5)], START + 98);
    expect(done.milestones.offer).toBe('first-programme');
  });
});

describe('six-month and yearly look back', () => {
  it('six months after the first Coach day, even on the second programme; the year from December', () => {
    const d = beginPlan(complete(beginPlan(accepted(), setup(), START)), setup(), START + 98);
    expect(reviewsDue(d, START + 181)).toEqual([]);
    expect(reviewsDue(d, START + 182)).toEqual(['six-month']);
    expect(reviewsDue(d, D('2027-12-01'))).toEqual(['six-month', 'year-2027']);
    expect(reviewsDue({ ...d, reviewed: { 'six-month': '2027-07-05' } }, D('2028-01-10'))).toEqual(['year-2027']);
  });
  it('the review shows before and after, longest outings and the weight trend, and leads to What\'s next', async () => {
    fakeNow('2027-07-05T15:00:00Z');
    let d = beginPlan(accepted(), setup({ weightKg: 90 }), START);
    d = { ...d, weightLog: { '2027-01-04': 90, '2027-06-28': 84 } };
    await saveCoach('alice', d);
    mockRuns = [run('a', '2027-01-05', 40, 3, 'walk'), run('b', '2027-07-04', 80, 9)];
    mockParams = { kind: 'six-month' };
    render(<ReviewScreen />);
    expect(await screen.findByText('Your 6 months')).toBeTruthy();
    expect(screen.getByText('1 h 20 min, 9 km')).toBeTruthy();
    expect(screen.getByTestId('review-weight')).toHaveTextContent(/90 kg at first, 84 kg most recently/);
    await waitFor(async () => expect((await loadCoach('alice')).reviewed['six-month']).toBe('2027-07-05'));
    fireEvent.press(screen.getByTestId('review-next'));
    expect(mockPush).toHaveBeenCalledWith('/whats-next');
  });
  it('the year picture is shared by the share sheet and nothing on the screen mentions weight figures', async () => {
    fakeNow('2027-12-10T15:00:00Z');
    await saveCoach('alice', { ...beginPlan(accepted(), setup({ weightKg: 91.5 }), START), weightLog: { '2027-01-04': 91.5, '2027-06-28': 84 } });
    mockRuns = [run('a', '2027-03-05', 40, 3, 'walk'), run('b', '2027-07-04', 80, 9)];
    mockParams = { kind: 'year-2027' };
    render(<ReviewScreen />);
    const card = await screen.findByTestId('year-card');
    expect(card).toHaveTextContent(/MY YEAR 2027.*2active days.*12km.*Busiest month: July/);
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/91\.5|\b84\b|kcal/);
    fireEvent.press(screen.getByTestId('year-share'));
    await waitFor(() => expect(mockShare).toHaveBeenCalledWith('file://year.png', expect.objectContaining({ mimeType: 'image/png' })));
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe('milestones and challenge screen', () => {
  it('the reflection never plays on its own, shows its words, stops, and Skip ends it (CX-35)', async () => {
    fakeNow('2027-01-04T15:00:00Z');
    await saveCoach('alice', checkJourney(setMilestones(beginPlan(accepted(), setup(), START), true), [], START));
    mockRuns = [run('r1', '2027-01-04', 10, 0.5)];
    const view = render(<JourneyScreen />);
    expect(await screen.findByTestId('milestone-offer')).toBeTruthy();
    const words = speechesFor('first-outing').map((s) => s.transcript);
    expect(words).toContain(screen.getByTestId('milestone-transcript').props.children);
    expect(mockSpeak).not.toHaveBeenCalled();
    fireEvent.press(screen.getByTestId('milestone-listen'));
    expect(mockSpeak).toHaveBeenCalledTimes(1);
    expect(words).toContain(mockSpeak.mock.calls[0]![0]);
    fireEvent.press(screen.getByText(w.speechStop));
    expect(mockStop).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByTestId('milestone-listen'));
    act(() => (mockSpeak.mock.calls[1]![1] as { onDone: () => void }).onDone());
    expect(screen.getByText(w.speechListen)).toBeTruthy();
    fireEvent.press(screen.getByTestId('milestone-skip'));
    expect(screen.queryByTestId('milestone-offer')).toBeNull();
    expect((await loadCoach('alice')).milestones.offer).toBeUndefined();
    mockStop.mockClear();
    view.unmount();
    expect(mockStop).toHaveBeenCalled(); // leaving the screen stops the voice
  });
  it('joining is personal and sends nothing; friends only after the person turns it on, and only then one call', async () => {
    fakeNow('2027-01-10T15:00:00Z');
    await saveCoach('alice', beginPlan(accepted(), setup(), START));
    mockRuns = [run('r1', '2027-01-05', 20, 2, 'walk')];
    render(<JourneyScreen />);
    fireEvent.press(await screen.findByTestId('challenge-join'));
    expect(screen.getByTestId('challenge-progress')).toHaveTextContent('1 of 2 walks');
    expect(mockRpc).not.toHaveBeenCalled();
    mockRpc.mockImplementation(async (fn: string) => ({ error: null, data: fn === 'challenge_friends' ? { sharing: true, friends: [{ id: 'f1', display_name: 'Test Friend', nickname: null, avatar_path: null }] } : null }));
    fireEvent.press(screen.getByTestId('challenge-share'));
    expect(await screen.findByText('Test Friend')).toBeTruthy();
    expect(mockRpc.mock.calls).toEqual([['share_challenge', { p_on: true }], ['challenge_friends']]);
  });
  it('FA-11: leaving offline stays on the phone, says so, and is taken back at the next try', async () => {
    fakeNow('2027-01-10T15:00:00Z');
    await saveCoach('alice', joinChallenge(beginPlan(accepted(), setup(), START), START));
    mockRpc.mockImplementation(async () => ({ data: null, error: new Error('offline') }));
    const view = render(<JourneyScreen />);
    jest.spyOn(Alert, 'alert').mockImplementationOnce((_t, _m, buttons) => buttons?.find((b) => b.text === 'Leave')?.onPress?.());
    fireEvent.press(await screen.findByText('Leave this challenge'));
    expect(await screen.findByTestId('challenge-still-shown')).toBeTruthy();
    expect(await screen.findByTestId('challenge-join')).toBeTruthy(); // left on the phone at once
    view.unmount();
    render(<JourneyScreen />); // the app opened again: still said, still tried
    expect(await screen.findByTestId('challenge-still-shown')).toBeTruthy();
    mockRpc.mockClear().mockImplementation(async () => ({ data: null, error: null }));
    await act(() => retryUnshare());
    expect(mockRpc.mock.calls).toContainEqual(['share_challenge', { p_on: false }]);
    await waitFor(() => expect(screen.queryByTestId('challenge-still-shown')).toBeNull());
    mockRpc.mockClear();
    await act(() => retryUnshare());
    expect(mockRpc).not.toHaveBeenCalled(); // nothing waiting: nothing sent
  });
  it('notes the day a joined challenge is done, and only for a joined one', () => {
    const jan = challengeFor('2027-01');
    expect(jan.target).toEqual({ measure: 'walks', amount: 2 });
    const two = [run('r1', '2027-01-05', 20, 2, 'walk'), run('r2', '2027-01-06', 20, 2, 'walk')];
    const d = beginPlan(accepted(), setup(), START);
    expect(checkJourney(joinChallenge(d, START), two, START + 2).challenges).toEqual({ '2027-01': { joined: '2027-01-04', done: '2027-01-06' } });
    expect(checkJourney(d, two, START + 2).challenges).toEqual({});
  });
});

describe('What\'s next?', () => {
  it('a finished programme leads there; each choice fills in the set-up and asks the health questions again', async () => {
    fakeNow('2027-07-05T15:00:00Z');
    const old = complete(beginPlan(accepted(), setup({ goal: 'start_running', level: 'run_1' }), START));
    await saveCoach('alice', { ...old, state: { ...old.state!, stage: 6, length: 40, long: 40 } });
    mockRuns = [run('r1', '2027-07-01', 40, 5)];
    const coach = render(<CoachScreen />);
    fireEvent.press(await screen.findByTestId('coach-whats-next'));
    expect(mockPush).toHaveBeenCalledWith('/whats-next');
    coach.unmount();
    const view = render(<WhatsNextScreen />);
    expect(await screen.findByText('Next: Run further, starting from what you do today.')).toBeTruthy();
    expect(screen.getByTestId('next-ready')).toHaveTextContent(/ready for a 5 km/);
    expect(await screen.findByTestId('next-race-a')).toBeTruthy();
    expect(screen.getByTestId('focus-programmes')).toBeTruthy(); // 6 months on Coach
    fireEvent.press(screen.getByTestId('next-twist'));
    expect(mockPush).toHaveBeenLastCalledWith('/coach');
    view.unmount();
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-setup')).toBeTruthy();
    fireEvent.press(screen.getByText('Make my plan'));
    expect(screen.getByText('Answer every health question with yes or no.')).toBeTruthy();
    for (const q of coachRules.readiness) fireEvent.press(screen.getByTestId(`coach-ready-${q.id}-no`));
    fireEvent.press(screen.getByText('Make my plan'));
    await waitFor(async () => expect((await loadCoach('alice')).state).toMatchObject({ week: 1, status: 'active', stage: 6, length: 40 }));
    const saved = await loadCoach('alice');
    expect([saved.firstDay, saved.history.length, saved.setup!.goal]).toEqual(['2027-01-04', 1, 'start_running']);
  });
  it('a finished "Marathon base" never says "ready" (CX-34); without 6 months the focus programmes stay closed', async () => {
    fakeNow('2027-03-05T15:00:00Z');
    await saveCoach('alice', { ...complete(beginPlan(accepted(), setup({ goal: 'run_further', level: 'run_30' }), START)), history: [{ name: 'Marathon Base', from: '2027-01-04', to: '2027-02-15', complete: true, blocks: 1 }] });
    render(<WhatsNextScreen />);
    expect(await screen.findByTestId('next-ready')).toHaveTextContent(w.forEventNone);
    expect(screen.queryByTestId('focus-programmes')).toBeNull();
    expect(screen.queryByTestId('next-level')).toBeNull(); // the next step from Run further is an event
  });
});

describe('six-week focus programmes', () => {
  const ready = () => ({ ...beginPlan(accepted(), setup(), START), firstDay: '2026-06-01' });
  it('replaces the plan after a warning, moves on only when the person says so, and ends in What\'s next', async () => {
    fakeNow('2027-01-20T15:00:00Z');
    expect(startThemed(beginPlan(accepted(), setup(), START), 'walk-further', START)).toMatchObject({ themed: undefined });
    let d = startThemed(advance(ready(), START + 16), 'walk-further', START + 16);
    expect([d.start, d.themed]).toEqual([undefined, { id: 'walk-further', from: '2027-01-20', week: 1, done: [] }]);
    expect(advance(d, START + 60)).toBe(d); // time alone never moves it on
    await saveCoach('alice', d);
    render(<CoachScreen />);
    expect(await screen.findByTestId('focus-week-title')).toHaveTextContent('Week 1 of 6');
    fireEvent.press(screen.getByTestId('focus-tick-0'));
    fireEvent.press(screen.getByTestId('focus-tick-0-easy'));
    expect((await loadCoach('alice')).themed!.done).toEqual(['1:0']);
    fireEvent.press(screen.getByTestId('focus-next'));
    expect(screen.getByTestId('focus-week-title')).toHaveTextContent('Week 2 of 6');
    d = tickThemed(d, 0);
    expect(moveThemed(d, 'repeat').themed!.done).toEqual([]);
    for (let i = 0; i < 6; i++) d = moveThemed(d, 'next', START + 60);
    expect(d.themed).toBeUndefined();
    expect(d.history.at(-1)).toMatchObject({ name: 'Walk Further', complete: true, blocks: 1 });
  });
  it('after it ends, Coach shows What\'s next and never a broken plan', async () => {
    fakeNow('2027-03-10T15:00:00Z');
    await saveCoach('alice', moveThemed(startThemed(ready(), 'walk-further', START), 'end', START + 5));
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-whats-next')).toBeTruthy();
    expect(thisWeek(await loadCoach('alice'))).toBeUndefined();
  });
  it('warns before ending a running plan', async () => {
    fakeNow('2027-01-20T15:00:00Z');
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await saveCoach('alice', ready());
    render(<LibraryScreen />);
    fireEvent.press(await screen.findByTestId('focus-start-speed'));
    expect(alert).toHaveBeenCalledWith('Start this programme?', w.themedReplaces, expect.anything());
    expect((await loadCoach('alice')).themed).toBeUndefined();
    alert.mockRestore();
  });
});

describe('Keep it going (maintenance)', () => {
  const keep = () => beginPlan(accepted(), setup({ goal: 'maintenance' }), START);
  it('nudges after three low weeks; the phone notice is 3 weeks after the last activity', () => {
    const weeks = [90, 90, 90, 90, 40, 30, 20];
    const runs = weeks.map((m, i) => run(`w${i}`, dateOf(START + i * 7), m, 3, 'walk'));
    const d = keep();
    expect(nudgeDue(d, allOutings(d, runs), START + 49)).toBe(true);
    expect(nudgeDue(beginPlan(accepted(), setup(), START), allOutings(d, runs), START + 49)).toBe(false); // other goals: no
    expect(nudgeDate(d, allOutings(d, runs), START + 49)).toBe(dateOf(START + 42 + 21));
    expect(nudgeDate(beginPlan(accepted(), setup(), START), [], START)).toBeNull();
  });
  it('one light check-in a month: hidden in week 2, back in the block-review week', async () => {
    fakeNow('2027-01-12T15:00:00Z');
    await saveCoach('alice', recordFeel(keep(), '2027-01-09', 'easy'));
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-monthly')).toBeTruthy();
    expect(screen.queryByText('Save check-in')).toBeNull();
  });
});

describe('cross-training log in the library', () => {
  it('asks for minutes and feel only, checks them, saves on the phone, and can be removed', async () => {
    fakeNow('2027-07-05T15:00:00Z');
    await saveCoach('alice', { ...beginPlan(accepted(), setup(), D('2027-07-05')), firstDay: '2027-01-04' });
    render(<LibraryScreen />);
    fireEvent.press(await screen.findByRole('button', { name: /^Cross-training, / }));
    fireEvent.press(await screen.findByTestId('library-log-pool-lengths'));
    fireEvent.changeText(screen.getByTestId('log-minutes'), '3');
    fireEvent.press(screen.getByTestId('log-save'));
    expect(screen.getByText('Type the minutes, from 5 to 300.')).toBeTruthy();
    fireEvent.changeText(screen.getByTestId('log-minutes'), '35');
    fireEvent.press(screen.getByTestId('log-save'));
    expect(screen.getByText('Choose how it felt.')).toBeTruthy();
    fireEvent.press(screen.getByTestId('log-feel-easy'));
    fireEvent.press(screen.getByTestId('log-save'));
    await waitFor(async () => expect((await loadCoach('alice')).extras).toMatchObject([{ date: '2027-07-05', kind: 'other', module: 'pool-lengths', minutes: 35, feel: 'easy' }]));
    expect(screen.getByTestId('library-recent')).toHaveTextContent(/35 min/);
    fireEvent.press(screen.getByText('Remove'));
    await waitFor(async () => expect((await loadCoach('alice')).extras).toEqual([]));
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

// IR12-02: a screen has to hand in its pain answer as one. Each way to give it, on the real screen, then what is on the phone.
describe('"Pain or unwell" is saved as a pause from every screen, with its session', () => {
  const themed = () => startThemed({ ...beginPlan(accepted(), setup(), START), firstDay: '2026-06-01' }, 'walk-further', START);
  const ways: Record<string, { start: () => CoachData; answer: () => Promise<void>; session: (d: CoachData) => unknown }> = {
    'the weekly check-in': {
      start: () => beginPlan(accepted(), setup(), START),
      answer: async () => {
        render(<CoachScreen />);
        const save = await screen.findByRole('button', { name: 'Save check-in' });
        fireEvent.press(screen.getAllByRole('checkbox', { name: 'Pain or unwell' }).at(-1)!);
        fireEvent.press(save);
      },
      session: (d) => d.weekFeel['1'],
    },
    'a focus programme': {
      start: themed,
      answer: async () => {
        render(<CoachScreen />);
        fireEvent.press(await screen.findByTestId('focus-tick-0'));
        fireEvent.press(screen.getByTestId('focus-tick-0-pain'));
      },
      session: (d) => d.themed!.done[0],
    },
    'the library log': {
      start: () => ({ ...beginPlan(accepted(), setup(), START), firstDay: '2026-06-01' }),
      answer: async () => {
        render(<LibraryScreen />);
        fireEvent.press(await screen.findByRole('button', { name: /^Cross-training, / }));
        fireEvent.press(await screen.findByTestId('library-log-pool-lengths'));
        fireEvent.changeText(screen.getByTestId('log-minutes'), '35');
        fireEvent.press(screen.getByTestId('log-feel-pain'));
        fireEvent.press(screen.getByTestId('log-save'));
      },
      session: (d) => d.extras.find((x) => x.feel === 'pain'),
    },
    'Train for an event': {
      start: () => beginEvent(accepted(), { today: '2027-01-04', raceDate: '2027-05-01', distance: '10k', ability: 'novice', days: 4 }),
      answer: async () => {
        render(<EventPlanScreen />);
        fireEvent.press((await screen.findAllByTestId(/^event-tick-[\d-]+$/))[0]!);
        fireEvent.press(screen.getByTestId(/^event-tick-[\d-]+-pain$/));
      },
      session: (d) => Object.values(d.sessions)[0],
    },
  };
  it.each(Object.entries(ways))('%s', async (_, { start, answer, session }) => {
    fakeNow('2027-01-06T15:00:00Z');
    await saveCoach('alice', start());
    await answer();
    await waitFor(async () => expect((await loadCoach('alice')).pain.on).toBe(true));
    expect(session(await loadCoach('alice'))).toBeTruthy();
    expect(screen.getByTestId('pain-pause')).toBeTruthy();
  });
  it('it cannot be saved: the screen shows the pause all the same, and Resume ends that one', async () => {
    fakeNow('2027-01-06T15:00:00Z');
    const told = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await saveCoach('alice', themed());
    mockFull = true;
    await ways['a focus programme']!.answer();
    expect(await screen.findByTestId('pain-pause')).toBeTruthy();
    expect(told).toHaveBeenCalledWith('Your pause could not be saved', expect.any(String), expect.any(Array), { cancelable: false });
    mockFull = false;
    fireEvent.press(screen.getByText('Resume Coach'));
    await act(async () => { told.mock.calls.at(-1)![2]!.find((b) => b.text === 'Resume')!.onPress!(); });
    await waitFor(() => expect(screen.queryByTestId('pain-pause')).toBeNull());
    expect((await loadCoach('alice')).pain.on).toBe(false);
    told.mockRestore();
  });
});

it('the journey file, like the Coach store, never imports the network client', () => {
  for (const f of ['coachJourney.ts', 'coachStore.ts', 'useCoach.ts']) expect(readFileSync(join(__dirname, '../src/lib', f), 'utf8')).not.toMatch(/from '.*supabase'|challengeFriends/);
  expect(coachLibrary().programmes.length).toBe(10);
});
