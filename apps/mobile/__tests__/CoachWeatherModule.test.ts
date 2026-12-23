import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

/** 21-16 §2: the weather lookup itself (rough location, home-area fallback, cache, offline) and the morning notice. */
const mockFrom = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { from: (...a: unknown[]) => mockFrom(...a) } }));
const mockNotify = {
  getAllScheduledNotificationsAsync: jest.fn(async () => [{ identifier: 'coach-weather-2027-07-06' }, { identifier: 'live-no-signal' }]),
  cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  scheduleNotificationAsync: jest.fn(async () => 'id'),
  setNotificationChannelAsync: jest.fn(async () => null),
  AndroidImportance: { DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
};
jest.mock('expo-notifications', () => mockNotify);

const mockSetPlan = jest.fn(async (_plan: string | null) => undefined);
jest.mock('@/lib/healthReader', () => ({ nativeHealth: () => ({ setRainPlan: (p: string | null) => mockSetPlan(p) }) }));

const W = jest.requireActual('@/lib/coachWeather') as typeof import('@/lib/coachWeather');
const loc = Location as unknown as { getForegroundPermissionsAsync: jest.Mock; getLastKnownPositionAsync: jest.Mock; requestForegroundPermissionsAsync: jest.Mock };

const DAY = '2027-07-06';
const hourly = (date: string, rainAt: Record<number, number>, codeAt: Record<number, number> = {}) => {
  const hours = Array.from({ length: 24 }, (_, h) => h);
  return {
    time: hours.map((h) => `${date}T${String(h).padStart(2, '0')}:00`),
    precipitation_probability: hours.map((h) => rainAt[h] ?? 10),
    weather_code: hours.map((h) => codeAt[h] ?? 1),
  };
};
const reply = (h: ReturnType<typeof hourly>) => ({ ok: true, json: async () => ({ hourly: h }) });
const fetchMock = jest.fn();

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  global.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockResolvedValue(reply(hourly(DAY, { 16: 70 })));
  loc.getForegroundPermissionsAsync = jest.fn(async () => ({ status: 'granted' }));
  loc.getLastKnownPositionAsync.mockResolvedValue({ coords: { latitude: 10.65432, longitude: -61.51987 } });
  mockFrom.mockReturnValue({ select: () => ({ eq: async () => ({ data: [{ id: 'r-south', name: 'South' }, { id: 'r-pos', name: 'Port of Spain & North-West' }] }) }) });
});

const asked = () => new URL(String(fetchMock.mock.calls.at(-1)![0]));

describe('loadForecast: where it asks about', () => {
  it('location already allowed: the rounded position (about 5 km), never the exact one, and nothing else about the person', async () => {
    await W.loadForecast('r-south', Date.parse(`${DAY}T10:00:00Z`));
    const u = asked();
    expect(u.host).toBe('api.open-meteo.com');
    const lat = Number(u.searchParams.get('latitude'));
    const lng = Number(u.searchParams.get('longitude'));
    expect(lat).not.toBe(10.65432);
    expect(lng).not.toBe(-61.51987);
    expect(Math.abs(lat - 10.65432)).toBeLessThan(0.03);
    expect(Math.abs(lng + 61.51987)).toBeLessThan(0.03);
    expect([...u.searchParams.keys()].sort()).toEqual(['forecast_days', 'hourly', 'latitude', 'longitude', 'timezone']);
    expect(fetchMock.mock.calls.at(-1)![1]).not.toHaveProperty('headers'); // no account, key or token
  });
  it('never asks for location just for this', async () => {
    loc.getForegroundPermissionsAsync = jest.fn(async () => ({ status: 'undetermined' }));
    await W.loadForecast('r-south', Date.parse(`${DAY}T10:00:00Z`));
    expect(loc.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
    expect(loc.getLastKnownPositionAsync).not.toHaveBeenCalled();
  });
  it('location not allowed: the home area centre (South); no home area: Port of Spain & North-West', async () => {
    loc.getForegroundPermissionsAsync = jest.fn(async () => ({ status: 'denied' }));
    await W.loadForecast('r-south', Date.parse(`${DAY}T10:00:00Z`));
    expect(asked().searchParams.get('latitude')).toBe('10.28');
    await AsyncStorage.removeItem('coach.weather.v1');
    await W.loadForecast(null, Date.parse(`${DAY}T10:00:00Z`));
    expect(asked().searchParams.get('latitude')).toBe('10.66');
  });
});

describe('loadForecast: cache and offline', () => {
  it('reuses the forecast for an hour for the same place, then asks again', async () => {
    const t = Date.parse(`${DAY}T10:00:00Z`);
    await W.loadForecast(null, t);
    await W.loadForecast(null, t + 59 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await W.loadForecast(null, t + 61 * 60_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it('offline: a recent forecast (under 12 h) still helps; an older one or none gives null (the manual button stays)', async () => {
    const t = Date.parse(`${DAY}T10:00:00Z`);
    const first = await W.loadForecast(null, t);
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    expect(await W.loadForecast(null, t + 3 * 3600_000)).toEqual(first);
    expect(await W.loadForecast(null, t + 13 * 3600_000)).toBeNull();
    await AsyncStorage.clear();
    expect(await W.loadForecast(null, t)).toBeNull();
  });
  it('FA-14: the rough place is deleted after 12 hours at the next opening, also when Coach is no longer used', async () => {
    const t = Date.parse(`${DAY}T10:00:00Z`);
    await W.loadForecast(null, t);
    await W.tidyForecast(t + 11 * 3600_000);
    expect(await AsyncStorage.getItem('coach.weather.v1')).not.toBeNull();
    await W.tidyForecast(t + 12 * 3600_000);
    expect(await AsyncStorage.getItem('coach.weather.v1')).toBeNull();
  });
  it('a bad reply from the service is ignored', async () => {
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ nope: 1 }) });
    expect(await W.loadForecast(null, Date.parse(`${DAY}T10:00:00Z`))).toBeNull();
    fetchMock.mockResolvedValue({ ok: false, status: 429, json: async () => ({}) });
    expect(await W.loadForecast(null, Date.parse(`${DAY}T10:00:00Z`))).toBeNull();
  });
});

describe('scheduleWeatherNotices: morning notification', () => {
  const before6 = Date.parse(`${DAY}T09:00:00Z`); // 05:00 in Trinidad and Tobago
  it('a rainy training day: one notice at 06:00 TT with that date’s id; lock-screen text has no training details', async () => {
    await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: true }], hourly: hourly(DAY, { 16: 70 }), trainHour: 16, now: before6 });
    expect(mockNotify.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    const req = (mockNotify.scheduleNotificationAsync.mock.calls[0] as unknown as [{ identifier: string; content: { title: string; body: string }; trigger: { date: Date } }])[0];
    expect(req.identifier).toBe(`coach-weather-${DAY}`);
    expect(req.trigger.date.toISOString()).toBe(`${DAY}T10:00:00.000Z`);
    expect(`${req.content.title} ${req.content.body}`).not.toMatch(/\d|km|min|pace/i);
  });
  it('at most one a day: every check replaces that date’s notice (cancel, then schedule the same id)', async () => {
    for (let i = 0; i < 3; i++) await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: true }], hourly: hourly(DAY, { 16: 70 }), trainHour: 16, now: before6 });
    const ids = (mockNotify.scheduleNotificationAsync.mock.calls as unknown as [{ identifier: string }][]).map((c) => c[0].identifier);
    expect(new Set(ids)).toEqual(new Set([`coach-weather-${DAY}`]));
    expect(mockNotify.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(3);
  });
  it('none on rest days, none when switched off (and any earlier one is cancelled), none once 06:00 has passed, none without rain', async () => {
    const h = hourly(DAY, { 16: 70 });
    await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: false }], hourly: h, trainHour: 16, now: before6 });
    await W.scheduleWeatherNotices({ enabled: false, days: [{ date: DAY, trainingDay: true }], hourly: h, trainHour: 16, now: before6 });
    await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: true }], hourly: h, trainHour: 16, now: Date.parse(`${DAY}T10:01:00Z`) });
    await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: true }], hourly: hourly(DAY, { 16: 59 }), trainHour: 16, now: before6 });
    expect(mockNotify.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(mockNotify.cancelScheduledNotificationAsync).toHaveBeenCalledWith(`coach-weather-${DAY}`);
  });
  it('a thunderstorm day: the firmer thunderstorm notice', async () => {
    await W.scheduleWeatherNotices({ enabled: true, days: [{ date: DAY, trainingDay: true }], hourly: hourly(DAY, {}, { 14: 95 }), trainHour: 16, now: before6 });
    const req = (mockNotify.scheduleNotificationAsync.mock.calls[0] as unknown as [{ content: { title: string; body: string } }])[0];
    expect(`${req.content.title} ${req.content.body}`).toMatch(/thunder|lightning/i);
  });
});

describe('MR7-09: what the background reading is given, and forgetting it', () => {
  const os = Platform.OS;
  beforeEach(() => { Platform.OS = 'android'; });
  afterEach(() => { Platform.OS = os; });
  it('training dates, limits, texts and the rough address only', async () => {
    await W.setBackgroundRain({ homeRegionId: 'r-south', dates: [DAY], skip: [], trainHour: 16 });
    const plan = JSON.parse(mockSetPlan.mock.calls[0]![0]!) as Record<string, unknown>;
    expect(Object.keys(plan).sort()).toEqual(['afternoon', 'dates', 'dayFrom', 'dayTo', 'from', 'later', 'lightning', 'rainPercent', 'skip', 'thunder', 'thunderCodes', 'title', 'trainHour', 'until', 'url']);
    expect(plan).toMatchObject({ dates: [DAY], from: 6, until: 11, rainPercent: 60, thunderCodes: [95, 96, 99] });
    expect(String(plan.url)).toMatch(/^https:\/\/api\.open-meteo\.com\//);
    expect(String(plan.url)).not.toContain('10.65432'); // never the exact position
  });
  it('forgetRain removes the plan and every waiting rain notice, and nothing else', async () => {
    await W.forgetRain();
    expect(mockSetPlan).toHaveBeenCalledWith(null);
    expect((mockNotify.cancelScheduledNotificationAsync.mock.calls as unknown as string[][]).map((c) => c[0])).toEqual(['coach-weather-2027-07-06']);
  });
});
