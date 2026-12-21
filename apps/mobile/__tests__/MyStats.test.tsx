import { render, screen } from '@testing-library/react-native';
import { MyStats } from '@/components/MyStats';
import { Avatar } from '@/components/Avatar';
import { ProfileHeader } from '@/components/ProfileHeader';
import type { RunItem } from '@/lib/runSync';

jest.mock('@/lib/profilePhoto', () => ({ usePhotoUri: () => null }));

const run = (id: string, km: number, splits: number[], speedStatus: RunItem['speedStatus']): RunItem =>
  ({ id, started_at: '2026-12-10T06:00:00Z', ended_at: null, distance_m: km * 1000, moving_seconds: km * 330, elapsed_seconds: km * 340, avg_pace_sec_per_km: 330, splits, steps: null, calories_est: null, calories_basis: null, route_polyline: '', route_times_s: null, point_count: 0, event_id: null, synced: true, raceName: null, speedStatus }) as unknown as RunItem;

beforeAll(async () => {
  render(<MyStats runs={[]} racesAttended={0} />); // warm-up render (RN lazy requires)
  await screen.findByText('My stats');
});

describe('My Stats (6.26)', () => {
  it('shows distance, runs, races and Tracked personal bests from counted runs only, each with its icon and a text label', () => {
    render(<MyStats runs={[run('a', 5, [300, 300, 300, 300, 300], 'counted'), run('b', 5, [200, 200, 200, 200, 200], 'review')]} racesAttended={2} />);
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
    render(<MyStats runs={[run('a', 5, [300, 300, 300, 300, 300], 'counted'), walk]} racesAttended={0} />);
    expect(screen.getByLabelText('Total distance: 10.0 km')).toBeTruthy();
    expect(screen.getByLabelText('Runs recorded: 1')).toBeTruthy();
    expect(screen.getByLabelText('Walks recorded: 1')).toBeTruthy();
    expect(screen.getByText(/25:00/)).toBeTruthy();
    expect(screen.queryByText(/8:20/)).toBeNull();
  });

  it('no personal bests yet says so', () => {
    render(<MyStats runs={[run('a', 3, [300, 300, 300], 'excluded')]} racesAttended={0} />);
    expect(screen.getByText(/None yet/)).toBeTruthy();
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
