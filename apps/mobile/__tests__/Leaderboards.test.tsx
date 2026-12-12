import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import LeaderboardsScreen from '../app/(app)/leaderboards';
import { resetLeaderboardPrompt, useLeaderboardPrompt } from '@/lib/leaderboardPrompt';

const mockPush = jest.fn();
const mockRpc = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useRouter: () => ({ push: mockPush }), useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const board = [
  { rank: 1, user_id: 'b', name: 'Ben', value: 42.5, is_me: false },
  { rank: 2, user_id: 'c', name: 'Cat', value: 30, is_me: false },
  { rank: 3, user_id: 'd', name: 'Dee', value: 12.1, is_me: false },
  { rank: 7, user_id: 'a', name: 'AnaRuns', value: 5, is_me: true },
];
const rpcImpl = (choice: { opted_in: boolean; prompted: boolean }) => async (fn: string, args?: Record<string, unknown>) => {
  if (fn === 'activity_leaderboard') return { data: args?.p_metric === 'races' ? [{ rank: 1, user_id: 'a', name: 'AnaRuns', value: 2, is_me: true }] : board, error: null };
  if (fn === 'my_leaderboard_choice') return { data: choice, error: null };
  return { data: null, error: null };
};

function Prompt({ saved }: { saved: boolean }) {
  useLeaderboardPrompt(saved);
  return null;
}

beforeAll(async () => {
  mockRpc.mockImplementation(rpcImpl({ opted_in: true, prompted: true }));
  render(<LeaderboardsScreen />); // warm-up render (RN lazy requires)
  await screen.findByText('Ben');
});
beforeEach(() => {
  jest.clearAllMocks();
  resetLeaderboardPrompt();
});

describe('activity leaderboards (6.3)', () => {
  it('shows ranks with 1st–3rd in text, highlights you, says no prizes, and asks the server for the chosen board', async () => {
    mockRpc.mockImplementation(rpcImpl({ opted_in: true, prompted: true }));
    render(<LeaderboardsScreen />);
    expect(await screen.findByText('42.5 km')).toBeTruthy();
    expect(screen.getByText('1st')).toBeTruthy();
    expect(screen.getByText('3rd')).toBeTruthy();
    expect(screen.getByText('AnaRuns (you)')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText(/no prizes or rewards of value/)).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('activity_leaderboard', { p_metric: 'km', p_period: 'week', p_scope: 'everyone' });
    fireEvent.press(screen.getByText('Races'));
    fireEvent.press(screen.getByText('Month'));
    fireEvent.press(screen.getByText('People I follow'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('activity_leaderboard', { p_metric: 'races', p_period: 'month', p_scope: 'following' }));
    expect(await screen.findByText('2 races')).toBeTruthy();
  });

  it('the switch opts out (and in) through the server', async () => {
    mockRpc.mockImplementation(rpcImpl({ opted_in: true, prompted: true }));
    render(<LeaderboardsScreen />);
    const sw = await screen.findByLabelText('Show me on leaderboards');
    fireEvent(sw, 'valueChange', false);
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('set_leaderboard_opt_in', { p_on: false }));
  });

  it('after a saved run, asks once; "Not now" is remembered on the server', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRpc.mockImplementation(rpcImpl({ opted_in: false, prompted: false }));
    render(<Prompt saved />);
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    const buttons = alert.mock.calls[0]![2]!;
    buttons.find((b) => b.text === 'Not now')!.onPress!();
    expect(mockRpc).toHaveBeenCalledWith('dismiss_leaderboard_prompt');
    render(<Prompt saved />);
    await new Promise((r) => setTimeout(r, 10));
    expect(alert).toHaveBeenCalledTimes(1);
  });

  it('never asks someone who already chose, or when no run was just saved', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    mockRpc.mockImplementation(rpcImpl({ opted_in: false, prompted: true }));
    render(<Prompt saved />);
    render(<Prompt saved={false} />);
    await new Promise((r) => setTimeout(r, 10));
    expect(alert).not.toHaveBeenCalled();
  });
});
