import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { coachRules, forecastPlace, morningTexts, hourlySchema, morningNotice, weatherAlert, weatherUrl, type Hourly, type WeatherAlert } from '@runlime/shared/training';
import { nativeHealth } from './healthReader';
import { supabase } from './supabase';

type NotificationsModule = typeof import('expo-notifications');
const notifications = () => require('expo-notifications') as NotificationsModule; // eslint-disable-line @typescript-eslint/no-require-imports

/**
 * Weather-linked rainy-day swaps (owner message 2026-12-21-16 §2). The ONLY Coach-related network call, and it carries
 * no Coach data: the Open-Meteo request holds a rough position (about 5 km) and nothing else. No account, key or
 * person id; nothing is stored on RunLime's server. This file never imports the Coach store; the Coach screen passes
 * in only the dates it needs and whether they are training days.
 *
 * - Position: the phone's last known position, only when location permission is ALREADY granted (never asked for
 *   this), rounded before it leaves the phone. Otherwise the centre of the home area on the profile.
 * - Cache: one forecast per rough place for `coach_rules.weather.cacheMinutes` (Open-Meteo's free limits are far above
 *   one request an hour per phone). Offline: the cached forecast if still fresh, else none (the manual button stays).
 */
const CACHE_KEY = 'coach.weather.v1';
const AREAS_KEY = 'coach.weather.areas.v1';
const FETCH_TIMEOUT_MS = 8000;

type Cached = { at: number; lat: number; lng: number; hourly: Hourly };

async function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync(); // never requests permission
    if (perm.status !== 'granted') return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 6 * 3600_000 });
    return last ? { lat: last.coords.latitude, lng: last.coords.longitude } : null;
  } catch {
    return null;
  }
}

/** Home area name from its id (the public area list, cached on the phone; no personal data is sent). */
async function areaName(regionId: string | null | undefined): Promise<string | null> {
  if (!regionId) return null;
  try {
    const cached = JSON.parse((await AsyncStorage.getItem(AREAS_KEY)) ?? 'null') as Record<string, string> | null;
    if (cached?.[regionId]) return cached[regionId]!;
    const { data } = await supabase.from('regions').select('id, name').eq('kind', 'area');
    const map = Object.fromEntries(((data ?? []) as { id: string; name: string }[]).map((r) => [r.id, r.name]));
    await AsyncStorage.setItem(AREAS_KEY, JSON.stringify(map));
    return map[regionId] ?? null;
  } catch {
    return null;
  }
}

/** The rough place used for the forecast (about 5 km), for sorting races by distance ON the phone. Never sent by callers. */
export const roughPlace = async (homeRegionId: string | null | undefined) => forecastPlace(await currentPosition(), await areaName(homeRegionId));

/** FA-14: an old forecast and its rough place are deleted after this long, not only ignored. */
export const FORECAST_KEEP_MS = 12 * 3600_000;
export async function tidyForecast(now = Date.now()) {
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const at = (JSON.parse(raw) as Cached | null)?.at;
    if (typeof at !== 'number' || now < at || now - at >= FORECAST_KEEP_MS) await AsyncStorage.removeItem(CACHE_KEY);
  } catch {
    await AsyncStorage.removeItem(CACHE_KEY).catch(() => undefined);
  }
}

/** The hourly forecast for the person's rough place (cached), or null when unavailable. */
export async function loadForecast(homeRegionId: string | null | undefined, now = Date.now()): Promise<Hourly | null> {
  const place = forecastPlace(await currentPosition(), await areaName(homeRegionId));
  await tidyForecast(now);
  let cached: Cached | null = null;
  try {
    cached = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) ?? 'null') as Cached | null;
  } catch {
    cached = null;
  }
  const fresh = cached && cached.lat === place.lat && cached.lng === place.lng && now - cached.at < coachRules.weather.cacheMinutes * 60_000;
  if (fresh) return cached!.hourly;
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
    const res = await fetch(weatherUrl(place), { signal: ctrl.signal }).finally(() => clearTimeout(timer));
    if (!res.ok) throw new Error(`weather ${res.status}`);
    const parsed = hourlySchema.safeParse(await res.json());
    if (!parsed.success) throw new Error('weather reply');
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ at: now, lat: place.lat, lng: place.lng, hourly: parsed.data.hourly } satisfies Cached));
    return parsed.data.hourly;
  } catch {
    // Offline or the service is down: a recent forecast (up to 12 h) for the same place still helps; else nothing.
    return cached && cached.lat === place.lat && cached.lng === place.lng ? cached.hourly : null;
  }
}

/** "Keep it going" quiet-weeks notice (coachAlerts.ts). */
export const NUDGE_ID = 'coach-nudge';
export const weatherNoticeId = (date: string) => `coach-weather-${date}`;
/** 06:00 in Trinidad and Tobago (UTC−4, no daylight saving) on a date. */
export const noticeTime = (date: string) =>
  new Date(`${date}T${String(coachRules.weather.notifyHour).padStart(2, '0')}:${String(coachRules.weather.notifyMinute).padStart(2, '0')}:00-04:00`);

/**
 * The morning notification (on by default; off switch on the Coach screen), at most one a day (one id per date, replaced
 * on every check), never on rest days. Scheduled on the phone for today (if 06:00 has not passed) and tomorrow, from
 * the forecast the app last fetched. Lock-screen text names no training details. Returns the dates now scheduled.
 */
export async function scheduleWeatherNotices(o: { enabled: boolean; days: { date: string; trainingDay: boolean }[]; hourly: Hourly | null; trainHour: number | null; now?: number }): Promise<string[]> {
  const now = o.now ?? Date.now();
  const scheduled: string[] = [];
  try {
    const n = notifications();
    for (const d of o.days) {
      await n.cancelScheduledNotificationAsync(weatherNoticeId(d.date)).catch(() => undefined);
      const at = noticeTime(d.date);
      if (at.getTime() <= now) continue;
      const alert: WeatherAlert | null = o.hourly ? weatherAlert(o.hourly, d.date, o.trainHour) : null;
      const notice = morningNotice({ date: d.date, trainingDay: d.trainingDay, enabled: o.enabled, sentFor: [], alert });
      if (!notice) continue;
      if (Platform.OS === 'android') {
        await n.setNotificationChannelAsync('coach', { name: 'Coach', description: 'Rainy-day options and changes to your race plan', importance: n.AndroidImportance.DEFAULT });
      }
      await n.scheduleNotificationAsync({
        identifier: weatherNoticeId(d.date),
        content: { title: notice.title, body: notice.body },
        trigger: { type: n.SchedulableTriggerInputTypes.DATE, date: at, ...(Platform.OS === 'android' ? { channelId: 'coach' } : {}) },
      });
      scheduled.push(d.date);
    }
  } catch {
    // Notifications not allowed: the Coach screen still shows the indoor option.
  }
  return scheduled;
}

/**
 * MR7-09: hand the next training DATES (nothing else about the plan) to the phone's 15-minute step reading, which
 * checks the forecast once on such a morning (RainNotice.kt). `skip` = dates already scheduled above. null forgets it.
 */
export async function setBackgroundRain(o: { homeRegionId: string | null; dates: string[]; skip: string[]; trainHour: number | null } | null) {
  const native = nativeHealth() as unknown as { setRainPlan?(plan: string | null): Promise<void> } | null;
  if (Platform.OS !== 'android' || typeof native?.setRainPlan !== 'function') return;
  try {
    if (!o) return await native.setRainPlan(null);
    const w = coachRules.weather;
    const place = forecastPlace(await currentPosition(), await areaName(o.homeRegionId));
    await native.setRainPlan(JSON.stringify({
      dates: o.dates, skip: o.skip, trainHour: o.trainHour, url: weatherUrl(place), from: w.notifyHour, until: w.backgroundUntilHour,
      rainPercent: w.rainPercent, thunderCodes: w.thunderCodes, lightning: w.lightningPotential, dayFrom: w.dayHours[0], dayTo: w.dayHours[1],
      ...morningTexts(),
    }));
  } catch {
    // The notices scheduled by the app still work.
  }
}

/** Sign-out and "Delete my Coach data" (all Coach notices), and the rain off switch (`rainOnly`): none stays behind. */
export async function forgetRain(rainOnly = false) {
  await setBackgroundRain(null);
  // FA-14: the forecast and its rough place go too, except when only the notices are switched off.
  if (!rainOnly) await AsyncStorage.removeItem(CACHE_KEY).catch(() => undefined);
  try {
    const n = notifications();
    for (const r of await n.getAllScheduledNotificationsAsync()) {
      if (r.identifier.startsWith('coach-weather-') || (!rainOnly && r.identifier === NUDGE_ID)) await n.cancelScheduledNotificationAsync(r.identifier);
    }
  } catch {
    // Notifications module missing (tests, web).
  }
}
