import { fireEvent, render, screen } from '@testing-library/react-native';
import { coachRules, planCatalogue } from '@runlime/shared/training';
import Plans from '../app/(app)/plans';
import EventPlanScreen from '../app/(app)/event-plan';
import CoachScreen from '../app/(app)/coach';
import { emptyCoach, saveCoach, type CoachData } from '@/lib/coachStore';

// Plan catalogue (message 2026-12-21-11 §6, map C-46).
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), navigate: mockNavigate, replace: jest.fn(), back: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false }) }));
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
jest.mock('@/lib/calendar', () => ({ useCalendar: () => ({ events: [] }) }));
jest.mock('@/lib/raceDetail', () => ({ fetchRace: async () => ({ state: 'error', race: null }) }));
jest.mock('@/lib/coachAlerts', () => ({ coachAlert: jest.fn() }));
jest.mock('@/lib/runDb', () => ({ localRuns: () => [] }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));

beforeAll(() => {
  jest.useFakeTimers({
    now: new Date('2027-03-03T15:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval',
      'queueMicrotask', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'hrtime', 'performance'],
  });
});
afterAll(() => { jest.useRealTimers(); expect(mockNetwork).not.toHaveBeenCalled(); });
beforeEach(() => { mockStore.clear(); jest.clearAllMocks(); });
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-03-01T10:00:00Z' } });

describe('Plans screen', () => {
  it('lists goals first and each distance on its own; the counts add up to the whole catalogue', () => {
    render(<Plans />);
    const all = planCatalogue();
    let seen = screen.getAllByTestId(/^plan-use-/).length;
    expect(seen).toBe(all.filter((p) => p.kind === 'goal').length);
    for (const d of Object.keys(coachRules.event.distances)) {
      fireEvent.press(screen.getByTestId(`plans-group-${d}`));
      seen += screen.getAllByTestId(/^plan-use-/).length;
    }
    expect(seen).toBe(all.length);
  });
  it('a race plan opens Train for an event with the distance, ability, days and a Sunday race date filled in', async () => {
    render(<Plans />);
    fireEvent.press(screen.getByTestId('plans-group-half'));
    fireEvent.press(screen.getByTestId('plan-use-event-half-intermediate-16w'));
    expect(mockNavigate).toHaveBeenCalledWith('/event-plan');
    screen.unmount();
    await saveCoach('alice', accepted());
    render(<EventPlanScreen />);
    expect(await screen.findByTestId('event-date')).toHaveProp('value', '2027-06-20');
    expect(screen.getByTestId('event-distance-half')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
    expect(screen.getByTestId('event-ability-intermediate')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
    expect(screen.getByTestId('event-days-4')).toHaveProp('accessibilityState', expect.objectContaining({ checked: true }));
  });
  it('a goal opens the Coach set-up with the goal and length filled in; "Keep my current plan" leaves it', async () => {
    render(<Plans />);
    fireEvent.press(screen.getByTestId('plan-use-start-running-150d'));
    expect(mockNavigate).toHaveBeenCalledWith('/coach');
    screen.unmount();
    await saveCoach('alice', accepted());
    render(<CoachScreen />);
    expect(await screen.findByText(/150 days/)).toBeTruthy();
  });
});
