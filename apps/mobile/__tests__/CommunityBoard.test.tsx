import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { CommunityBoard } from '@/components/CommunityBoard';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    rpc: (...a: unknown[]) => mockRpc(...a),
    from: () => ({ select: async () => ({ data: [{ key: 'community.disclaimer', value: 'Self-recorded, not verified. Contact the organiser for official times.' }], error: null }) }),
  },
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
const mockBlock = jest.fn(async (_id: string) => undefined);
jest.mock('@/lib/social', () => ({ blockUser: (id: string) => mockBlock(id) }));

const row = (over: object) => ({ id: 't1', user_id: 'u1', name: 'Ben', distance_km: 5, source: 'typed', time_seconds: 1500, pace_sec_per_km: 300, is_mine: false, status: null, ...over });
const opts = (over: object = {}) => ({ checked_in: true, open: true, distances: [{ km: 5, label: '5K' }, { km: 10, label: '10K' }], runs: [], ...over });

function answer(board: unknown[], options: unknown) {
  mockRpc.mockImplementation(async (fn: string) => {
    if (fn === 'community_board') return { data: board, error: null };
    if (fn === 'my_community_share_options') return { data: options, error: null };
    return { data: 'id', error: null };
  });
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe('community times (Phase 6.2)', () => {
  it('shows the disclaimer, ranks counted times with Tracked/Typed in labels, and no prizes', async () => {
    answer([row({ id: 'a', name: 'Ana', source: 'tracked', time_seconds: 1400, pace_sec_per_km: 280 }), row({})], opts());
    render(<CommunityBoard eventId="e1" startsAt="2020-01-01T10:00:00Z" />);
    expect(await screen.findByText('Self-recorded, not verified. Contact the organiser for official times.')).toBeTruthy();
    expect(screen.getByText('No prizes. Only runners who checked in at the race can share a time.')).toBeTruthy();
    expect(screen.getByText('1.')).toBeTruthy();
    expect(screen.getByText('23:20 · 4:40 /km · Tracked')).toBeTruthy();
    expect(screen.getByText('25:00 · 5:00 /km · Typed in')).toBeTruthy();
  });

  it('nothing before the race starts', () => {
    answer([], opts());
    render(<CommunityBoard eventId="e1" startsAt="2099-01-01T10:00:00Z" />);
    expect(screen.queryByTestId('community-board')).toBeNull();
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it('typed-in time: checks the format, then shares for the chosen distance', async () => {
    answer([], opts());
    render(<CommunityBoard eventId="e1" startsAt="2020-01-01T10:00:00Z" />);
    fireEvent.press(await screen.findByRole('button', { name: 'Share my time' }));
    expect(await screen.findByText(/Enter your time as minutes:seconds/)).toBeTruthy();
    fireEvent.changeText(screen.getByLabelText(/Your time/), '24:10');
    fireEvent.press(screen.getByRole('button', { name: 'Share my time' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('share_community_time', { p_event: 'e1', p_distance_km: 5, p_source: 'typed', p_run: null, p_time_seconds: 1450 }));
    expect(await screen.findByText('Shared. You can withdraw it at any time.')).toBeTruthy();
  });

  it('a linked run is offered as a tracked time', async () => {
    answer([], opts({ runs: [{ id: 'r9', started_at: '2031-05-01T10:00:00Z', distance_m: 5080, moving_seconds: 1520 }] }));
    render(<CommunityBoard eventId="e1" startsAt="2020-01-01T10:00:00Z" />);
    expect(await screen.findByLabelText('5.08 km · 25:20')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Share my time' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('share_community_time', expect.objectContaining({ p_source: 'tracked', p_run: 'r9', p_time_seconds: null })));
  });

  it('own time waiting for review: explains it is hidden from others; withdraw asks first', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.text === 'Withdraw')?.onPress?.());
    answer([row({ id: 'm1', name: 'Me', is_mine: true, status: 'review' })], opts());
    render(<CommunityBoard eventId="e1" startsAt="2020-01-01T10:00:00Z" />);
    expect(await screen.findByText(/only you can see it until a RunLime admin approves it/)).toBeTruthy();
    expect(screen.getByText('Replace your 5 km time')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Withdraw my time' }));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('withdraw_community_time', { p_id: 'm1' }));
  });

  it("someone else's time: report it (as their profile, with the time as reference) or block them", async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.find((b) => b.text === 'Report this time')?.onPress?.());
    answer([row({})], opts({ checked_in: false }));
    render(<CommunityBoard eventId="e1" startsAt="2020-01-01T10:00:00Z" />);
    expect(await screen.findByText('Check in at the race to share your time here.')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: "More options for Ben's time" }));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/report', params: { kind: 'profile', userId: 'u1', ref: 'community_time:t1', name: "Ben's community time" } });
    alert.mockImplementation((_t, _m, buttons) => (buttons?.find((b) => b.text === 'Block Ben' || b.text === 'Block')?.onPress?.()));
    fireEvent.press(screen.getByRole('button', { name: "More options for Ben's time" }));
    await waitFor(() => expect(mockBlock).toHaveBeenCalledWith('u1'));
  });
});
