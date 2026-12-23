import { coachRules, indoorEventSessions, dateOf, day, type Hourly } from '@runlime/shared/training';
import { advance, currentEvent, eventStage, loadCoach, painPaused, thisWeek, todayTT, type CoachData } from './coachStore';
import { forgetRain, loadForecast, scheduleWeatherNotices, setBackgroundRain } from './coachWeather';
import { raceTakesPriority } from './planStore';
import { loadSteps } from './stepPrefs';
import { readingsStopped, samplingStatus } from './stepSensor';

/**
 * Rain and thunderstorm notices for Coach days (owner messages 2026-12-21-16 §2, -18 W-2, -19 MR7-09). Joins the Coach
 * data on this phone to the weather lookup, passing on dates only. Runs whenever RunLime is opened and when the
 * Coach or race-plan screen shows, so opening the app is enough to schedule tomorrow's notice.
 */
const DAYS_AHEAD = 7;

/** TT dates with a session that can move indoors, from today: race-plan days while one runs, otherwise goal-plan days. */
export function trainingDates(data: CoachData, today = todayTT(), days = DAYS_AHEAD, goalHidden = false): string[] {
  const want = new Set(Array.from({ length: days }, (_, i) => dateOf(today + i)));
  const stage = eventStage(data, today);
  if (stage === 'paused' || painPaused(data)) return [];
  if (stage === 'active') return indoorEventSessions(currentEvent(data)!).map((x) => x.date).filter((d) => want.has(d));
  if (goalHidden || data.state?.status !== 'active') return [];
  return [...want].filter((iso) => {
    const d = day.parse(iso);
    const p = thisWeek(data, d);
    return !!p && p.sessions.some((x) => p.from + x.day === d);
  });
}
export const trainHourOf = (data: CoachData) => (data.weather.trainTime ? coachRules.weather.trainHours[data.weather.trainTime] : null);

/** Is the 15-minute background step reading on (and not stopped by the phone)? Then it also checks the morning rain. */
export async function backgroundReadingOn(user: string): Promise<boolean> {
  try {
    const steps = await loadSteps(user);
    if (!steps.connected || steps.source !== 'sensor') return false;
    return !readingsStopped(await samplingStatus(), Date.now());
  } catch {
    return false;
  }
}

/** Fetch the forecast, schedule today's and tomorrow's notice, and give the background reading the next dates. */
export async function refreshRain(user: string, homeRegionId: string | null, given?: CoachData): Promise<Hourly | null> {
  const data = given ?? advance(await loadCoach(user));
  if (!data.setup && !data.event) return null; // no plan: no request to the weather service
  if (!data.weather.alerts) {
    await forgetRain(true);
    return given ? loadForecast(homeRegionId) : null; // the screen still shows the indoor option
  }
  const today = todayTT();
  const goalHidden = await raceTakesPriority(user, dateOf(today)).catch(() => false);
  const dates = trainingDates(data, today, DAYS_AHEAD, goalHidden);
  const trainHour = trainHourOf(data);
  const hourly = await loadForecast(homeRegionId);
  const scheduled = await scheduleWeatherNotices({
    enabled: true, trainHour, hourly,
    days: [today, today + 1].map((d) => ({ date: dateOf(d), trainingDay: dates.includes(dateOf(d)) })),
  });
  const background = dates.length > 0 && await backgroundReadingOn(user);
  await setBackgroundRain(background ? { homeRegionId, dates, skip: scheduled ?? [], trainHour } : null);
  return hourly;
}

/** App start and every return to the app (app/(app)/_layout.tsx): never blocks or shows an error. */
export const refreshRainOnOpen = (user: string, homeRegionId: string | null) => refreshRain(user, homeRegionId).then(() => undefined, () => undefined);
