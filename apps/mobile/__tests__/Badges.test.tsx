import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { BadgesSection } from '@/components/BadgesSection';

const mockRpc = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const progress = { counted_runs: 3, counted_km: 18.4, check_ins: 2, admin_confirmed_check_ins: 1, road_regular_runs: 10, century_km: 100, race_regular_checkins: 10, long_run_km: 21.1 };

beforeAll(async () => {
  mockRpc.mockResolvedValue({ data: { visible: true, hidden: false, badges: [], progress }, error: null });
  render(<BadgesSection userId="me" isMe />); // warm-up render (RN lazy requires)
  await screen.findByText('Badges');
});
beforeEach(() => jest.clearAllMocks());

describe('badges (6.9)', () => {
  it('your own: all five in text, earned ticked, how to earn from settings, progress with admin-confirmed labelled, no value', async () => {
    mockRpc.mockResolvedValue({ data: { visible: true, hidden: false, badges: [{ badge: 'first_stride', awarded_at: '2026-12-01T10:00:00Z' }], progress }, error: null });
    render(<BadgesSection userId="me" isMe />);
    expect(await screen.findByText('First Stride')).toBeTruthy();
    expect(screen.getByLabelText('First Stride, earned')).toBeTruthy();
    expect(screen.getByLabelText('Century Club, not earned yet')).toBeTruthy();
    // 6.26: approved art, earned vs locked; names stay real text (asserted above)
    expect(screen.getByTestId('badge-art-first_stride', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByTestId('badge-art-century_club-locked', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('badges-empty', { includeHiddenElements: true })).toBeNull();
    // Owner rule 2026-12-13-06: badges count races only.
    expect(screen.getByText('100 km run at races')).toBeTruthy();
    expect(screen.getByText('One race of 21.1 km or more')).toBeTruthy();
    expect(screen.getByText(/Everyday runs and walks stay in your own stats/)).toBeTruthy();
    expect(screen.getByText(/2 race check-ins \(1 confirmed by an admin\)/)).toBeTruthy();
    expect(screen.getByText(/no prizes, value or rewards/)).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('user_badges_for', { p_user: 'me' });
  });

  it('you can hide them', async () => {
    mockRpc.mockResolvedValue({ data: { visible: true, hidden: false, badges: [], progress }, error: null });
    render(<BadgesSection userId="me" isMe />);
    fireEvent(await screen.findByLabelText('Hide my badges from others'), 'valueChange', true);
    expect(screen.getByTestId('badges-empty', { includeHiddenElements: true })).toBeTruthy(); // 6.26 empty-state art when none earned yet
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('set_badges_hidden', { p_hidden: true }));
  });

  it('someone else: only earned badges, no progress; nothing when not visible', async () => {
    mockRpc.mockResolvedValue({ data: { visible: true, hidden: null, badges: [{ badge: 'race_regular', awarded_at: '2026-12-01T10:00:00Z' }], progress: null }, error: null });
    const { unmount } = render(<BadgesSection userId="ben" isMe={false} />);
    expect(await screen.findByText('Race Regular')).toBeTruthy();
    expect(screen.getByTestId('badge-art-race_regular', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('badges-empty', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByText('First Stride')).toBeNull();
    expect(screen.queryByText(/So far/)).toBeNull();
    unmount();
    mockRpc.mockResolvedValue({ data: { visible: false, badges: [] }, error: null });
    render(<BadgesSection userId="cat" isMe={false} />);
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('user_badges_for', { p_user: 'cat' }));
    expect(screen.queryByText('Badges')).toBeNull();
  });
});
