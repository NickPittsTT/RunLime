import { act, fireEvent, render, screen } from '@testing-library/react-native';

// IR-02 (owner message 2026-12-21-15): a run the server refused shows "Needs attention" with the reason and a
// "Try again" button on its page; it is not retried on its own and never blocks other uploads.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'r1' }),
  Stack: { Screen: () => null },
}));
jest.mock('@/components/RaceMap', () => ({ RaceMap: () => null }));
jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: '/tmp' } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
const run = { id: 'r1', started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T10:05:00Z', distance_m: 1000, moving_seconds: 235, elapsed_seconds: 258, avg_pace_sec_per_km: 235, splits: [235], steps: null, calories_est: 58, calories_basis: 'general', route_polyline: '', point_count: 99, event_id: null };
let mockAttention: string | null = 'Run duration is not valid';
let mockPhoneOnly = false;
const mockKeep = jest.fn((_id: string, on: boolean) => void (mockPhoneOnly = on));
let mockSynced = false;
const mockSync = jest.fn(async () => undefined);
const mockRetry = jest.fn(async (_id: string) => {
  mockAttention = null;
  mockSynced = true;
  return { uploaded: 1, waiting: 0, attention: 0 };
});
jest.mock('@/lib/runDb', () => ({ localRuns: () => [{ ...run, synced: mockSynced, attention: mockAttention, phone_only: mockPhoneOnly }], markPhoneOnly: (id: string, on: boolean) => mockKeep(id, on) }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/runSync', () => ({
  plainReason: jest.requireActual('@/lib/runSync').plainReason,
  syncRuns: () => mockSync(),
  retryRun: (id: string) => mockRetry(id),
  loadRuns: async () => ({ runs: mockSynced ? [{ ...run, synced: true, attention: null, raceName: null }] : [], offline: false }),
  deleteRun: jest.fn(),
}));

// eslint-disable-next-line import/first
import RunDetail, { RETRY_MS } from '../app/(app)/runs/[id]';

describe('MR7-10: "Keep on phone only"', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.useRealTimers();
    mockPhoneOnly = false;
  });
  it('stops the reminder, keeps the run here, and "Try uploading again" is still possible', async () => {
    render(<RunDetail />);
    await act(async () => undefined);
    expect(screen.queryByText(/not valid/)).toBeNull(); // the server's own wording is never shown
    fireEvent.press(screen.getByTestId('run-keep-local'));
    await act(async () => undefined);
    expect(mockKeep).toHaveBeenCalledWith('r1', true);
    expect(screen.queryByTestId('run-attention')).toBeNull();
    expect(screen.getByTestId('run-phone-only')).toHaveTextContent(/Kept on this phone only/);
    const passes = mockSync.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(RETRY_MS * 3);
    });
    expect(mockSync.mock.calls.length).toBe(passes);
    expect(screen.getByText('Try uploading again')).toBeTruthy();
  });
});

describe('IR-02: run page for a run the server refused', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('shows "Needs attention" with the reason, does not retry on its own, and "Try again" sends it once', async () => {
    render(<RunDetail />);
    await act(async () => undefined);
    expect(screen.getByTestId('run-attention')).toBeTruthy();
    expect(screen.getByText(/Needs attention: .*Its moving time does not fit between its start and finish times/)).toBeTruthy();
    const passes = mockSync.mock.calls.length;
    await act(async () => {
      jest.advanceTimersByTime(RETRY_MS * 3);
    });
    expect(mockSync.mock.calls.length).toBe(passes); // no automatic retry loop for a refused run
    fireEvent.press(screen.getByTestId('run-attention-retry'));
    await act(async () => undefined);
    await act(async () => undefined);
    expect(mockRetry).toHaveBeenCalledTimes(1);
    expect(mockRetry).toHaveBeenCalledWith('r1');
    expect(screen.queryByTestId('run-attention')).toBeNull();
  });
});
