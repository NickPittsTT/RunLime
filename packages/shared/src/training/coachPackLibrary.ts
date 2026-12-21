import { coachSamples } from './coachSamples';
import { simulate } from './coachPlan';
import { coachRules, type CoachGoal, type CoachRules } from './coachRules';
import { challengeText } from './journey';
import { coachLibrary, type CoachModule } from './content/library';
import { moduleMinutes } from './content/sessions';
import { seasonWindows } from './seasons';

/** Trainer pack, second half (owner message 2026-12-21-11 §10): the whole library, seasons and everything after 6 months. */
export type Block =
  | { h: 1 | 2 | 3; text: string }
  | { p: string }
  | { ul: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { pageBreak: true };
export const BLANK = '__________';
const words = (s: string) => s.replace(/[-_]/g, ' ');
const nice = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

type Step = { text: string; durationS?: number; distanceM?: number; reps?: number; exercise?: string };
function stepText(s: Step): string {
  const n = s.durationS !== undefined ? (s.durationS % 60 ? `${s.durationS} s` : `${s.durationS / 60} min`) : s.distanceM !== undefined ? `${s.distanceM} m` : `${s.reps} times`;
  const name = s.exercise ? coachLibrary().exercises.find((e) => e.id === s.exercise)?.name : undefined;
  return `${n}: ${name ? `${name}. ` : ''}${s.text}`;
}
function levelSteps(l: CoachModule['levels'][number]): string {
  return l.steps.map((s) => ('repeat' in s ? `${s.repeat} rounds of [${s.steps.map(stepText).join(' / ')}]` : stepText(s))).join(' → ');
}

/** Programme, layering, plateau, library and after-6-months numbers, for section 2. */
export function programmeRuleRows(r: CoachRules): [string, string][] {
  const p = r.programme;
  const j = r.journey;
  const pct = (n: number) => `${Math.round(n * 100)} %`;
  return [
    ['Programme lengths (days)', `${p.lengthsDays.join(', ')} (${p.defaultDays} suggested), in ${p.blockDays}-day blocks with a review after each`],
    ['Lighter week', `every ${p.lighterEvery}th week at ${pct(p.lighterShare)} of the minutes, no hard run and no other change; no session under ${p.minSessionMinutes} min`],
    ['Full rest days', `at least ${p.restDaysMin} a week`],
    ...(Object.keys(r.goals) as CoachGoal[]).filter((g) => (r.goals[g].strength as readonly number[]).length > 0).map((g): [string, string] =>
      [`${r.goals[g].name}: strength sessions a week, block by block`, (r.goals[g].strength as readonly number[]).join(', ')]),
    ['Strength session', `${p.strengthMinutes} min, on days without a hard run; never more than ${p.strengthMaxPerWeek} a week`],
    ['Hard runs (intervals, tempo, hills, fartlek in turn)', `only at the last interval stage, after ${p.hardFromQualifyingWeeks} qualifying weeks there; ${p.hardMaxPerWeek} a week (Run further: ${p.runFurtherHardMax} from week ${p.runFurtherSecondFromWeek}); never two hard days in a row`],
    ...Object.values(p.hardSessions).map((h): [string, string] => [`${h.label}: fast / easy part`, `${h.fast} s / ${h.easy ? `${h.easy} s` : 'none (one steady part)'}, ${words(h.effort)}`]),
    ['Weight plateau', `weight within ${p.flatKg} kg over ${p.plateauWeeks} weeks with the sessions done: the mix changes (${p.mixes.slice(1).map(words).join(', then ')}), not just more minutes, with a calm note`],
    ['Power-walk intervals: fast / easy walk', `${p.powerWalk.fast} s / ${p.powerWalk.easy} s`],
    ['Long-term modules open', `after ${r.library.longTermUnlockDays} days on Coach, or from day one for ${r.library.dayOneAbilities.join(' and ')} runners`],
    ['"Your 6 months" review', `from day ${j.reviewDays}; compares the first and last ${j.compareWeeks} weeks`],
    ['"You\'re ready for a …" (longest single run in the last weeks)', `${Object.entries(j.readyKm).map(([d, km]) => `${d}: ${km} km`).join(', ')}; last ${j.readyWeeks} weeks; runs measured by GPS only; never the marathon`],
    ['"Level up" goes to', (Object.entries(j.levelUp) as [CoachGoal, CoachGoal][]).map(([a, z]) => `${r.goals[a].name} → ${r.goals[z].name}`).join('; ')],
    ['Carrying on from today\'s level: most the first week may rise', pct(j.carryIncrease)],
    ['Maintenance mixes, in turn', j.maintenanceMixes.map(words).join(', ')],
    ['Maintenance nudge', `${j.dropWeeks} full weeks running below ${pct(j.dropShare)} of the usual ${j.usualWeeks} weeks, or falling every week; never if the usual week is under ${j.usualMinimum} min`],
    ['Yearly review shown', `${j.yearlyFrom} to ${j.yearlyTo} (month-day)`],
    ['Sessions the person logs (swim, bike, dance)', `${j.logMinutes.min} to ${j.logMinutes.max} minutes, and how it felt`],
    ['Personal milestones', r.library.milestonesDefaultOn ? 'on by default' : 'off until the person turns them on; never on boards'],
  ];
}

/** Weight flat for weeks: the plateau rule at work (sample person e, weight entered every week). */
export function plateauBlocks(r: CoachRules): Block[] {
  const e = coachSamples[4]!;
  const logs = Object.fromEntries(Array.from({ length: 14 }, (_, i) => [i + 1, { weightKg: 92 }]));
  const weeks = simulate({ ...e.setup, programmeDays: 180 }, 14, logs, r);
  return [
    { h: 3, text: 'Weight plateau: the same person (e), weight flat at 92 kg' },
    { p: `All sessions done, weight entered every week and not moving. ${r.wording.plateau}` },
    { table: { head: ['Week', 'Minutes', 'Sessions'], rows: weeks.map((w) => [String(w.plan.week) + (w.plan.lighter ? ' (lighter)' : ''), String(w.plan.weeklyMinutes), w.plan.sessions.map((s) => s.text).join('; ')]) } },
  ];
}

export function libraryBlocks(r: CoachRules = coachRules): Block[] {
  const b: Block[] = [];
  const lib = coachLibrary();
  const modules = lib.modules;
  const name = (id: string) => lib.moduleById.get(id)?.name ?? id;

  b.push({ pageBreak: true }, { h: 2, text: '4f. Module library' });
  b.push({ p: `${modules.length} modules, each with three levels. "Core" is there from day one; "long-term" opens after 6 months (or from day one for advanced and expert runners). Every level also says: "${modules[0]!.levels[0].stopIf}"` });
  for (const library of ['core', 'long-term'] as const) for (const m of modules.filter((x) => x.library === library)) {
    b.push({ h: 3, text: `${m.name} (${library}, ${words(m.type)})` });
    const needs = (m.equipment ?? []).filter((x) => x !== 'none');
    b.push({ p: [m.summary, needs.length ? `Needs: ${needs.map(words).join(', ')}.` : '', m.hydration ?? '', m.replaces ? `Rainy-day swap for: ${m.replaces.map(name).join(', ')}.` : '',
      m.eventOnly ? `Only inside ${m.eventOnly.distances.join(', ')} race plans for ${m.eventOnly.abilities.join(' and ')} runners.` : ''].filter(Boolean).join(' ') });
    b.push({ table: { head: ['Level', 'About', 'Steps', 'Effort', 'Safety', 'Change to'], rows: m.levels.map((l) => [String(l.level), `${moduleMinutes(m, l.level)} min`, levelSteps(l), `${words(l.effort)}. ${l.effortText}`, l.safety, BLANK]) } });
  }

  b.push({ pageBreak: true }, { h: 2, text: '4g. Exercise pages' });
  for (const e of lib.exercises) {
    b.push({ h: 3, text: `${e.name} (${words(e.area)})` });
    b.push({ ul: [...e.how.map((h, i) => `${i + 1}. ${h}`), `Common mistakes: ${e.mistakes.join(' ')}`, `Easier: ${e.easier}`, `Harder: ${e.harder}`, `Safety: ${e.safety}`, `Change to: ${BLANK}`] });
  }

  b.push({ pageBreak: true }, { h: 2, text: '4h. MET values and sources' });
  b.push({ p: 'MET compares an activity with sitting still. Calories = MET × weight in kg × hours: estimates only. Codes are activity codes of the Compendium of Physical Activities. Walking and running calories in plans use the ACSM equations at the speeds in section 2.' });
  const met = new Map<string, { met: number; used: Set<string> }>();
  for (const m of modules) for (const l of m.levels) {
    const key = `${l.compendiumCode}|${l.met}`;
    met.set(key, { met: l.met, used: (met.get(key)?.used ?? new Set<string>()).add(`${m.name} ${l.level}`) });
  }
  b.push({ table: { head: ['Compendium code', 'MET', 'Used by (module and level)', 'Change to'], rows: [...met].sort(([a], [z]) => a.localeCompare(z, 'en', { numeric: true })).map(([k, v]) => [k.split('|')[0]!, String(v.met), [...v.used].join(', '), BLANK]) } });
  const j = r.journey;
  b.push({ table: { head: ['Logged afterwards by the person', 'MET', 'Change to'], rows: [...Object.entries(j.crossTrainingMet).map(([id, v]) => [name(id), String(v), BLANK]), ['Other cross-training', String(j.otherMet), BLANK], ['Mobility', String(j.mobilityMet), BLANK], ['Strength in plans (code 02054)', String(r.programme.strengthMet), BLANK]] } });

  b.push({ pageBreak: true }, { h: 2, text: '4i. Focus programmes (6 to 8 weeks, long-term)' });
  b.push({ p: 'A focus programme takes the place of the weekly plan while it runs. The person moves on, or repeats a week, when they choose.' });
  for (const p of lib.programmes) {
    b.push({ h: 3, text: `${p.name} (${p.weeks} weeks)` }, { p: `${p.purpose} Suits: ${p.suits} Offered after: ${p.goals.map((g) => r.goals[g].name).join(', ')}.` });
    b.push({ table: { head: ['Week', 'Focus', 'Sessions (module, level)', 'Change to'], rows: p.outline.map((w) => [`${w.week}${w.lighter ? ' (lighter)' : ''}`, w.focus, w.sessions.map((s) => `${name(s.module)} ${s.level}${s.note ? `: ${s.note}` : ''}`).join(' / '), BLANK]) } });
  }

  b.push({ pageBreak: true }, { h: 2, text: '4j. Seasons' });
  b.push({ p: 'Personal and opt-in; never on boards. Dates for 2027 to 2029 come from the checked table; later years are worked out from Easter. An admin can move a season for one year.' });
  b.push({ table: { head: ['Season', '2027', '2028', '2029', 'Change to'], rows: r.seasons.order.map((id) => [lib.seasons.find((s) => s.id === id)!.name, ...[2027, 2028, 2029].map((y) => { const w = seasonWindows(y, [], r).find((x) => x.id === id); return w ? `${nice(w.from)} to ${nice(w.to)}` : '–'; }), BLANK]) } });
  for (const s of lib.seasons) {
    b.push({ h: 3, text: s.name }, { p: [s.intro, s.focus, s.hydration ?? ''].filter(Boolean).join(' ') });
    b.push({ table: { head: ['Example week', 'Sessions', 'Change to'], rows: s.exampleWeeks.map((w) => [w.title, w.sessions.map((x) => `${name(x.module)} ${x.level}${x.note ? `: ${x.note}` : ''}`).join(' / '), BLANK]) } });
  }

  b.push({ pageBreak: true }, { h: 2, text: '4k. After 6 months, reviews, milestones and monthly challenges' });
  b.push({ p: 'All personal: nothing here counts for boards or race badges. After 6 months the person sees "Your 6 months" and then "What\'s next?": keep going, level up, train for an event, a new goal, or a new twist.' });
  b.push({ h: 3, text: 'Questions in the reviews' }, { table: { head: ['Review', 'Questions', 'Change to'], rows: lib.reviewHeadings.map((x) => [x.title, x.headings.map((h) => h.title).join(' / '), BLANK]) } });
  b.push({ h: 3, text: '"What\'s next?" ideas' }, { table: { head: ['Idea', 'Text', 'Offered after', 'Change to'], rows: lib.nextPaths.map((x) => [x.name, x.description, x.after.map((g) => r.goals[g].name).join(', '), BLANK]) } });
  b.push({ h: 3, text: 'Monthly challenges (two-year cycle from ' + j.challengeCycleStart + ')' });
  const month = (m: number) => new Date(Date.UTC(2027, m - 1, 15)).toLocaleDateString('en-GB', { month: 'long', timeZone: 'UTC' });
  b.push({ table: { head: ['Month', 'Name', 'Text', 'Target', 'Safety', 'Change to'], rows: lib.challenges.map((c) => [`Year ${c.year}, ${month(c.month)}`, c.name, c.description, challengeText(c, c.target.amount).replace(/^\S+ of /, ''), c.safety ?? '', BLANK]) } });
  b.push({ h: 3, text: 'Personal milestones' });
  b.push({ table: { head: ['Milestone', 'When', 'Message', 'Change to'], rows: lib.milestones.map((m) => [m.name, `${words(m.rule.measure)}: ${m.rule.amount}`, [m.description, ...(m.variants ?? []).map((v) => v.text)].join(' / '), BLANK]) } });
  b.push({ h: 3, text: 'Spoken reflections (the phone\'s own voice, only when the person presses Listen)' });
  b.push({ table: { head: ['After', 'Transcript', 'Change to'], rows: lib.speeches.map((s) => [lib.milestones.find((m) => m.id === s.milestone)?.name ?? s.milestone, s.transcript, BLANK]) } });

  b.push({ pageBreak: true }, { h: 2, text: '4l. Spoken cues' });
  b.push({ p: 'The phone picks one line each time and avoids repeating the last one. {exercise} and {n} are filled in.' });
  for (const c of lib.cueScripts) b.push({ h: 3, text: `${words(c.id)} (for ${words(c.for)})` }, { table: { head: ['Moment', 'Lines', 'Change to'], rows: Object.entries(c.cues).map(([k, v]) => [words(k), (v ?? []).join(' / '), BLANK]) } });
  return b;
}
