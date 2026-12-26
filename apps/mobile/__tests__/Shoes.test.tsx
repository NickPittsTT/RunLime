import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ShoesScreen from '../app/(app)/shoes';
import { RunShoePicker } from '@/components/RunShoePicker';

const mockRpc = jest.fn();
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual('react');
  return { useFocusEffect: (cb: () => void) => useEffect(cb, [cb]) };
});
jest.mock('@/lib/supabase', () => ({ supabase: { rpc: (...a: unknown[]) => mockRpc(...a) } }));

const blue = { id: 's1', name: 'Blue trainers', is_default: true, start_km: 120, reminder_km: 600, retired: false, km: 612.4, runs: 50 };
const flats = { id: 's2', name: 'Race flats', is_default: false, start_km: 0, reminder_km: 300, retired: false, km: 42, runs: 4 };
const old = { id: 's3', name: 'Old pair', is_default: false, start_km: 0, reminder_km: 600, retired: true, km: 700, runs: 70 };

function rpcWith(shoes: unknown[]) {
  mockRpc.mockImplementation((fn: string) => Promise.resolve(fn === 'my_shoes' ? { data: shoes, error: null } : { data: null, error: null }));
}

beforeAll(async () => {
  rpcWith([]);
  render(<ShoesScreen />); // warm-up render (RN lazy requires)
  await screen.findByText('No shoes yet.');
});
beforeEach(() => jest.clearAllMocks());

describe('shoe mileage (6.17)', () => {
  it('lists pairs with km and runs; the default is marked; a worn pair gets the reminder; retired pairs sit apart', async () => {
    rpcWith([blue, flats, old]);
    render(<ShoesScreen />);
    expect(await screen.findByText('Blue trainers (default)')).toBeTruthy();
    expect(screen.getByText('612.4 km · 50 runs')).toBeTruthy();
    expect(screen.getByText(/passed 600 km/)).toBeTruthy();
    expect(screen.queryByText(/passed 300 km/)).toBeNull();
    expect(screen.queryByText('Old pair')).toBeNull(); // folded
    fireEvent.press(screen.getByRole('button', { name: 'Retired shoes, 1 pair' }));
    expect(screen.getByText('Old pair')).toBeTruthy();
    expect(screen.getAllByText(/passed/)).toHaveLength(1); // a retired pair never nags
  });

  it('only retired pairs: their list starts open, and can be folded', async () => {
    rpcWith([old]);
    render(<ShoesScreen />);
    expect(await screen.findByText('Old pair')).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Retired shoes, 1 pair' }));
    expect(screen.queryByText('Old pair')).toBeNull();
  });

  it('adds a pair: empty reminder means the 600 km setting; bad numbers are caught before sending', async () => {
    rpcWith([]);
    render(<ShoesScreen />);
    fireEvent.press(await screen.findByText('Add shoes'));
    fireEvent.changeText(screen.getByTestId('shoe-name'), 'New pair');
    fireEvent.changeText(screen.getByTestId('shoe-reminder'), '20');
    fireEvent.press(screen.getByText('Save'));
    expect(screen.getByText(/reminder 50 to 5000 km/)).toBeTruthy();
    expect(mockRpc).not.toHaveBeenCalledWith('save_shoe', expect.anything());
    fireEvent.changeText(screen.getByTestId('shoe-reminder'), '');
    fireEvent.press(screen.getByText('Save'));
    await waitFor(() =>
      expect(mockRpc).toHaveBeenCalledWith('save_shoe', { p_id: null, p_name: 'New pair', p_start_km: 0, p_reminder_km: null, p_default: true, p_retired: false }),
    );
  });

  it('retire and make default go through save_shoe', async () => {
    rpcWith([blue, flats]);
    render(<ShoesScreen />);
    await screen.findByText('Race flats');
    fireEvent.press(screen.getByText('Make default'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('save_shoe', expect.objectContaining({ p_id: 's2', p_default: true, p_retired: false })));
    fireEvent.press(screen.getAllByText('Retire')[0]!);
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('save_shoe', expect.objectContaining({ p_id: 's1', p_default: false, p_retired: true })));
  });

  it('run page: pick the pair for a run; hidden until the runner has shoes', async () => {
    rpcWith([blue, flats, old]);
    render(<RunShoePicker runId="r1" shoeId="s1" />);
    expect(await screen.findByText('Shoes')).toBeTruthy();
    expect(screen.queryByText('Old pair')).toBeNull(); // retired pairs aren't offered
    fireEvent.press(screen.getByText('Race flats'));
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('set_run_shoe', { p_run: 'r1', p_shoe: 's2' }));
    rpcWith([]);
    render(<RunShoePicker runId="r2" shoeId={null} />);
    await waitFor(() => expect(mockRpc).toHaveBeenCalledWith('my_shoes'));
    expect(screen.queryByTestId('run-shoes')).toBeNull();
  });
});
