import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import RunHistory from '../app/(app)/runs/index';
import RunDetail from '../app/(app)/runs/[id]';

// IR13-10 and IR13-11 (independent review, 26 Dec 2026): My Stats never shows a number that is not known, and a GPX file has the
// Trinidad and Tobago date. The real screens and loaders run here; only the server's answers are made up.
jest.mock('expo-sqlite', () => jest.requireActual('../test-utils/nodeSqlite'));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'aaaaaaaa-1' }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
  Stack: { Screen: () => null },
}));
jest.mock('@/components/RaceMap', () => ({ RaceMap: () => null }));
jest.mock('@/components/FinisherCard', () => ({ FinisherCard: () => null }));
jest.mock('@/components/RunShoePicker', () => ({ RunShoePicker: () => null }));
jest.mock('@/lib/leaderboardPrompt', () => ({ useLeaderboardPrompt: () => undefined }));
const mockFiles: { name: string; text: string }[] = [];
jest.mock('@/lib/exportFile', () => ({ exportFile: (name: string) => ({ write: (text: string) => mockFiles.push({ name, text }) }), shareAndDrop: async () => undefined }));
type Reply = { data: unknown; error: unknown };
const failed: Reply = { data: null, error: { message: 'boom' } };
let mockReplies: Record<string, Reply>;
let mockRuns: Reply;
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: null } }) },
    rpc: async (fn: string) => mockReplies[fn],
    from: () => ({ select: () => ({ order: () => ({ limit: async () => mockRuns }) }) }),
  },
}));
const row = (started_at = '2026-12-10T10:00:00Z') => ({
  id: 'aaaaaaaa-1', started_at, ended_at: started_at, distance_m: 5000, moving_seconds: 1500, elapsed_seconds: 1600, avg_pace_sec_per_km: 300, splits: [], steps: null, calories_est: null, calories_basis: null,
  route_polyline: '_ibE~ps|U_ulLnnqC', route_times_s: [0, 600], point_count: 2, event_id: null, check_in_id: null, speed_status: 'counted',
});
const stats = (races_attended: number) => ({ data: { runs: 640, walks: 0, distance_m: 3_200_000, moving_seconds: 960_000, races_attended, on_server: [], pbs: [] }, error: null });
const totals = (races_attended: number) => ({ data: { runs: 640, distance_m: 3_200_000, moving_seconds: 960_000, races_attended, per_race: [] }, error: null });
beforeEach(() => { mockRuns = { data: [row()], error: null }; mockReplies = { my_run_stats: stats(7), my_run_totals: totals(7) }; mockFiles.length = 0; });
const open = async () => { render(<RunHistory />); await screen.findByTestId('my-stats', {}, { timeout: 30_000 }); };

it('both answers: the count', async () => {
  await open();
  expect(screen.getByLabelText('Races attended: 7')).toBeTruthy();
}, 60_000);
it('the totals fail: the count of the statistics', async () => {
  mockReplies.my_run_totals = failed;
  await open();
  expect(screen.getByLabelText('Races attended: 7')).toBeTruthy();
  expect(screen.getByLabelText('Runs recorded: 640')).toBeTruthy();
});
it('the statistics fail: the count of the totals; the listed runs are not called all runs, nor runs on this phone', async () => {
  mockReplies.my_run_stats = failed;
  await open();
  expect(screen.getByLabelText('Races attended: 7')).toBeTruthy();
  expect(screen.queryByTestId('stat-offline')).toBeNull();
  expect(screen.getByTestId('stat-listed')).toHaveTextContent(/could not be loaded.*listed below/);
});
it('both fail, or there is no connection: not known, never 0', async () => {
  mockReplies = { my_run_stats: failed, my_run_totals: failed };
  await open();
  expect(screen.getByLabelText('Races attended: Not available')).toBeTruthy();
  expect(screen.queryByLabelText('Races attended: 0')).toBeNull();
});
it('really none: 0', async () => {
  mockReplies = { my_run_stats: stats(0), my_run_totals: failed };
  await open();
  expect(screen.getByLabelText('Races attended: 0')).toBeTruthy();
});

it.each([['2026-12-10T23:59:00Z', '2026-12-10'], ['2026-12-11T00:00:00Z', '2026-12-10'], ['2026-12-11T03:59:00Z', '2026-12-10'], ['2026-12-11T04:00:00Z', '2026-12-11']])('GPX of a run started at %s: %s in the name and the file; the times inside stay UTC', async (started, date) => {
  mockRuns = { data: [row(started)], error: null };
  render(<RunDetail />);
  fireEvent.press(await screen.findByRole('button', { name: 'Export GPX' }));
  await act(async () => undefined);
  await waitFor(() => expect(mockFiles).toHaveLength(1));
  expect(mockFiles[0]!.name).toBe(`runlime-run-${date}-aaaaaaaa.gpx`);
  expect(mockFiles[0]!.text).toContain(`<name>RunLime run ${date}</name>`);
  expect(mockFiles[0]!.text).toContain(`<time>${new Date(started).toISOString()}</time>`);
});
