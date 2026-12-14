import { z } from 'zod';

/**
 * Heat and humidity pace guide (slice 6.15, owner message 2026-12-13-06 §1.2). General guidance, not medical advice.
 * A common runners' rule of thumb: add the air temperature and the dew point (both in °F); the higher the sum, the
 * more an easy or race pace slows in the heat. The bands live in the setting `heat_guide.bands` (this is the
 * fallback); each band says how much slower to aim for, as a percentage range.
 */
export const heatBandSchema = z.object({
  upTo: z.number(), // sum of temperature and dew point in °F, inclusive; the last band uses a large number
  minPct: z.number().min(0).max(100),
  maxPct: z.number().min(0).max(100),
  hardRunning: z.boolean().default(true), // false: "think twice about hard running today"
});
export type HeatBand = z.infer<typeof heatBandSchema>;
export const heatBandsSchema = z.array(heatBandSchema).min(1);

export const DEFAULT_HEAT_BANDS: HeatBand[] = [
  { upTo: 100, minPct: 0, maxPct: 0, hardRunning: true },
  { upTo: 110, minPct: 0, maxPct: 1, hardRunning: true },
  { upTo: 120, minPct: 1, maxPct: 2, hardRunning: true },
  { upTo: 130, minPct: 2, maxPct: 3, hardRunning: true },
  { upTo: 140, minPct: 3, maxPct: 4.5, hardRunning: true },
  { upTo: 150, minPct: 4.5, maxPct: 6, hardRunning: true },
  { upTo: 160, minPct: 6, maxPct: 8, hardRunning: true },
  { upTo: 170, minPct: 8, maxPct: 10, hardRunning: true },
  { upTo: 180, minPct: 10, maxPct: 12, hardRunning: false },
  { upTo: 999, minPct: 12, maxPct: 15, hardRunning: false },
];

export const cToF = (c: number) => (c * 9) / 5 + 32;

export interface HeatGuide {
  sumF: number;
  band: HeatBand;
  /** Plain-language level for the card. */
  level: 'none' | 'mild' | 'moderate' | 'high' | 'very_high';
  hydration: string;
}

export function heatGuide(tempC: number, dewPointC: number, bands: HeatBand[] = DEFAULT_HEAT_BANDS): HeatGuide {
  const sorted = [...bands].sort((a, b) => a.upTo - b.upTo);
  const sumF = Math.round(cToF(tempC) + cToF(dewPointC));
  const band = sorted.find((b) => sumF <= b.upTo) ?? sorted[sorted.length - 1]!;
  const level = band.maxPct === 0 ? 'none' : band.maxPct <= 3 ? 'mild' : band.maxPct <= 6 ? 'moderate' : band.hardRunning ? 'high' : 'very_high';
  const hydration =
    level === 'none' || level === 'mild'
      ? 'Drink water before you go, and carry some on longer runs.'
      : level === 'moderate'
        ? 'Drink before you start and sip regularly on the way. Run in shade where you can.'
        : 'Drink before you start, carry water and sip often. Choose shade or an earlier or later time, and slow down early rather than late.';
  return { sumF, band, level, hydration };
}

/** A pace in seconds per km, slowed by a percentage (rounded to the second). */
export function slowedPace(paceS: number, pct: number): number {
  return Math.round(paceS * (1 + pct / 100));
}

/** Approximate position sent to the weather service: rounded to 0.1° (about 11 km). */
export function approximate(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Towns to choose from instead of sharing any position (rounded centres). */
export const HEAT_PLACES: readonly { name: string; lat: number; lon: number }[] = [
  { name: 'Port of Spain', lat: 10.7, lon: -61.5 },
  { name: 'Chaguanas', lat: 10.5, lon: -61.4 },
  { name: 'Arima', lat: 10.6, lon: -61.3 },
  { name: 'San Fernando', lat: 10.3, lon: -61.5 },
  { name: 'Point Fortin', lat: 10.2, lon: -61.7 },
  { name: 'Sangre Grande', lat: 10.6, lon: -61.1 },
  { name: 'Scarborough', lat: 11.2, lon: -60.7 },
];

/** The part of Open-Meteo's reply the guide uses. */
export const openMeteoCurrentSchema = z.object({
  current: z.object({
    time: z.string(),
    temperature_2m: z.number(),
    relative_humidity_2m: z.number(),
    dew_point_2m: z.number(),
    apparent_temperature: z.number().optional(),
  }),
});
export type OpenMeteoCurrent = z.infer<typeof openMeteoCurrentSchema>['current'];

export function openMeteoUrl(lat: number, lon: number): string {
  const q = new URLSearchParams({
    latitude: String(approximate(lat)),
    longitude: String(approximate(lon)),
    current: 'temperature_2m,relative_humidity_2m,dew_point_2m,apparent_temperature',
    timezone: 'America/Port_of_Spain',
  });
  return `https://api.open-meteo.com/v1/forecast?${q.toString()}`;
}
