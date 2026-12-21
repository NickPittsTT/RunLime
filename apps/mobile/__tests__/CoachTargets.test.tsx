import { render, screen } from '@testing-library/react-native';
import { coachRules, day, weightTarget, type CoachSetup } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import { actualDays, advance, beginPlan, emptyCoach, plannedDays, recordFeel, recordOuting, recordWeek, saveCoach, thisWeek, type CoachData } from '@/lib/coachStore';

// Message 2026-12-21-11 §4 (map C-43): weekly target from the chosen pace, weekly re-plan, the 30-day view.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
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
let mockRuns: { id: string; started_at: string; moving_seconds: number; calories_est: number | null; activity_type?: 'run' | 'walk' }[] = [];
jest.mock('@/lib/runDb', () => ({ localRuns: () => mockRuns }));

const START = day.parse('2027-03-01'); // Monday
beforeAll(() => {
  jest.useFakeTimers({
    now: new Date('2027-03-31T15:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); expect(mockNetwork).not.toHaveBeenCalled(); });
beforeEach(() => { mockStore.clear(); mockRuns = []; });
const TODAY = day.parse('2027-03-31');
const setup = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'lose_weight', days: 4, sessionMinutes: 45, level: 'walk_30', weightKg: 90, paceKg: 0.5, readiness: {}, acceptedRisk: false, ...over });
/** Four weeks with every session done ("manageable"), then today (Wednesday of week 5). */
function active(over: Partial<CoachSetup> = {}): CoachData {
  let d = beginPlan(accepted(), setup(over), START);
  for (let wk = 0; wk < 4; wk++) {
    const monday = START + wk * 7;
    d = advance(d, monday);
    const plan = thisWeek(d, monday)!;
    for (const x of plan.sessions) d = recordFeel(d, new Date((plan.from + x.day) * 86400000).toISOString().slice(0, 10), 'manageable');
  }
  return advance(d, TODAY);
}
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-03-01T10:00:00Z' } });

describe('weekly target (21-11 §4)', () => {
  it('shows the weekly minutes and kcal target and says plainly when activity alone cannot safely reach the pace', async () => {
    await saveCoach('alice', active());
    render(<CoachScreen />);
    const t = await screen.findByTestId('coach-target');
    expect(t).toHaveTextContent(weightTarget(setup(), 90).text, { exact: false });
    expect(t).toHaveTextContent(/can’t safely reach 0\.5 kg a week/);
    expect(t).toHaveTextContent(/does not give diet advice/);
  });
  it('re-plans each week from the latest weight (lower weight → fewer kcal for the same minutes)', () => {
    const d = active();
    const lighter = recordWeek(d, d.state!.week - 1, 'manageable', 80);
    const a = thisWeek(d, TODAY)!;
    const b = thisWeek(lighter, TODAY)!;
    expect(b.weeklyMinutes).toBe(a.weeklyMinutes);
    expect(b.kcal).toBeLessThan(a.kcal);
  });
});

describe('30-day view (21-11 §4)', () => {
  it('logs each past week\'s planned sessions as the plan moves on', () => {
    const d = active();
    expect(Object.keys(d.planLog).length).toBeGreaterThan(8);
    expect(Object.keys(d.planLog).every((x) => x >= '2027-03-01' && x < '2027-03-29')).toBe(true);
    expect(plannedDays(d, TODAY).some((x) => x.date >= '2027-03-29')).toBe(true); // this week from the plan
  });
  it('actual = outings saved on this phone plus ticked sessions without one; never twice for the same day', () => {
    let d = active();
    const planned = plannedDays(d, TODAY).filter((x) => x.date < '2027-03-29').sort((a, b) => a.date.localeCompare(b.date));
    const [p1, p2] = [planned[0]!, planned[1]!]; // both ticked "I did this" by active()
    d = recordOuting(d, p2.date, 'run-2', 'easy'); // p2 also has a saved outing
    const outings = [
      { id: 'run-2', started_at: `${p2.date}T12:00:00Z`, moving_seconds: 1800, calories_est: 210, activity_type: 'walk' as const },
      { id: 'other', started_at: '2027-03-20T12:00:00Z', moving_seconds: 1200, calories_est: null, activity_type: 'walk' as const },
    ];
    const a = actualDays(d, outings, TODAY);
    expect(a.find((x) => x.date === p1.date)).toEqual({ date: p1.date, minutes: p1.minutes, kcal: p1.kcal });
    expect(a.filter((x) => x.date === p2.date)).toEqual([{ date: p2.date, minutes: 30, kcal: 210 }]);
    const other = a.find((x) => x.date === '2027-03-20')!;
    expect(other.minutes).toBe(20);
    expect(other.kcal).toBeGreaterThan(0); // no estimate on the outing → MET × kg × hours
  });
  it('the Coach screen shows planned against done, by week, with the activity-only range and the disclaimer', async () => {
    const d = active();
    mockRuns = [{ id: 'w1', started_at: '2027-03-25T12:00:00Z', moving_seconds: 2400, calories_est: 250, activity_type: 'walk' }];
    await saveCoach('alice', d);
    render(<CoachScreen />);
    const v = await screen.findByTestId('coach-30-days');
    expect(v).toHaveTextContent(coachRules.wording.viewTitle, { exact: false });
    expect(v).toHaveTextContent(/Planned \d+ min, about \d+ kcal · Done \d+ min, about \d+ kcal \(estimate\)/);
    expect(v).toHaveTextContent(/From 2 Mar: planned/);
    expect(screen.getByTestId('coach-30-range')).toHaveTextContent(/Activity alone could account for about [\d.]+ to [\d.]+ kg over these 30 days\./);
    expect(v).toHaveTextContent(coachRules.wording.rangeDisclaimer, { exact: false });
  });
  it('is only for the weight-loss goal', async () => {
    await saveCoach('alice', active({ goal: 'walk_more' }));
    render(<CoachScreen />);
    expect(await screen.findByTestId('coach-plan')).toBeTruthy();
    expect(screen.queryByTestId('coach-30-days')).toBeNull();
    expect(screen.queryByTestId('coach-target')).toBeNull();
  });
});
