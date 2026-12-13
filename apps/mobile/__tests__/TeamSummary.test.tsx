import { render, screen } from '@testing-library/react-native';
import { TeamSummary } from '@/components/TeamSummary';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

beforeAll(async () => {
  mockRpc.mockResolvedValue({ data: { members: 2, min_members: 5, months: null, races: null }, error: null });
  render(<TeamSummary teamId="t1" />); // warm-up render (RN lazy requires)
  await screen.findByTestId('team-summary-hidden');
});

describe('workplace team totals (6.22)', () => {
  it('per month and per race, from members on leaderboards', async () => {
    mockRpc.mockResolvedValue({
      data: {
        members: 6,
        min_members: 5,
        months: [{ month: '2026-12', km: 120.5, runs: 18, races: 4 }],
        races: [{ event_id: 'e1', name: 'Savannah 5K', starts_at: '2026-12-06T10:00:00Z', timezone: 'America/Port_of_Spain', members: 4 }],
      },
      error: null,
    });
    render(<TeamSummary teamId="t1" />);
    expect(await screen.findByText('December 2026')).toBeTruthy();
    expect(screen.getByText('120.5 km · 18 runs · 4 race check-ins')).toBeTruthy();
    expect(screen.getByText('4 checked in')).toBeTruthy();
    expect(screen.getByText(/no prizes or rewards of value/)).toBeTruthy();
    expect(mockRpc).toHaveBeenCalledWith('team_summary', { p_team: 't1' });
  });
  it('a small team keeps its totals hidden', async () => {
    mockRpc.mockResolvedValue({ data: { members: 2, min_members: 5, months: null, races: null }, error: null });
    render(<TeamSummary teamId="t2" />);
    expect(await screen.findByText(/Team totals show once 5 members are on leaderboards \(now 2\)/)).toBeTruthy();
  });
});
