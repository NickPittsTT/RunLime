import { z } from 'zod';
import { dateOf, day, raceKm } from './calendar';

const request = z.object({
  today: day, raceDate: day, distanceKm: raceKm,
  level: z.enum(['beginner', 'intermediate']),
  runsPerWeek: z.int().min(2).max(5),
  recent: z.object({ weeklyMinutes: z.number().nonnegative() }).optional(),
  settings: z.object({
    growth: z.number().min(0).max(0.1).default(0.08),
    taper: z.number().positive().lt(1).default(0.5),
    restart: z.number().positive().max(1).default(0.7),
    maxDays: z.int().positive().default(730),
  }).prefault({}),
});
export type PlanInput = z.input<typeof request>;
export type Session = { date: string } & (
  | { type: 'easy' | 'long' | 'tempo' | 'intervals' | 'rest'; durationS: number }
  | { type: 'race'; distanceKm: number }
);

export function generatePlan(input: PlanInput) {
  const { today, raceDate, distanceKm, runsPerWeek, level, recent, settings } = request.parse(input);
  const days = raceDate - today;
  if (days < 0 || days > settings.maxDays) throw new RangeError('Check the race date');
  const raceReady = days < 21;
  const beginner = level === 'beginner';
  const ceiling = runsPerWeek * (distanceKm === 5 ? 35 : distanceKm === 10 ? 45 : 60);
  const baseline = recent?.weeklyMinutes || runsPerWeek * (beginner ? 18 : 28);
  let volume = Math.round(Math.min(ceiling, baseline) * 60);
  const weeks: Session[][] = [];

  // Align backwards so the final seven days always include the taper and race.
  for (let start = raceDate - Math.floor(days / 7) * 7 - 6; start <= raceDate; start += 7) {
    const final = start + 6 === raceDate;
    const count = runsPerWeek - Number(final);
    const slots = Array.from({ length: count }, (_, i) => Math.floor(i * (final ? 5 : 7) / count));
    const weighted = !final && !raceReady;
    const unit = (volume * (final ? settings.taper : 1)) / (count + (weighted ? 0.5 : 0));
    const week: Session[] = [];
    for (let d = Math.max(today, start); d < start + 7; d++) {
      const date = dateOf(d);
      const i = slots.indexOf(d - start);
      if (d === raceDate) week.push({ date, type: 'race', distanceKm });
      else if (i < 0) week.push({ date, type: 'rest', durationS: 0 });
      else {
        const long = weighted && i === count - 1;
        const quality = weighted && !beginner && i === 0;
        const type = long ? 'long' : quality ? (weeks.length % 2 ? 'tempo' : 'intervals') : 'easy';
        week.push({ date, type, durationS: Math.max(1, Math.floor(unit * (long ? 1.5 : 1))) });
      }
    }
    weeks.push(week);
    if (week.length === 7 && !raceReady && start + 13 < raceDate) volume = Math.min(ceiling * 60, Math.floor(volume * (1 + settings.growth)));
  }
  return { weeks, raceReady, settings };
}
export type Plan = ReturnType<typeof generatePlan>;

/** Pass the original plan and dates of completed sessions. A date can count once. */
export function adaptPlan(plan: Plan, completedSessions: string[], today: string): Plan {
  const done = new Set(z.array(day).parse(completedSessions).map(dateOf));
  const now = dateOf(day.parse(today));
  let previous: number | undefined;
  let restarting = false;
  let missed = false;
  const weeks = plan.weeks.map((week, index) => {
    const training = week.filter(s => s.type !== 'race');
    const planned = training.reduce((sum, s) => sum + s.durationS, 0);
    if (!planned) return week.slice();
    const final = index === plan.weeks.length - 1;
    const factor = final ? plan.settings.taper : restarting ? 1 : 1 + plan.settings.growth;
    const budget = !missed || previous === undefined ? planned : Math.min(planned, Math.floor(previous * factor));
    const scale = budget / planned;
    let actual = 0;
    const adapted = week.map((s): Session => {
      if (s.type === 'race' || s.type === 'rest') return s;
      // Reconstruct the reduced target even for past completions, leaving history untouched.
      const durationS = Math.floor(s.durationS * scale);
      if (done.has(s.date) || s.date >= now) actual += durationS;
      else if (week.length === 7) missed = true;
      if (s.date < now || done.has(s.date)) return s;
      return { ...s, durationS, type: !durationS ? 'rest' : scale < 1 ? 'easy' : s.type };
    });
    // Apply the restart reduction once per gap, even after several blank weeks.
    if (week.length === 7) {
      previous = actual || (restarting ? budget : Math.floor(budget * plan.settings.restart));
      restarting = !actual;
    }
    return adapted;
  });
  return { ...plan, weeks };
}
