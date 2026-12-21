/**
 * Weather-linked rainy-day swaps (owner message 2026-12-21-16 §2; wording 21-17 disposition 2). Pure functions: the
 * phone fetches the forecast and asks these what to show. Never swaps anything: it only offers the indoor option.
 */
import { z } from 'zod';
import { coachRules, type CoachRules } from './coachRules';
import { coachLibrary } from './content/library';
import { WEATHER_TIME } from './content/schema';

/** Centres of the six home areas (profiles.home_region_id names), already rough. Used when location is not allowed. */
export const AREA_CENTRES: Record<string, { lat: number; lng: number }> = {
  'Port of Spain & North-West': { lat: 10.66, lng: -61.52 },
  'East-West Corridor': { lat: 10.64, lng: -61.35 },
  'North-East': { lat: 10.6, lng: -61.12 },
  'Central': { lat: 10.52, lng: -61.41 },
  'South': { lat: 10.28, lng: -61.46 },
  'Tobago': { lat: 11.18, lng: -60.74 },
};
const FALLBACK = AREA_CENTRES['Port of Spain & North-West']!;

/** A position rounded to a grid of about `km` (never the exact position): 5 km ≈ 0.045° of latitude. */
export function roughLocation(lat: number, lng: number, km: number = coachRules.weather.roundKm): { lat: number; lng: number } {
  const step = km / 111.32;
  const r = (v: number) => Math.round(Math.round(v / step) * step * 1000) / 1000;
  return { lat: r(lat), lng: r(lng) };
}
/** Where to ask about: the current rough position if the phone already has one (permission granted), else the home area. */
export function forecastPlace(current: { lat: number; lng: number } | null, homeArea: string | null | undefined, r: CoachRules = coachRules) {
  if (current) return { ...roughLocation(current.lat, current.lng, r.weather.roundKm), source: 'current' as const };
  return { ...(homeArea && AREA_CENTRES[homeArea] ? AREA_CENTRES[homeArea]! : FALLBACK), source: 'home' as const };
}

export function weatherUrl(place: { lat: number; lng: number }): string {
  const q = new URLSearchParams({
    latitude: String(place.lat),
    longitude: String(place.lng),
    hourly: 'precipitation_probability,weather_code,lightning_potential',
    timezone: 'America/Port_of_Spain',
    forecast_days: '2',
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
}

/** The part of Open-Meteo's hourly reply used here. Missing fields (a model without lightning) are fine. */
export const hourlySchema = z.object({
  hourly: z.object({
    time: z.array(z.string()),
    precipitation_probability: z.array(z.number().nullable()).optional(),
    weather_code: z.array(z.number().nullable()).optional(),
    lightning_potential: z.array(z.number().nullable()).optional(),
  }),
});
export type Hourly = z.infer<typeof hourlySchema>['hourly'];

export type WeatherAlert = { kind: 'rain' | 'thunder'; hour: number | null };
/**
 * The alert for a training day: thunderstorm risk at any hour of the day window (weather codes 95, 96, 99, or lightning
 * potential where provided) wins; otherwise rain at 60 % or more at the usual training hour, or, with no usual time,
 * the first such hour of the day window. `hour` is that hour (thunder: the first risky hour). null = no alert, or no
 * forecast for that date.
 */
export function weatherAlert(h: Hourly, date: string, trainHour: number | null, r: CoachRules = coachRules): WeatherAlert | null {
  const w = r.weather;
  const rows = h.time.map((t, i) => ({ date: t.slice(0, 10), hour: Number(t.slice(11, 13)), rain: h.precipitation_probability?.[i] ?? null, code: h.weather_code?.[i] ?? null, lightning: h.lightning_potential?.[i] ?? null }))
    .filter((x) => x.date === date && Number.isInteger(x.hour));
  if (!rows.length) return null;
  const inDay = rows.filter((x) => x.hour >= w.dayHours[0] && x.hour <= w.dayHours[1]);
  const thunder = inDay.find((x) => (x.code !== null && (w.thunderCodes as readonly number[]).includes(x.code)) || (x.lightning !== null && x.lightning > w.lightningPotential));
  if (thunder) return { kind: 'thunder', hour: thunder.hour };
  const wet = (x: { rain: number | null }) => x.rain !== null && x.rain >= w.rainPercent;
  const at = trainHour === null ? inDay.find(wet) : rows.find((x) => x.hour === trainHour && wet(x));
  return at ? { kind: 'rain', hour: at.hour } : null;
}

/** "3 pm", "12 noon", "6 am". */
export function hourLabel(h: number): string {
  if (h === 12) return '12 noon';
  if (h === 0) return '12 midnight';
  return h < 12 ? `${h} am` : `${h - 12} pm`;
}
const copy = (id: 'rain' | 'morning' | 'thunderstorm' | 'lightning-safety') => coachLibrary().weatherCopy.find((w) => w.id === id)!;

/** What today's session shows: the banner line, and for thunderstorms the safety note. No time → the morning wording. */
export function weatherBanner(a: WeatherAlert): { text: string; safety: string | null; firm: boolean } {
  if (a.kind === 'thunder') return { text: copy('thunderstorm').primary, safety: copy('lightning-safety').primary, firm: true };
  if (a.hour === null) return { text: copy('morning').alternative, safety: null, firm: false }; // no time: neutral wording
  return { text: copy('rain').primary.replace(WEATHER_TIME, hourLabel(a.hour)), safety: null, firm: false };
}

/**
 * The morning notification for a date, or null: only when switched on, only on a training day (never on rest days),
 * at most one a day (`sentFor` = dates already notified), and only with an alert. Lock-screen text: no training details.
 */
export function morningNotice(o: { date: string; trainingDay: boolean; enabled: boolean; sentFor: readonly string[]; alert: WeatherAlert | null }):
  { title: string; body: string } | null {
  if (!o.enabled || !o.trainingDay || !o.alert || o.sentFor.includes(o.date)) return null;
  // "this afternoon" only when the rain hour is noon or later; otherwise the neutral "later today" wording.
  const body = o.alert.kind === 'thunder' ? copy('thunderstorm').primary : o.alert.hour !== null && o.alert.hour >= 12 ? copy('morning').primary : copy('morning').alternative;
  return { title: 'RunLime Coach', body };
}

/**
 * MR7-09: what the phone's 15-minute background step reading shows on a training morning (Android). The same rule in
 * Kotlin is modules/runlime-health RainRule.kt; test/training/fixtures/rain-rule.json holds shared cases for both.
 * Hours that have already passed are ignored.
 */
export function backgroundNotice(h: Hourly, date: string, nowHour: number, trainHour: number | null, r: CoachRules = coachRules): 'thunder' | 'afternoon' | 'later' | null {
  const keep = h.time.map((t) => t.slice(0, 10) === date && Number(t.slice(11, 13)) >= nowHour);
  const pick = <T,>(a: T[] | undefined) => a?.filter((_, i) => keep[i]);
  const a = weatherAlert({ time: pick(h.time)!, precipitation_probability: pick(h.precipitation_probability), weather_code: pick(h.weather_code), lightning_potential: pick(h.lightning_potential) }, date, trainHour, r);
  return !a ? null : a.kind === 'thunder' ? 'thunder' : a.hour !== null && a.hour >= 12 ? 'afternoon' : 'later';
}
/** The three morning texts, ready for the background reading (no training details). */
export const morningTexts = () => ({ title: 'RunLime Coach', thunder: copy('thunderstorm').primary, afternoon: copy('morning').primary, later: copy('morning').alternative });
