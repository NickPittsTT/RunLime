import { describe, expect, it } from 'vitest';
import { forecastPlace, hourLabel, morningNotice, roughLocation, weatherAlert, weatherBanner, weatherUrl, type Hourly } from '../../src/training';

// Owner message 2026-12-21-16 §2: thresholds (59/60 %), thunderstorm codes, home-area fallback, rounding, offline,
// no notification on rest days, one a day.
const day = '2027-07-05';
function hourly(over: Partial<Record<number, { rain?: number; code?: number; lightning?: number }>> = {}, date = day): Hourly {
  const time: string[] = []; const rain: number[] = []; const code: number[] = []; const lightning: (number | null)[] = [];
  for (let h = 0; h < 24; h++) {
    time.push(`${date}T${String(h).padStart(2, '0')}:00`);
    rain.push(over[h]?.rain ?? 10); code.push(over[h]?.code ?? 2); lightning.push(over[h]?.lightning ?? null);
  }
  return { time, precipitation_probability: rain, weather_code: code, lightning_potential: lightning };
}

describe('weather-linked rain swaps (21-16 §2)', () => {
  it('rain at the usual training hour: 59 % no, 60 % yes', () => {
    expect(weatherAlert(hourly({ 16: { rain: 59 } }), day, 16)).toBeNull();
    expect(weatherAlert(hourly({ 16: { rain: 60 } }), day, 16)).toEqual({ kind: 'rain', hour: 16 });
    expect(weatherAlert(hourly({ 12: { rain: 90 } }), day, 16)).toBeNull(); // only the training hour counts
  });
  it('no usual time: the first hour of the day at 60 % or more', () => {
    expect(weatherAlert(hourly({ 14: { rain: 70 }, 17: { rain: 80 } }), day, null)).toEqual({ kind: 'rain', hour: 14 });
  });
  it('thunderstorm codes 95, 96, 99 (or lightning potential) at any hour of the day win, whatever the rain chance', () => {
    for (const code of [95, 96, 99]) expect(weatherAlert(hourly({ 15: { code, rain: 20 } }), day, 6)).toEqual({ kind: 'thunder', hour: 15 });
    expect(weatherAlert(hourly({ 15: { code: 80, rain: 20 } }), day, 6)).toBeNull(); // rain showers are not thunder
    expect(weatherAlert(hourly({ 10: { lightning: 400 } }), day, 6)).toEqual({ kind: 'thunder', hour: 10 });
    expect(weatherAlert(hourly({ 2: { code: 95 } }), day, 6)).toBeNull(); // outside 5:00–19:00
  });
  it('offline or no forecast for that date: no alert (the manual "Raining?" button stays)', () => {
    expect(weatherAlert(hourly({}, '2027-07-04'), day, 6)).toBeNull();
    expect(weatherAlert({ time: [] }, day, 6)).toBeNull();
  });
  it('wording: "Rain expected around [time]", the firmer lightning message with its safety note, no time → neutral', () => {
    expect(weatherBanner({ kind: 'rain', hour: 15 }).text).toBe("Rain expected around 3 pm: here's an indoor option.");
    const t = weatherBanner({ kind: 'thunder', hour: 15 });
    expect(t.text).toBe('Lightning risk: train indoors or wait it out.');
    expect(t.firm).toBe(true);
    expect(t.safety).toMatch(/30 minutes after the last thunder/);
    expect(weatherBanner({ kind: 'rain', hour: null }).text).toBe('Wet weather is possible later today. Choose an indoor option or rest.');
    expect([hourLabel(6), hourLabel(12), hourLabel(18)]).toEqual(['6 am', '12 noon', '6 pm']);
  });
  it('rough location: rounded to about 5 km (never exact); home area when location is not allowed', () => {
    const r = roughLocation(10.654321, -61.512345);
    expect(Math.abs(r.lat - 10.654321)).toBeLessThan(0.025);
    expect(Math.abs(r.lng - -61.512345)).toBeLessThan(0.025);
    expect(r).toEqual(roughLocation(10.66, -61.52)); // nearby positions give the same cell
    expect(String(r.lat).split('.')[1]!.length).toBeLessThanOrEqual(3);
    expect(forecastPlace({ lat: 10.654321, lng: -61.512345 }, 'South')).toEqual({ ...r, source: 'current' });
    expect(forecastPlace(null, 'South')).toEqual({ lat: 10.28, lng: -61.46, source: 'home' });
    expect(forecastPlace(null, null).source).toBe('home');
    expect(weatherUrl(r)).toContain(`latitude=${r.lat}`);
    expect(weatherUrl(r)).not.toContain('10.654321');
  });
  it('morning notification: on by default, none on rest days, at most one a day, no training details', () => {
    const alert = { kind: 'rain' as const, hour: 15 };
    const n = morningNotice({ date: day, trainingDay: true, enabled: true, sentFor: [], alert })!;
    expect(n.body).toBe('Rain likely this afternoon. Your indoor option is ready.');
    expect(n.body).not.toMatch(/\d|min|km/);
    expect(morningNotice({ date: day, trainingDay: false, enabled: true, sentFor: [], alert })).toBeNull();
    expect(morningNotice({ date: day, trainingDay: true, enabled: true, sentFor: [day], alert })).toBeNull();
    expect(morningNotice({ date: day, trainingDay: true, enabled: false, sentFor: [], alert })).toBeNull();
    expect(morningNotice({ date: day, trainingDay: true, enabled: true, sentFor: [], alert: null })).toBeNull();
    expect(morningNotice({ date: day, trainingDay: true, enabled: true, sentFor: [], alert: { kind: 'rain', hour: 9 } })!.body).toMatch(/later today/);
    expect(morningNotice({ date: day, trainingDay: true, enabled: true, sentFor: [], alert: { kind: 'thunder', hour: 9 } })!.body).toBe('Lightning risk: train indoors or wait it out.');
  });
});
