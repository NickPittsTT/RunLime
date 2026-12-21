import { day, type CoachSetup } from '@runlime/shared/training';
import { beginEvent, beginPlan, emptyCoach, saveCoach, type CoachData } from '@/lib/coachStore';
import { backgroundReadingOn, refreshRain, trainingDates } from '@/lib/coachRain';
import { forgetRain, loadForecast, scheduleWeatherNotices, setBackgroundRain } from '@/lib/coachWeather';

/** MR7-09 and W-2 (owner messages 2026-12-21-18 and -19): which days get a rain notice, and who schedules it. */
const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(k, v),
  deleteItemAsync: async (k: string) => void mockStore.delete(k),
}));
let mockSteps: { connected: boolean; source?: string } = { connected: false };
let mockStatus: { at: number | null; result: string | null } | null = null;
jest.mock('@/lib/stepPrefs', () => ({ loadSteps: async () => mockSteps }));
jest.mock('@/lib/stepSensor', () => ({
  samplingStatus: async () => mockStatus,
  readingsStopped: (s: { at: number } | null, now: number) => !!s && now - s.at > 45 * 60_000,
}));
let mockRace = false;
jest.mock('@/lib/planStore', () => ({ raceTakesPriority: async () => mockRace }));
const schedule = jest.mocked(scheduleWeatherNotices);
const background = jest.mocked(setBackgroundRain);

const MONDAY = day.parse('2027-07-05');
const setup: CoachSetup = { goal: 'run_further', days: 4, sessionMinutes: 30, level: 'run_30', readiness: {}, acceptedRisk: false };
const goal = (): CoachData => beginPlan(emptyCoach(), setup, MONDAY);
const race = (d: CoachData = emptyCoach()) => beginEvent(d, { today: '2027-07-05', raceDate: '2027-07-11', distance: '5k', ability: 'intermediate', days: 4 });
beforeAll(() => { jest.useFakeTimers({ now: new Date('2027-07-05T15:00:00Z'), doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'clearTimeout', 'queueMicrotask'] }); });
afterAll(() => { jest.useRealTimers(); });
beforeEach(() => { mockStore.clear(); jest.clearAllMocks(); mockSteps = { connected: false }; mockStatus = null; mockRace = false; });

describe('training days for the rain notice', () => {
  it('goal plan: only its session days, never rest days, and none while paused', () => {
    const d = goal();
    const dates = trainingDates(d, MONDAY);
    expect(dates.length).toBeGreaterThan(2);
    expect(dates).not.toContain('2027-07-07'); // Wednesday: rest day in this plan
    expect(trainingDates({ ...d, state: { ...d.state!, status: 'paused' } }, MONDAY)).toEqual([]);
    expect(trainingDates(d, MONDAY, 7, true)).toEqual([]); // an older saved race plan hides the goal plan
    expect(trainingDates(emptyCoach(), MONDAY)).toEqual([]);
  });
  it('race plan: its own days lead over the goal plan; race day itself has no indoor option', () => {
    const dates = trainingDates(race(goal()), MONDAY);
    expect(dates.length).toBeGreaterThan(0);
    expect(dates).not.toContain('2027-07-11');
    const paused = race(goal());
    expect(trainingDates({ ...paused, event: { ...paused.event!, paused: 'x' } }, MONDAY)).toEqual([]);
  });
});

describe('refreshRain: opening the app is enough', () => {
  it('loads the plan from this phone and schedules today and tomorrow (race plan without a goal plan too)', async () => {
    await saveCoach('alice', race());
    await refreshRain('alice', 'r-south');
    expect(loadForecast).toHaveBeenCalledWith('r-south');
    const days = schedule.mock.calls[0]![0].days;
    expect(days.map((d) => d.date)).toEqual(['2027-07-05', '2027-07-06']);
    expect(days.map((d) => d.trainingDay)).toEqual(days.map((d) => trainingDates(race(), MONDAY).includes(d.date)));
  });
  it('no plan: no request to the weather service', async () => {
    await refreshRain('alice', 'r-south');
    expect(loadForecast).not.toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
  });
  it('alerts off: nothing scheduled, everything waiting is removed', async () => {
    await saveCoach('alice', { ...goal(), weather: { alerts: false } });
    await refreshRain('alice', null);
    expect(forgetRain).toHaveBeenCalled();
    expect(schedule).not.toHaveBeenCalled();
    expect(background).not.toHaveBeenCalled();
  });
  it('step reading on: the next training dates (dates only) go to the background check; days already scheduled are skipped', async () => {
    mockSteps = { connected: true, source: 'sensor' };
    mockStatus = { at: Date.now() - 60_000, result: 'sample' };
    schedule.mockResolvedValueOnce(['2027-07-06']);
    await saveCoach('alice', { ...goal(), weather: { alerts: true, trainTime: 'evening' } });
    await refreshRain('alice', 'r-south');
    expect(background).toHaveBeenCalledWith({ homeRegionId: 'r-south', dates: trainingDates(goal(), MONDAY), skip: ['2027-07-06'], trainHour: 18 });
  });
  it('step reading off, from Health Connect, or stopped by the phone: no background check', async () => {
    await saveCoach('alice', goal());
    for (const [steps, at] of [[{ connected: false }, 0], [{ connected: true, source: 'health' }, 0], [{ connected: true, source: 'sensor' }, 60 * 60_000]] as const) {
      mockSteps = steps;
      mockStatus = { at: Date.now() - at, result: 'sample' };
      expect(await backgroundReadingOn('alice')).toBe(false);
      await refreshRain('alice', null);
      expect(background).toHaveBeenLastCalledWith(null);
    }
  });
});
