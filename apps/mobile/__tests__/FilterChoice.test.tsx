import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import HomeScreen from '../app/(app)/index';
import { queryMock, race } from '../test-utils/races';

// Main Reviewer, 26 Dec 2026: the saved areas and distances can reach Home after the person has already chosen a filter (a slow
// connection). A choice the person made always wins.
const mockFrom = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useRouter: () => ({ push: jest.fn(), replace: jest.fn() }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('@/state/session', () => ({ useSession: () => ({ profile: { display_name: 'Ana Lopez' }, signOut: jest.fn() }) }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: 'me' } } } }) }, from: (t: string) => mockFrom(t) } }));
jest.mock('@/lib/tracker', () => ({ checkRunOnLaunch: async () => 'none', appSession: () => 1 }));
jest.mock('@/lib/runSync', () => ({ loadTotals: async () => ({ runs: 0, distance_m: 0, moving_seconds: 0, races_attended: 0, per_race: [] }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

let arrive: () => Promise<void>;
beforeEach(async () => {
  await AsyncStorage.clear();
  let answer!: (v: unknown) => void;
  const saved = new Promise((r) => { answer = r; });
  arrive = () => act(async () => {
    answer({ data: { region_ids: ['11111111-1111-4111-8111-111111111111'], distance_km: [10], onboarded_at: '2026-01-01T00:00:00Z' }, error: null });
    await new Promise((r) => setTimeout(r, 50));
  });
  mockFrom.mockImplementation((table: string) => {
    if (table === 'user_preferences') return { select: () => ({ maybeSingle: () => saved }) };
    if (table === 'events') return queryMock({ data: [race('a', 2, { name: 'Savannah 5K' })], error: null });
    if (table === 'regions') return queryMock({ data: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Port of Spain' }, { id: '22222222-2222-4222-8222-222222222222', name: 'Tobago' }], error: null });
    return queryMock({ data: [], error: null, count: 0 } as never);
  });
  render(<HomeScreen />);
  await screen.findByText('Savannah 5K', {}, { timeout: 60_000 });
}, 60_000);

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));
const chooseTobago = () => {
  fireEvent.press(screen.getByRole('checkbox', { name: 'Filters' }));
  press('Areas, 0 chosen');
  fireEvent.press(screen.getByRole('checkbox', { name: 'Tobago' }));
};
const chosen = (name: string) => (screen.getByRole('checkbox', { name }).props.accessibilityState as { checked: boolean }).checked;

it('nothing chosen yet: the saved areas and distances become the filters', async () => {
  await arrive();
  expect(screen.getByRole('checkbox', { name: /^Filters \(2\)$/ })).toBeTruthy();
});
it('an area chosen before the saved ones arrive stays, and only that one', async () => {
  chooseTobago();
  await arrive();
  expect(screen.getByRole('button', { name: 'Areas, 1 chosen' })).toBeTruthy();
  expect([chosen('Tobago'), chosen('Port of Spain'), chosen('10K')]).toEqual([true, false, false]);
  press('Show races');
  expect(screen.getByRole('checkbox', { name: 'Filters (1)' })).toBeTruthy();
});
it('filters cleared before the saved ones arrive stay cleared', async () => {
  chooseTobago();
  press('Show races');
  press('Clear filters');
  await arrive();
  expect(screen.getByRole('checkbox', { name: 'Filters' })).toBeTruthy();
});
