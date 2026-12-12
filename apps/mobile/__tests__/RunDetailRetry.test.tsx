import { act, render, screen } from '@testing-library/react-native';

// Checkin-run emulator check, 12 Dec: the upload reply timed out on the phone after the server had saved the run, and
// the page kept saying "Saved on this phone" with no retry. While a run is waiting, the page retries every RETRY_MS.
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'r1', saved: '1' }),
  Stack: { Screen: () => null },
}));
jest.mock('@/components/RaceMap', () => ({ RaceMap: () => null }));
jest.mock('expo-file-system', () => ({ File: jest.fn(), Paths: { cache: '/tmp' } }));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
const run = { id: 'r1', started_at: '2026-11-01T10:00:00Z', ended_at: '2026-11-01T10:05:00Z', distance_m: 1000, moving_seconds: 235, elapsed_seconds: 258, avg_pace_sec_per_km: 235, splits: [235], steps: null, calories_est: 58, calories_basis: 'general', route_polyline: '', point_count: 99, event_id: null };
let mockSynced = false;
let mockTries = 0;
jest.mock('@/lib/runDb', () => ({ localRuns: () => [{ ...run, synced: mockSynced }] }));
jest.mock('@/lib/runSync', () => ({
  // First try: timed out (nothing marked). Second try: the idempotent upload succeeds.
  syncRuns: async () => {
    mockTries++;
    if (mockTries >= 2) mockSynced = true;
  },
  // The server list doesn't have it yet on the first try (reply lost, server still saving).
  loadRuns: async () => ({ runs: mockSynced ? [{ ...run, synced: true, raceName: null }] : [], offline: false }),
  deleteRun: jest.fn(),
}));

// eslint-disable-next-line import/first
import RunDetail, { RETRY_MS } from '../app/(app)/runs/[id]';

describe('run detail: a run still waiting to upload', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('retries while the page is open and then shows "Saved."', async () => {
    render(<RunDetail />);
    await act(async () => undefined);
    expect(screen.getByText(/Saved on this phone/)).toBeTruthy();
    expect(mockTries).toBe(1);
    await act(async () => {
      jest.advanceTimersByTime(RETRY_MS);
    });
    await act(async () => undefined);
    expect(mockTries).toBe(2);
    expect(screen.getByText('Saved.')).toBeTruthy();
    // No more retries once it's uploaded.
    await act(async () => {
      jest.advanceTimersByTime(RETRY_MS * 3);
    });
    expect(mockTries).toBe(2);
  });
});
