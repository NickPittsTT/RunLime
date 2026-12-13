import { fireEvent, render, screen } from '@testing-library/react-native';
import { RaceDayCard } from '@/components/RaceDayCard';
import { markFinisherShared, raceDaySteps, type RaceDay } from '@/lib/raceDay';

const mockRpc = jest.fn();
const mockPush = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (cb: () => void) => useEffect(cb, [cb]), useRouter: () => ({ push: mockPush }) };
});
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const base: RaceDay = {
  event_id: 'e1',
  name: 'Savannah 5K',
  starts_at: '2027-01-24T10:00:00Z',
  timezone: 'America/Port_of_Spain',
  opens_at: '2027-01-24T09:00:00Z',
  closes_at: '2027-01-24T13:00:00Z',
  checked_in: false,
  run_id: null,
  run_counts: false,
};

beforeAll(async () => {
  mockRpc.mockResolvedValue({ data: base, error: null });
  render(<RaceDayCard />); // warm-up render (RN lazy requires)
  await screen.findByText('Savannah 5K');
});
beforeEach(() => jest.clearAllMocks());

describe('race-day home card (6.12)', () => {
  it('steps tick off in order: check in → start run → share', () => {
    expect(raceDaySteps(base, false)).toEqual({ checkIn: 'next', run: 'later', share: 'later' });
    expect(raceDaySteps({ ...base, checked_in: true }, false)).toEqual({ checkIn: 'done', run: 'next', share: 'later' });
    expect(raceDaySteps({ ...base, checked_in: true, run_id: 'r1', run_counts: true }, false)).toEqual({ checkIn: 'done', run: 'done', share: 'next' });
    expect(raceDaySteps({ ...base, checked_in: true, run_id: 'r1', run_counts: true }, true).share).toBe('done');
    expect(raceDaySteps({ ...base, checked_in: true, run_id: 'r1', run_counts: false }, true).share).toBe('next'); // a held run can't be shared yet
  });

  it('no race today: no card', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    render(<RaceDayCard />);
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.queryByTestId('race-day-card')).toBeNull();
  });

  it('before check-in: Check in opens the race page; Start run waits', async () => {
    mockRpc.mockResolvedValue({ data: base, error: null });
    render(<RaceDayCard />);
    fireEvent.press(await screen.findByLabelText('Check in, next step'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/race/[id]', params: { id: 'e1' } });
    expect(screen.getByLabelText('Start run, later').props.accessibilityState).toEqual({ disabled: true });
  });

  it('after a counted run: Share opens the run page; once shared it is ticked', async () => {
    mockRpc.mockResolvedValue({ data: { ...base, checked_in: true, run_id: 'r1', run_counts: true }, error: null });
    render(<RaceDayCard />);
    fireEvent.press(await screen.findByLabelText('Share finisher card, next step'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/runs/[id]', params: { id: 'r1' } });
    await markFinisherShared('e1');
    render(<RaceDayCard />);
    expect(await screen.findByLabelText('Share finisher card, done')).toBeTruthy();
  });

  it('a run waiting for a speed check says so and cannot be shared yet', async () => {
    mockRpc.mockResolvedValue({ data: { ...base, event_id: 'e2', checked_in: true, run_id: 'r2', run_counts: false }, error: null });
    render(<RaceDayCard />);
    expect(await screen.findByText('Your run is waiting for a speed check')).toBeTruthy();
  });
});
