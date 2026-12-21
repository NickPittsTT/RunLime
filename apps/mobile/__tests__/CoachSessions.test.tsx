import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { coachRules, day, sessionWorkout, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import {
  advance, beginPlan, emptyCoach, loadCoach, recordFeel, recordOuting, ranOn, saveCoach, sessionFor, swapToday, thisWeek,
  type CoachData,
} from '@/lib/coachStore';
import { takeWorkout } from '@/lib/guided';

// Owner message 2026-12-21-09 (map C-33): start a coached session from the plan, swaps for today, the weight-loss
// running offer.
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

describe('Start this session (21-09 §1)', () => {
  it('opens the run screen with today\'s session as a guided workout linked to its date; Run preselected', async () => {
    const d = beginPlan(accepted(), setup({ days: 3 }), MONDAY);
    await openPlan(d);
    fireEvent.press(screen.getByTestId('coach-start-0'));
    expect(mockPush).toHaveBeenCalledWith('/run');
    const g = takeWorkout()!;
    const today = thisWeek(d, MONDAY)!.sessions.find(s => s.day === 0)!;
    expect(g.coach).toEqual({ date: '2027-01-04' });
    expect(g.activity).toBe('run');
    expect(g.workout).toEqual(sessionWorkout(today));
    expect(g.title).toContain(today.text);
  });
  it('a brisk-walk session preselects Walk', async () => {
    await openPlan(beginPlan(accepted(), setup({ goal: 'walk_more', level: 'walk_30' }), MONDAY));
    fireEvent.press(screen.getByTestId('coach-start-0'));
    expect(takeWorkout()!.activity).toBe('walk');
  });
  it('a saved coached outing marks the session done without "I did this"; the feel answer is kept', async () => {
    let d = beginPlan(accepted(), setup(), MONDAY);
    d = recordOuting(d, '2027-01-04', 'run-1', 'easy');
    expect(d.linked).toEqual({ '2027-01-04': 'run-1' });
    expect(d.sessions['2027-01-04']).toBe('easy');
    const noFeel = recordOuting(beginPlan(accepted(), setup(), MONDAY), '2027-01-04', 'run-2');
    await openPlan(noFeel);
    expect(screen.getByText('Done · coached session saved')).toBeTruthy();
    expect(screen.queryByTestId('coach-start-0')).toBeNull();
    // Linked outings count as done when the week closes (four sessions, no feel answers → still a completed week).
    let all = beginPlan(accepted(), setup(), MONDAY);
    for (const s of thisWeek(all, MONDAY)!.sessions) all = recordOuting(all, iso(MONDAY + s.day), `r${s.day}`);
    expect(advance(all, MONDAY + 7).notes).toEqual(['stageUp']);
  });
  it('"Pain or unwell" on the summary pauses Coach like on the plan', () => {
    const d = recordOuting(beginPlan(accepted(), setup(), MONDAY), '2027-01-04', 'run-1', 'pain');
    expect(d.state!.status).toBe('paused');
  });
});

describe('swaps for today (21-09 §2)', () => {
  it('"Walk instead today": brisk walk of the same length, undo, and the week then never qualifies', async () => {
    const d = beginPlan(accepted(), setup({ days: 3 }), MONDAY);
    await openPlan(d);
    const planned = thisWeek(d, MONDAY)!.sessions[0]!;
    expect(screen.queryByTestId('coach-swap-walk_run')).toBeNull();
    fireEvent.press(screen.getByTestId('coach-swap-walk'));
    expect(await within(screen.getByTestId('coach-day-0')).findByText(`Brisk walk, ${planned.minutes} min`)).toBeTruthy();
    expect(screen.getByText(coachRules.wording.swapped)).toBeTruthy();
    expect((await loadCoach('alice')).swaps).toEqual({ '2027-01-04': 'walk' });
    fireEvent.press(screen.getByTestId('coach-start-0'));
    expect(takeWorkout()!.activity).toBe('walk');
    fireEvent.press(screen.getByTestId('coach-swap-undo'));
    expect(await within(screen.getByTestId('coach-day-0')).findByText(planned.text)).toBeTruthy();

    let week = swapToday(d, '2027-01-04', 'walk');
    for (const s of thisWeek(week, MONDAY)!.sessions) week = recordFeel(week, iso(MONDAY + s.day), 'manageable');
    const closed = advance(week, MONDAY + 7);
    expect(closed.notes).toEqual(['swapHold']);
    expect(closed.state!.stage).toBe(d.state!.stage);
  });
  it('"Run/walk instead today" only on an easy walking day at the current stage, never after a running day', async () => {
    // 4 days: Mon, Tue, Thu, Sat. Monday comes before Tuesday's run, so Monday is an easy brisk walk.
    const d = beginPlan(accepted(), setup(), MONDAY);
    const plan = thisWeek(d, MONDAY)!;
    const mon = plan.sessions.find(s => s.day === 0)!;
    expect(mon.easyDay).toBe(true);
    await openPlan(d);
    expect(screen.queryByTestId('coach-swap-walk')).toBeNull();
    const harder = sessionFor(swapToday(d, '2027-01-04', 'walk_run'), mon, '2027-01-04');
    expect(harder.kind).toBe('walk_run');
    expect(harder.runSeconds).toBe(coachRules.stages[d.state!.stage]!.run);
    fireEvent.press(screen.getByTestId('coach-swap-walk_run'));
    expect(await within(screen.getByTestId('coach-day-0')).findByText(harder.text)).toBeTruthy();
    fireEvent.press(screen.getByTestId('coach-start-0'));
    expect(takeWorkout()!.activity).toBe('run');
    // Never the day after a running outing: Tuesday's run done → Wednesday (no session) / any walk next day blocked.
    const tueRan = recordFeel(d, '2027-01-05', 'easy');
    expect(ranOn(tueRan, plan, MONDAY + 1)).toBe(true);
    expect(ranOn(d, plan, MONDAY + 1)).toBe(false);
    // A running day swapped to a walk does not count as running.
    expect(ranOn(recordFeel(swapToday(d, '2027-01-05', 'walk'), '2027-01-05', 'easy'), plan, MONDAY + 1)).toBe(false);
    // Before this plan week: an outing whose kind is not known here counts as running (the safe side).
    expect(ranOn(recordFeel(d, '2027-01-03', 'easy'), plan, MONDAY - 1)).toBe(true);
    expect(ranOn(d, plan, MONDAY - 1)).toBe(false);
  });
});

describe('weight loss: "Ready to add some easy running?" (21-09 §3)', () => {
  const walker = (): CoachData => {
    const d = beginPlan(accepted(), setup({ goal: 'lose_weight', level: 'walk_30', days: 3 }), MONDAY);
    return { ...d, state: { ...d.state!, qualifying: 2, length: 20, long: 20 } };
  };
  it('offered, never forced: yes → walk-run stage 1 this week', async () => {
    await openPlan(walker());
    expect(screen.getByText(coachRules.wording.runOffer)).toBeTruthy();
    expect(screen.getByText(/Brisk walking/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: coachRules.wording.runOfferYes }));
    expect(await screen.findByText(new RegExp(coachRules.stages[1]!.label))).toBeTruthy();
    expect(screen.queryByText(coachRules.wording.runOffer)).toBeNull();
    expect((await loadCoach('alice')).state).toMatchObject({ stage: 1, runChoice: 'yes' });
  });
  it('no → keeps walking; the question goes away until it is due again', async () => {
    await openPlan(walker());
    fireEvent.press(screen.getByRole('button', { name: coachRules.wording.runOfferNo }));
    expect(await screen.findByText(/Brisk walking/)).toBeTruthy();
    expect(screen.queryByText(coachRules.wording.runOffer)).toBeNull();
    expect((await loadCoach('alice')).state).toMatchObject({ stage: 0, runChoice: 'no', askedWeek: 1 });
  });
});
