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
  it('shows ranks 1–3 with medals (place in the spoken label), highlights you, says no prizes, and asks the server for the chosen board', async () => {
    mockRpc.mockImplementation(rpcImpl({ opted_in: true, prompted: true }));
    render(<LeaderboardsScreen />);
    expect(await screen.findByText('42.5 km')).toBeTruthy();
    expect(screen.getByTestId('medal-1', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('medal-3', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByLabelText(/^1st, /)).toBeTruthy();
    expect(screen.queryByText('1')).toBeNull();
    expect(screen.getByText('AnaRuns (you)')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByText(/Counts only races you checked in to.*Everyday runs and walks never count/)).toBeTruthy(); // owner rule 2026-12-13-06
    expect(screen.getByText(/no prizes or rewards of value/)).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('activity_leaderboard', { p_metric: 'km', p_period: 'week', p_scope: 'everyone' });
    fireEvent.press(screen.getByText('Races'));
    fireEvent.press(screen.getByText('Month'));
    fireEvent.press(screen.getByText('People I follow'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('activity_leaderboard', { p_metric: 'races', p_period: 'month', p_scope: 'following' }));
    expect(await screen.findByText('2 races')).toBeTruthy();
    expect(screen.getByText(/A check-in alone doesn’t count/)).toBeTruthy();
  });

  it('6.26: no own-rank row unless opted in', async () => {
    mockRpc.mockImplementation(rpcImpl({ opted_in: false, prompted: true }));
    render(<LeaderboardsScreen />);
    expect(await screen.findByText('42.5 km')).toBeTruthy();
    expect(screen.queryByTestId('board-me')).toBeNull();
    expect(screen.queryByText('AnaRuns (you)')).toBeNull();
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

describe('club leaderboards (6.4)', () => {
  it('switches to clubs: members counted, your club marked, per-member basis, members per race', async () => {
    mockRpc.mockImplementation(async (fn: string, args?: Record<string, unknown>) => {
      if (fn === 'club_leaderboard')
        return {
          data: [
            { rank: 1, club_id: 'k1', club_name: 'Harriers', value: args?.p_basis === 'per_member' ? 12.5 : 125, members: 10, is_mine: false },
            { rank: 2, club_id: 'k2', club_name: 'Lime Striders', value: 80, members: 6, is_mine: true },
          ],
          error: null,
        };
      return rpcImpl({ opted_in: true, prompted: true })(fn, args);
    });
    render(<LeaderboardsScreen />);
    await screen.findByText('Ben');
    fireEvent.press(screen.getByText('Clubs'));
    expect(await screen.findByText('Lime Striders (your club)')).toBeTruthy();
    expect(screen.getByText('10 members counted')).toBeTruthy();
    expect(screen.getByText('125.0 km')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('club_leaderboard', { p_metric: 'km', p_period: 'month', p_basis: 'total', p_kind: 'club' });
    fireEvent.press(screen.getByText('Per member'));
    expect(await screen.findByText('12.5 km')).toBeTruthy();
    fireEvent.press(screen.getByText('Members per race'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('club_leaderboard', { p_metric: 'turnout', p_period: 'month', p_basis: 'per_member', p_kind: 'club' }));
    expect(screen.queryByText('Per member')).toBeNull();
  });

  it('6.22: workplace teams have their own board, with their own wording', async () => {
    mockRpc.mockImplementation(async (fn: string, args?: Record<string, unknown>) => {
      if (fn === 'club_leaderboard')
        return {
          data: args?.p_kind === 'team' ? [{ rank: 1, club_id: 't1', club_name: 'Bank Runners', value: 42, members: 6, is_mine: true }] : [],
          error: null,
        };
      return rpcImpl({ opted_in: true, prompted: true })(fn, args);
    });
    render(<LeaderboardsScreen />);
    await screen.findByText('Ben');
    fireEvent.press(screen.getByText('Clubs'));
    fireEvent.press(await screen.findByText('Workplace teams'));
    expect(await screen.findByText('Bank Runners (your team)')).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('club_leaderboard', { p_metric: 'km', p_period: 'month', p_basis: 'total', p_kind: 'team' });
    expect(screen.getByText(/Counts every approved team member/)).toBeTruthy();
  });
});
