import { render, screen } from '@testing-library/react-native';
import { MyStats } from '@/components/MyStats';
import { Avatar } from '@/components/Avatar';
import { ProfileHeader } from '@/components/ProfileHeader';
import { mergeStats, statsOf, type RunItem } from '@/lib/runSync';

jest.mock('@/lib/profilePhoto', () => ({ usePhotoUri: () => null }));

const run = (id: string, km: number, splits: number[], speedStatus: RunItem['speedStatus']): RunItem =>
  ({ id, started_at: '2026-12-10T06:00:00Z', ended_at: null, distance_m: km * 1000, moving_seconds: km * 330, elapsed_seconds: km * 340, avg_pace_sec_per_km: 330, splits, steps: null, calories_est: null, calories_basis: null, route_polyline: '', route_times_s: null, point_count: 0, event_id: null, synced: true, raceName: null, speedStatus }) as unknown as RunItem;

beforeAll(async () => {
  render(<MyStats stats={statsOf([], true)} racesAttended={0} />); // warm-up render (RN lazy requires)
  await screen.findByText('My stats');
});

describe('My Stats (6.26)', () => {
  it('shows distance, runs, races and Tracked personal bests from counted runs only, each with its icon and a text label', () => {
    render(<MyStats stats={statsOf([run('a', 5, [300, 300, 300, 300, 300], 'counted'), run('b', 5, [200, 200, 200, 200, 200], 'review')], true)} racesAttended={2} />);
    expect(screen.getByLabelText('Total distance: 10.0 km')).toBeTruthy();
    expect(screen.getByLabelText('Runs recorded: 2')).toBeTruthy();
    expect(screen.getByLabelText('Races attended: 2')).toBeTruthy();
    expect(screen.getByText('Tracked')).toBeTruthy();
    expect(screen.getByText('Fastest 5 km')).toBeTruthy();
    expect(screen.getByText(/25:00/)).toBeTruthy(); // the review run's 16:40 never counts
    expect(screen.queryByText(/16:40/)).toBeNull();
    expect(screen.getByText(/typed-in times never count/)).toBeTruthy();
    for (const s of ['total-distance', 'runs-recorded', 'races-attended', 'personal-bests']) expect(screen.getByTestId(`graphic-icons/${s}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('6.28: walks count in distance and as walks, never as runs or personal bests', () => {
    const walk = { ...run('w', 5, [100, 100, 100, 100, 100], 'counted'), activity_type: 'walk' } as RunItem;
    render(<MyStats stats={statsOf([run('a', 5, [300, 300, 300, 300, 300], 'counted'), walk], true)} racesAttended={0} />);
    expect(screen.getByLabelText('Total distance: 10.0 km')).toBeTruthy();
    expect(screen.getByLabelText('Runs recorded: 1')).toBeTruthy();
    expect(screen.getByLabelText('Walks recorded: 1')).toBeTruthy();
    expect(screen.getByText(/25:00/)).toBeTruthy();
    expect(screen.queryByText(/8:20/)).toBeNull();
  });

  it('no personal bests yet says so', () => {
    render(<MyStats stats={statsOf([run('a', 3, [300, 300, 300], 'excluded')], true)} racesAttended={0} />);
    expect(screen.getByText(/None yet/)).toBeTruthy();
  });
});

describe('IR-06: My Stats over the full history (owner message 2026-12-21-15)', () => {
  const server = (n: number, over: Partial<Parameters<typeof mergeStats>[0]> = {}) => ({
    runs: n, walks: 0, distance_m: n * 1000, moving_seconds: n * 300, races_attended: 0, on_server: [], pbs: [], ...over,
  });
  const pending = (id: string, km = 1, activity_type: 'run' | 'walk' = 'run') => ({ id, distance_m: km * 1000, moving_seconds: km * 300, activity_type });

  it.each([499, 500, 501, 1000])('%i runs on the server are all in the totals', (n) => {
    const s = mergeStats(server(n), []);
    expect(s.runs).toBe(n);
    expect(s.distance_m).toBe(n * 1000);
  });

  it('pending runs on this phone are added; one the server already saved is not counted twice; duplicate ids once', () => {
    const s = mergeStats(server(500, { on_server: ['p1'] }), [pending('p1'), pending('p2', 5), pending('p2', 5), pending('w1', 2, 'walk')]);
    expect(s.runs).toBe(501);
    expect(s.walks).toBe(1);
    expect(s.distance_m).toBe(500_000 + 5000 + 2000);
    expect(s.moving_seconds).toBe(150_000 + 1500 + 600);
  });

  it('replacement phone: 501 runs on the server, oldest best 4:00 → 501 km and a 4:00 best (pending runs never set a best)', () => {
    const s = mergeStats(server(501, { pbs: [{ km: 1, seconds: 240, run_id: 'old', started_at: '2025-01-01T06:00:00Z' }] }), []);
    expect(mergeStats(server(0), [pending('fast', 1)]).pbs).toEqual([]); // a waiting run has not passed the speed checks
    render(<MyStats stats={s} racesAttended={0} />);
    expect(screen.getByLabelText('Total distance: 501.0 km')).toBeTruthy();
    expect(screen.getByLabelText('Fastest 1 km, tracked: 4:00')).toBeTruthy();
    expect(screen.queryByTestId('stat-offline')).toBeNull();
  });

  it('offline: the numbers come from the runs on this phone and the screen says so', () => {
    render(<MyStats stats={statsOf([run('a', 5, [300, 300, 300, 300, 300], 'counted')])} racesAttended={0} />);
    expect(screen.getByTestId('stat-offline')).toBeTruthy();
  });
});

describe('initials avatar and profile header (6.26; owner messages 2026-12-14-04, 2026-12-19-01)', () => {
  it('initials are real text on the approved background', () => {
    render(<Avatar name="Ana Mohammed" />);
    expect(screen.getByText('AM')).toBeTruthy();
    expect(screen.getByTestId('graphic-avatar/initials-background', { includeHiddenElements: true })).toBeTruthy();
  });
  it('the profile banner is labelled "RunLime, Run, Discover, Belong", with the tagline as native text (2026-12-21-13)', () => {
    render(<ProfileHeader />);
    expect(screen.getByLabelText('RunLime, Run, Discover, Belong')).toBeTruthy();
    expect(screen.queryByTestId('graphic-header/landscape', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('Run • Discover • Belong')).toBeTruthy();
  });
});
