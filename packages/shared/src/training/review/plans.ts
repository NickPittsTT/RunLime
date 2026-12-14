import { z } from 'zod';
import { dateOf, day } from '../calendar';
import { generatePlan as schedule, type PlanInput, type Session } from '../plans';

function load(week: Session[]) {
  return week.reduce((sum, s) => sum + (s.type === 'race' ? 0 : s.durationS), 0);
}

function easy(date: string, durationS: number): Session {
  return { date, type: durationS ? 'easy' : 'rest', durationS };
}

/** Keep the race-aligned calendar. A short opening is a fraction of a baseline week. */
export function generatePlan(input: PlanInput) {
  const plan = schedule(input);
  const first = plan.weeks[0]!;
  const partial = first.length < 7 && plan.weeks.length > 1;
  const recentS = input.recent && Math.floor(input.recent.weeklyMinutes * 60);
  const needsBaseline = recentS !== undefined && recentS < input.runsPerWeek;
  const firstBlock = partial ? 1 : 0;
  const taperOnly = firstBlock === plan.weeks.length - 1;
  const scheduled = load(plan.weeks[firstBlock]!) / (taperOnly ? plan.settings.taper : 1);
  const baselineS = needsBaseline ? 0 : Math.min(recentS ?? Infinity, scheduled);
  if (needsBaseline) {
    plan.weeks = plan.weeks.map(week => week.map(s => s.type === 'race' ? s : easy(s.date, 0)));
  } else if (partial) {
    // Leave the last day free before the next block. A one-day lead-in is rest.
    const count = Math.min(first.length - 1, Math.ceil(first.length * input.runsPerWeek / 7));
    const seconds = count ? Math.floor(baselineS * first.length / (7 * count)) : 0;
    const slots = new Set(Array.from({ length: count }, (_, i) => Math.floor(i * (first.length - 1) / count)));
    plan.weeks[0] = first.map((s, i) => easy(s.date, slots.has(i) ? seconds : 0));
  }
  // Cap the first full block as well, including when rounding tiny targets.
  const original = { ...plan, baselineS, needsBaseline };
  return adaptPlan(original, [], input.today);
}

type Plan = ReturnType<typeof schedule> & { baselineS: number; needsBaseline: boolean };

/** Date-only adherence. Replay from the original schedule, never add a catch-up slot. */
export function adaptPlan(plan: Plan, completedSessions: string[], today: string): Plan {
  const now = dateOf(day.parse(today));
  const done = new Set(z.array(day).parse(completedSessions).map(dateOf));
  let budget = plan.baselineS;
  let restarting = false;
  const weeks = plan.weeks.map((week, index) => {
    const partial = index === 0 && week.length < 7 && plan.weeks.length > 1;
    const final = index === plan.weeks.length - 1;
    const planned = load(week);
    if (!planned) return week.slice();
    const cap = final ? Math.floor(budget * plan.settings.taper) : budget;
    const scale = Math.min(1, cap / planned);
    let kept = 0;
    const result = week.map((s): Session => {
      if (s.type === 'rest' || s.type === 'race') return s;
      const seconds = Math.floor(s.durationS * scale);
      if (done.has(s.date) || s.date >= now) kept += seconds;
      if (done.has(s.date) || s.date < now || scale === 1) return s;
      return easy(s.date, seconds);
    });
    if (!kept) {
      if (!restarting) budget = Math.floor(budget * plan.settings.restart);
      restarting = true;
    } else {
      // Normalise by scheduled exposure, never extrapolate a partial week above baseline.
      const growth = index === plan.weeks.length - 2 ? 0 : plan.settings.growth;
      budget = partial ? Math.floor(plan.baselineS * kept / planned) :
        Math.floor(kept * (1 + growth));
      restarting = false;
    }
    return result;
  });
  return { ...plan, weeks };
}
