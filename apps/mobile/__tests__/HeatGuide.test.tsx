import { fireEvent, render, screen } from '@testing-library/react-native';
import HeatGuideScreen from '../app/(app)/heat-guide';

let mockEnabled: unknown = true;
jest.mock('@/lib/settings', () => ({
  readPublicSetting: async (k: string, f: unknown) => (k === 'heat_guide.enabled' ? mockEnabled : f),
}));
const mockNearMe = jest.fn();
jest.mock('@/lib/location', () => ({ getNearMe: () => mockNearMe() }));

const reply = (temp: number, dew: number) => ({ current: { time: '2026-12-14T06:00', temperature_2m: temp, relative_humidity_2m: 84, dew_point_2m: dew } });
const mockFetch = jest.fn();
beforeEach(() => {
  mockEnabled = true;
  mockFetch.mockReset();
  mockFetch.mockResolvedValue({ ok: true, json: async () => reply(28, 23) });
  (global as unknown as { fetch: typeof mockFetch }).fetch = mockFetch;
  mockNearMe.mockReset();
});

beforeAll(async () => {
  (global as unknown as { fetch: typeof mockFetch }).fetch = mockFetch;
  mockFetch.mockResolvedValue({ ok: true, json: async () => reply(28, 23) });
  const { unmount } = render(<HeatGuideScreen />); // warm-up render (RN lazy requires)
  await screen.findByTestId('heat-guide');
  unmount();
});

describe('heat guide (6.15)', () => {
  it('shows the weather, how much slower to run, a hydration reminder and the not-medical-advice line; sends only a town centre', async () => {
    render(<HeatGuideScreen />);
    expect(await screen.findByText('Much slower')).toBeTruthy();
    expect(screen.getByText(/28 °C · humidity 84% · dew point 23 °C/)).toBeTruthy();
    expect(screen.getByText(/about 6–8% slower/)).toBeTruthy();
    expect(screen.getByTestId('heat-hydration')).toBeTruthy();
    expect(screen.getByTestId('heat-disclaimer').props.children).toMatch(/General guidance, not medical advice/);
    expect(screen.getByTestId('heat-adjusted').props.children).toBe('Today: about 6:22–6:29 /km');
    const url = String(mockFetch.mock.calls[0][0]);
    expect(url).toContain('api.open-meteo.com');
    expect(url).toContain('latitude=10.7&longitude=-61.5');
    expect(mockNearMe).not.toHaveBeenCalled();
  });

  it('Near me sends the position rounded to 0.1° only', async () => {
    mockNearMe.mockResolvedValue({ status: 'ok', lat: 10.65432, lng: -61.51789 });
    render(<HeatGuideScreen />);
    await screen.findByText('Much slower');
    fireEvent.press(screen.getByText('Near me (approximate)'));
    await screen.findByText(/your position rounded to about 11 km/);
    await screen.findByText('Much slower');
    const url = String(mockFetch.mock.calls.at(-1)![0]);
    expect(url).toContain('latitude=10.7&longitude=-61.5');
    expect(url).not.toContain('10.65');
  });

  it('location refused: asks to pick a town; weather down: says so and offers Try again', async () => {
    mockNearMe.mockResolvedValue({ status: 'denied' });
    render(<HeatGuideScreen />);
    await screen.findByText('Much slower');
    fireEvent.press(screen.getByText('Near me (approximate)'));
    expect(await screen.findByText(/pick a town instead/)).toBeTruthy();
    mockFetch.mockRejectedValueOnce(new Error('offline'));
    fireEvent.press(screen.getByText('San Fernando'));
    expect(await screen.findByText(/couldn.t be loaded/)).toBeTruthy();
    fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Much slower')).toBeTruthy();
  });

  it('switched off by the setting: nothing is sent', async () => {
    mockEnabled = false;
    render(<HeatGuideScreen />);
    expect(await screen.findByText(/isn.t available right now/)).toBeTruthy();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
