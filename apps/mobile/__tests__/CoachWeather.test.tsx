import { fireEvent, render, screen } from '@testing-library/react-native';
import { coachLibrary, coachRules, day, type CoachSetup, type Hourly } from '@runlime/shared/training';
import CoachScreen from '../app/(app)/coach';
import { beginPlan, emptyCoach, loadCoach, saveCoach, type CoachData } from '@/lib/coachStore';
import { forgetRain, loadForecast, scheduleWeatherNotices } from '@/lib/coachWeather';

// Owner messages 2026-12-21-16 §2 and 21-17: weather-linked rainy-day swaps on the Coach screen.
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn() }),
  useFocusEffect: (fn: () => void) => jest.requireActual('react').useEffect(fn, [fn]),
}));
jest.mock('@/state/session', () => ({ useSession: () => ({ session: { user: { id: 'alice' } }, profile: { home_region_id: 'r-south' } }) }));
jest.mock('@/lib/settings', () => ({ usePublicSettings: () => ({ 'coach.enabled': true, 'premium.enabled': false }) }));
const mockNetwork = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: new Proxy({}, { get: (_t, prop) => (...a: unknown[]) => { mockNetwork(prop, a); throw new Error('network used'); } }),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({ Paths: { cache: 'cache' }, File: class {} }));

const forecast = jest.mocked(loadForecast);
const schedule = jest.mocked(scheduleWeatherNotices);
// Monday 5 July 2027 (rainy season), 11:00 in Port of Spain. Only the clock is faked.
const MONDAY = day.parse('2027-07-05');
beforeAll(() => {
  jest.useFakeTimers({ now: new Date('2027-07-05T15:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'clearImmediate', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask'] });
});
afterAll(() => {
  jest.useRealTimers();
  expect(mockNetwork).not.toHaveBeenCalled(); // the Coach screen itself never calls RunLime's server
});
beforeEach(() => {
  mockStore.clear();
  jest.clearAllMocks();
  jest.setSystemTime(new Date('2027-07-05T15:00:00Z'));
});
function hourly(over: Record<number, { rain?: number; code?: number }>, date = '2027-07-05'): Hourly {
  const time: string[] = []; const rain: number[] = []; const code: number[] = [];
  for (let h = 0; h < 24; h++) { time.push(`${date}T${String(h).padStart(2, '0')}:00`); rain.push(over[h]?.rain ?? 5); code.push(over[h]?.code ?? 1); }
  return { time, precipitation_probability: rain, weather_code: code };
}
const setup = (over: Partial<CoachSetup> = {}): CoachSetup =>
  ({ goal: 'run_further', days: 4, sessionMinutes: 30, level: 'run_30', readiness: {}, acceptedRisk: false, ...over });
const accepted = (): CoachData => ({ ...emptyCoach(), caveat: { version: coachRules.wording.caveatVersion, at: '2027-07-01T10:00:00Z' } });
async function openPlan(d: CoachData) {
  await saveCoach('alice', d);
  render(<CoachScreen />);
  expect(await screen.findByTestId('coach-plan')).toBeTruthy();
}

describe('weather-linked rain swaps on the Coach screen (21-16 §2)', () => {
  it('rain at the usual time: "Rain expected around 4 pm", indoor run options matched to the session; the person chooses', async () => {
    jest.setSystemTime(new Date('2027-07-06T15:00:00Z')); // Tuesday: a 30-minute easy run day in this plan
    forecast.mockResolvedValue(hourly({ 16: { rain: 70 } }, '2027-07-06'));
    await openPlan({ ...beginPlan(accepted(), setup(), MONDAY), weather: { alerts: true, trainTime: 'afternoon' } });
    expect(await screen.findByTestId('coach-weather-banner')).toHaveTextContent("Rain expected around 4 pm: here's an indoor option.");
    expect(forecast).toHaveBeenCalledWith('r-south');
    const first = screen.getByTestId('coach-weather-swap-0');
    expect(first).toHaveTextContent(/^Indoors: .*\((\d+) min\)$/);
    fireEvent.press(first);
    const params = (mockPush.mock.calls[0]![0] as { params: { module: string; indoor: string; level: string } }).params;
    expect(params.indoor).toBe('1');
    expect(params.module.startsWith('indoor-run-')).toBe(true);
    const offered = coachLibrary().moduleById.get(params.module)!;
    expect(offered.levels[Number(params.level) - 1]!.effort).toBe('full-sentences'); // never harder than an easy run
    // Nothing was swapped on its own: the plan is unchanged until the person finishes the indoor session.
    expect((await loadCoach('alice')).indoor).toEqual({});
  });

  it('59 % at the usual time: no weather banner (the manual "Raining?" button stays in the rainy season)', async () => {
    forecast.mockResolvedValue(hourly({ 16: { rain: 59 } }));
    await openPlan({ ...beginPlan(accepted(), setup(), MONDAY), weather: { alerts: true, trainTime: 'afternoon' } });
    expect(await screen.findByTestId('coach-rain-swap')).toBeTruthy();
    expect(screen.queryByTestId('coach-weather-banner')).toBeNull();
  });

  it('thunderstorm: the firmer message and the safety note; no powered treadmill even with treadmill access', async () => {
    jest.setSystemTime(new Date('2027-07-06T15:00:00Z'));
    forecast.mockResolvedValue(hourly({ 14: { code: 95 } }, '2027-07-06'));
    await openPlan({ ...beginPlan(accepted(), setup(), MONDAY), weather: { alerts: true, treadmill: true } });
    expect(await screen.findByTestId('coach-weather-banner')).toHaveTextContent('Lightning risk: train indoors or wait it out.');
    expect(screen.getByTestId('coach-weather-safety')).toHaveTextContent(/30 minutes after the last thunder/);
    for (const b of screen.getAllByTestId(/^coach-weather-swap-/)) expect(b).not.toHaveTextContent(/treadmill/i);
  });

  it('offline or no forecast: no banner, the manual button stays', async () => {
    forecast.mockResolvedValue(null);
    await openPlan(beginPlan(accepted(), setup(), MONDAY));
    expect(await screen.findByTestId('coach-rain-swap')).toBeTruthy();
    expect(screen.queryByTestId('coach-weather-banner')).toBeNull();
  });

  it('schedules the morning check for today and tomorrow with the training-day flags; the off switch is saved', async () => {
    forecast.mockResolvedValue(hourly({}));
    await openPlan(beginPlan(accepted(), setup(), MONDAY));
    await screen.findByTestId('coach-rainy-days');
    expect(await screen.findByTestId('coach-rain-how')).toHaveTextContent('Opening the app schedules tomorrow’s rain notice.'); // MR7-09
    expect(schedule).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, days: [
      expect.objectContaining({ date: '2027-07-05' }), expect.objectContaining({ date: '2027-07-06' }),
    ] }));
    fireEvent.press(screen.getByTestId('coach-rain-alerts-off'));
    fireEvent.press(screen.getByTestId('coach-treadmill-yes'));
    await new Promise((r) => setImmediate(r));
    const saved = await loadCoach('alice');
    expect(saved.weather).toEqual({ alerts: false, treadmill: true });
    expect(forgetRain).toHaveBeenCalled(); // the off switch removes what was scheduled
  });

  it('treadmill access on a run day: the treadmill can be offered; a rest day shows no rain message', async () => {
    jest.setSystemTime(new Date('2027-07-06T15:00:00Z'));
    forecast.mockResolvedValue(hourly({ 9: { rain: 80 } }, '2027-07-06'));
    await openPlan({ ...beginPlan(accepted(), setup(), MONDAY), weather: { alerts: true, treadmill: true } });
    await screen.findByTestId('coach-weather-banner');
    expect(screen.getAllByTestId(/^coach-weather-swap-/).length).toBeGreaterThan(0);
    screen.unmount();
    jest.setSystemTime(new Date('2027-07-07T15:00:00Z')); // Wednesday: rest day in this plan
    forecast.mockResolvedValue(hourly({ 9: { rain: 80 } }, '2027-07-07'));
    await openPlan(beginPlan(accepted(), setup(), MONDAY));
    await screen.findByTestId('coach-rainy-days');
    expect(screen.queryByTestId('coach-weather-banner')).toBeNull();
  });

  it('the indoor run content is wired in: every offered module is a rain-day module from the library', async () => {
    forecast.mockResolvedValue(hourly({ 9: { rain: 80 } }));
    await openPlan(beginPlan(accepted(), setup(), MONDAY));
    await screen.findByTestId('coach-weather-banner');
    fireEvent.press(screen.getByTestId('coach-weather-swap-0'));
    const id = (mockPush.mock.calls[0]![0] as { params: { module: string } }).params.module;
    expect(coachLibrary().moduleById.get(id)!.type).toBe('rain-day');
  });
});
