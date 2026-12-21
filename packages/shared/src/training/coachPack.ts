import { coachRules, type CoachGoal, type CoachRules } from './coachRules';
import { planWeek, simulate, startState, nextState, type CoachSetup, type CoachWeek, type Note, type Session } from './coachPlan';
import { coachSamples } from './coachSamples';

/**
 * Trainer pack for Personal Coach v1 (owner message 2026-12-21-06 §6, map C-24). Built from `coach_rules` and the
 * real planner, so the pack and the app never disagree. Plain English, no code. `scripts/coach-trainer-pack.ts` writes
 * docs/phase-7/coach/TRAINER-PACK.md and .pdf; a test fails if the committed pack is out of date.
 */
type Block =
  | { h: 1 | 2 | 3; text: string }
  | { p: string }
  | { ul: string[] }
  | { table: { head: string[]; rows: string[][] } }
  | { pageBreak: true };

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const BLANK = '__________';
const sessionText = (s: Session) =>
  `${DAY[s.day]}: ${s.easyDay ? `easy brisk walk ${s.minutes} min` : s.text}${s.long ? ' (longer session)' : ''}`;
const weekText = (w: CoachWeek) => w.sessions.length ? w.sessions.map(sessionText).join('; ') : w.notes.map(n => coachRules.wording[n]).join(' ');
const noteText = (notes: Note[]) => notes.map(n => ({
  increase: 'Next week a little longer', stageUp: 'Next week: intervals move up', repeat: 'Next week repeats this week',
  hold: 'Next week the same (goal time reached)', stepBack: 'Next week steps back one week', restart: 'Coach asks the level question again',
  fastLoss: 'Fast-loss note; next week the same', lowWeight: 'Low-weight note; next week the same', pain: 'Coach pauses',
  needMoreTime: 'Next week the same; suggests more days or minutes',
} as Partial<Record<Note, string>>)[n] ?? n).join('; ');

export function trainerPackBlocks(activityNotice: { body: string; tick: string }, r: CoachRules = coachRules): Block[] {
  const b: Block[] = [];
  const goalName = (g: CoachGoal) => r.goals[g].name;
  b.push({ h: 1, text: 'RunLime Personal Coach v1: trainer pack' });
  b.push({ p: `Rules version: ${r.version} (${r.status}). Generated from the app's own rules and planner: every number and sample week below is exactly what the app does.` });
  b.push({ p: 'How to use this pack: write your changes in the "Change to" column or the margins, answer the questions on the last page, and return one marked-up copy. Your changes go into the rules table and a new pack is generated for a final check.' });

  b.push({ h: 2, text: '1. What Coach does and does not do' });
  b.push({ ul: [
    `Five goals: ${(Object.keys(r.goals) as CoachGoal[]).map(goalName).join(', ')}.`,
    'Builds a weekly plan of walks, walk-run intervals or easy runs from the person\'s answers: goal, days a week (2 to 6), minutes per session (20, 30, 45 or 60) and what they can do now.',
    'Adjusts every week from what the person did and how it felt ("How did that feel?" after each outing, and a weekly check-in).',
    'Weight loss through activity: builds towards 150 and then 300 minutes a week of moderate activity, shows calorie estimates, and a healthy pace guide of about 0.5 to 1 kg a week.',
    'Does NOT give diets, food plans, calorie-cutting targets, body labels or medical advice. It never shows a body mass index or "ideal weight".',
    'Does NOT add a second plan when a race plan or First 5K is in use: it points to that plan.',
    'Pauses itself when the person reports pain or feeling unwell, and tells them to seek medical advice.',
    'Everything the person enters stays on their phone. It is never sent to RunLime, other people, or crash reports.',
  ] });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '2. Every rule and number' });
  const rows: string[][] = [];
  const row = (rule: string, value: string | number) => rows.push([rule, String(value), BLANK]);
  row('Days a week the person can choose', `${r.setup.daysMin} to ${r.setup.daysMax}`);
  row('Minutes per session the person can choose', r.setup.sessionMinutes.join(', '));
  for (const [answer, level] of Object.entries(r.levelFromAnswer)) row(`Start level for the answer "${answer.replace(/_/g, ' ')}"`, `Level ${level}`);
  for (const l of r.levels) row(`Level ${l.id} (${l.name}): week 1 session length`, `${l.startSessionMinutes} min (never more than the person chose)`);
  row('Higher starting weight: start one level lower (worked out from weight and height, never shown or named)', `body mass index ${r.adjustment.bodyMassIndexFrom} or more`);
  row('Age band that starts one level lower', r.adjustment.ageBands.join(', '));
  row('Adjusted people: qualifying weeks before the next interval stage', r.adjustment.weeksPerStage);
  row('Others: qualifying weeks before the next interval stage', r.progression.weeksPerStage);
  row('Largest weekly increase in minutes', `${Math.round(r.progression.maxWeeklyIncrease * 100)} %`);
  row('A qualifying week (allows an increase)', 'Every session done and the worst answer "easy" or "manageable"');
  row('A week repeats when', '"Hard", or any session missed (missed sessions are never added to later weeks)');
  row('Never raise minutes and intervals in the same week', r.progression.oneChangeAtATime ? 'Yes (alternates)' : 'No');
  row('Walkers on a running goal move to intervals after', `${r.progression.walkToRunAfterWeeks} qualifying weeks with sessions of ${r.progression.walkToRunSessionMinutes}+ min`);
  row('Days without an outing before the plan steps back one week', r.breaks.stepBackAfterDays);
  row('Days without an outing before Coach asks the level question again', r.breaks.restartAfterDays);
  for (const [n, days] of Object.entries(r.week.dayPatterns)) row(`Session days for ${n} days a week`, days.map(d => DAY[d]).join(', '));
  row('On running goals, the day after a running day is an easy brisk walk', r.week.noRunDaysInARow ? 'Yes' : 'No');
  row('Warm-up and cool-down walk in each run or walk-run session', `${r.week.warmUpMinutes} min each`);
  for (const g of Object.keys(r.goals) as CoachGoal[]) if (g !== 'first_5k') row(`${goalName(g)}: weekly ceiling`, g === 'lose_weight' ? `${r.loseWeight.firstTarget} min, then ${r.loseWeight.secondTarget} min` : `${r.goals[g].weeklyCeiling} min`);
  row('Run further: the longer session is longer by', `${Math.round(r.longSessionExtra * 100)} % (never past the chosen session length)`);
  row('Weight loss: weeks held at 150 minutes before building towards 300', r.loseWeight.holdWeeks);
  row('Weight loss: walkers (levels 1 and 2) move on to intervals', r.loseWeight.walkersMoveToWalkRun ? 'Yes' : 'No, brisk walking');
  row('Healthy pace guide shown', `${r.loseWeight.paceGuideKg[0]} to ${r.loseWeight.paceGuideKg[1]} kg a week`);
  row('Fast-loss note when weight falls faster than', `${r.loseWeight.fastLossKgPerWeek} kg a week for ${r.loseWeight.fastLossWeeks} weeks in a row`);
  row('Low-weight note (never shown or named as a number)', `body mass index under ${r.loseWeight.lowBodyMassIndex}`);
  row('Calorie estimate speeds (walk / run)', `${r.calories.walkKmh} km/h / ${r.calories.runKmh} km/h, ACSM equations as in the run tracker`);
  row('Calorie estimate weight when none is given', `${r.calories.defaultKg} kg`);
  row('Emergency numbers (Trinidad and Tobago)', `Ambulance ${r.emergency.ambulance}, police ${r.emergency.police}, fire ${r.emergency.fire}${r.emergency.confirmed ? '' : ' (to be confirmed before release)'}`);
  b.push({ table: { head: ['Rule', 'Now', 'Change to'], rows } });
  b.push({ h: 3, text: 'Interval stages' });
  b.push({ table: { head: ['Stage', 'Intervals', 'Change to'], rows: r.stages.map(s => [String(s.stage), s.label, BLANK]) } });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '3. The six start levels: weeks 1 to 4' });
  b.push({ p: 'Each level shown for a person on the "Start running" goal (levels 1 to 5) or "Run further" goal (level 6), 3 days a week, 30 minutes (60 for level 6), completing every session and rating each week manageable. Level 4 is where a person who can run 10 minutes starts if they are 60+ or at a higher starting weight; they also move up intervals more slowly.' });
  const levelSetups: [number, CoachSetup][] = [
    [1, { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'cant_walk_30', readiness: {}, acceptedRisk: false }],
    [2, { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'walk_30', readiness: {}, acceptedRisk: false }],
    [3, { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false }],
    [4, { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_10', ageBand: '60+', readiness: {}, acceptedRisk: false }],
    [5, { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_10', readiness: {}, acceptedRisk: false }],
    [6, { goal: 'run_further', days: 3, sessionMinutes: 60, level: 'run_30', readiness: {}, acceptedRisk: false }],
  ];
  for (const [id, s] of levelSetups) {
    const level = r.levels[id - 1]!;
    if (startState(s, r).level !== id) throw new Error(`level ${id} sample does not start at level ${id}`);
    b.push({ h: 3, text: `Level ${id}: ${level.name}` });
    b.push({ table: { head: ['Week', 'Minutes', 'Sessions'], rows: simulate(s, 4, {}, r).map(w => [String(w.plan.week), String(w.plan.weeklyMinutes), weekText(w.plan)]) } });
  }

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '4. Six sample people: their first 8 weeks' });
  b.push({ p: 'Generated by the app\'s own planner. "What happens next" is the planner\'s decision at the end of that week. Calorie estimates are shown to people on the weight-loss goal only.' });
  for (const person of coachSamples) {
    b.push({ h: 3, text: `(${person.id}) ${person.who}` });
    const start = startState(person.setup, r);
    const asked = r.levelFromAnswer[person.setup.level];
    const adjusted = !start.adjusted ? '' : start.level < asked
      ? ', one level lower than their answer (higher starting weight or age 60+)'
      : ' (already the gentlest level, so the higher-weight or age adjustment does not lower it)';
    b.push({ p: `${person.story} Starts at level ${start.level} (${r.levels[start.level - 1]!.name})${adjusted}.` });
    const kcal = person.setup.goal === 'lose_weight';
    b.push({ table: {
      head: ['Week', 'Minutes', ...(kcal ? ['kcal (estimate)'] : []), 'Sessions', 'What happens next'],
      rows: simulate(person.setup, 8, person.logs, r).map(w => [
        String(w.plan.week), String(w.plan.weeklyMinutes), ...(kcal ? [String(w.plan.kcal)] : []), weekText(w.plan), noteText(w.notes),
      ]),
    } });
  }
  // A pain answer, for completeness: Coach pauses; resuming starts one week back.
  const pain = nextState(coachSamples[1]!.setup, startState(coachSamples[1]!.setup, r), { done: 1, feels: ['pain'], daysOff: 0 }, [], r);
  b.push({ p: `If any person answers "Pain or unwell": ${noteText(pain.notes)}, shows "${r.wording.pain}" and stays paused until they choose Resume; the plan then restarts one week back. Plan while paused: ${weekText(planWeek(coachSamples[1]!.setup, pain.state, r))}` });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '5. Everything the person reads' });
  const words: string[][] = [
    ['Activity notice at sign-up (every account; draft for counsel review)', `${activityNotice.body} Tick: "${activityNotice.tick}"`, BLANK],
    ...Object.entries(r.wording).filter(([k]) => !['caveatVersion', 'feelOptions', 'caloriesLabel'].includes(k)).map(([k, v]) => [k, String(v), BLANK]),
    ['feelOptions', Object.values(r.wording.feelOptions).join(' / '), BLANK],
    ...r.readiness.map(q => [`Readiness question (${q.id})`, q.text, BLANK]),
  ];
  b.push({ table: { head: ['Where', 'Text', 'Change to'], rows: words } });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '6. Questions for the trainer' });
  b.push({ ul: [
    'Start levels: are the week 1 session lengths right (level 1 at 15 minutes, levels 2 and 3 at 20, level 4 and 5 at 25, level 6 at 30)?',
    'Is starting one level lower for a higher starting weight or age 60+ right? Should it also apply to other age bands?',
    'Is "at most 10 % more a week, only after a completed week that felt easy or manageable" right for walkers as well as runners?',
    'Is "never raise minutes and intervals in the same week (alternate)" right?',
    'Are the interval stages and their order right? Should any stage be split or skipped?',
    'Walkers on a running goal: move to intervals after 2 qualifying weeks with 20-minute sessions. Right?',
    'Weight loss: should walkers (levels 1 and 2) stay on brisk walking, or move to intervals later?',
    'Weekly ceilings: walk more 150, start running 120, run further 200, weight loss 150 then 300. Right?',
    'Breaks: step back one week after 7 days without an outing, ask the level again after 14. Right?',
    'Is the readiness check wording clear and complete? Anything to add (for example recent surgery or diabetes)?',
    'Is the "pain or unwell" wording right? Please confirm the emergency numbers (ambulance 811, police 999, fire 990).',
    'Calorie estimates: are walking 5 km/h and easy running 8 km/h sensible defaults?',
    'Fast-loss note at more than 1 kg a week for two weeks in a row: right threshold?',
    'Anything a beginner in Trinidad and Tobago\'s heat should be told in the plan (the app also has a separate Heat guide)?',
  ] });
  b.push({ p: 'Trainer name: __________________   Date: __________   Signature: __________________' });
  return b;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cell = (s: string) => s.replace(/\|/g, '\\|');
export function trainerPackMarkdown(blocks: Block[]) {
  return blocks.map(x => {
    if ('h' in x) return `${'#'.repeat(x.h)} ${x.text}`;
    if ('p' in x) return x.p;
    if ('ul' in x) return x.ul.map(i => `- ${i}`).join('\n');
    if ('table' in x) return [`| ${x.table.head.join(' | ')} |`, `|${x.table.head.map(() => '---').join('|')}|`,
      ...x.table.rows.map(r => `| ${r.map(cell).join(' | ')} |`)].join('\n');
    return '';
  }).filter(Boolean).join('\n\n') + '\n';
}
export function trainerPackHtml(blocks: Block[]) {
  const body = blocks.map(x => {
    if ('h' in x) return `<h${x.h}>${esc(x.text)}</h${x.h}>`;
    if ('p' in x) return `<p>${esc(x.p)}</p>`;
    if ('ul' in x) return `<ul>${x.ul.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
    if ('table' in x) return `<table><thead><tr>${x.table.head.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${
      x.table.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    return '<div class="break"></div>';
  }).join('\n');
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>RunLime Coach trainer pack</title><style>
body{font-family:Helvetica,Arial,sans-serif;font-size:10.5pt;color:#111;line-height:1.4}
h1{font-size:20pt;color:#0b5d2a}h2{font-size:15pt;color:#0b5d2a;border-bottom:2px solid #0b5d2a;padding-bottom:2px}h3{font-size:12pt;margin-top:14px;page-break-after:avoid}
table{border-collapse:collapse;width:100%;margin:6px 0 12px}th,td{border:1px solid #999;padding:4px 6px;vertical-align:top;text-align:left}
th{background:#e6f2ea}tr{page-break-inside:avoid}.break{page-break-after:always}li{margin:3px 0}
</style></head><body>${body}</body></html>`;
}

/** The activity notice text as the migration stores it (the single source for the settings row). */
export function activityNoticeFromSql(sql: string) {
  const field = (name: string) => {
    const m = new RegExp(`'${name}', '((?:[^']|'')*)'`).exec(sql);
    if (!m) throw new Error(`activity notice ${name} not found`);
    return m[1]!.replace(/''/g, "'");
  };
  return { body: field('body'), tick: field('tick') };
}
