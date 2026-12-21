import { coachRules, type CoachGoal, type CoachRules } from './coachRules';
import { planWeek, simulate, startState, nextState, sessionWorkout, swapSession, type CoachSetup, type CoachWeek, type Note, type Session } from './coachPlan';
import { coachSamples } from './coachSamples';
import { weightTarget } from './coachTargets';
import { eventPlan, type EventInput } from './eventPlan';
import { planCatalogue } from './planCatalogue';
import { coachLibrary } from './content/library';
import { BLANK, libraryBlocks, plateauBlocks, programmeRuleRows, type Block } from './coachPackLibrary';
import { moduleMinutes } from './content/sessions';

/**
 * Trainer pack for Personal Coach v1 (owner message 2026-12-21-06 §6, map C-24). Built from `coach_rules` and the
 * real planner, so the pack and the app never disagree. Plain English, no code. `scripts/coach-trainer-pack.ts` writes
 * docs/phase-7/coach/TRAINER-PACK.md and .pdf; a test fails if the committed pack is out of date.
 */
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const sessionText = (s: Session) =>
  `${DAY[s.day]}: ${s.easyDay ? `easy brisk walk ${s.minutes} min` : s.text}${s.long ? ' (longer session)' : ''}`;
const weekText = (w: CoachWeek) => w.sessions.length ? w.sessions.map(sessionText).join('; ') : w.notes.map(n => coachRules.wording[n]).join(' ');
const noteText = (notes: Note[]) => notes.map(n => ({
  increase: 'Next week a little longer', stageUp: 'Next week: intervals move up', repeat: 'Next week repeats this week',
  hold: 'Next week the same (goal time reached)', stepBack: 'Next week steps back one week', restart: 'Coach asks the level question again',
  fastLoss: 'Fast-loss note; next week the same', lowWeight: 'Low-weight note; next week the same', pain: 'Coach pauses',
  needMoreTime: 'Next week the same; suggests more days or minutes',
  lighterDone: 'Lighter week done; the plan picks up again', strengthAdded: 'Next week adds a strength session', hardAdded: 'Next week adds a harder run',
  plateau: 'Weight held steady: the mix of sessions changes', programmeEnd: 'Programme finished: "What\'s next?"',
} as Partial<Record<Note, string>>)[n] ?? n).join('; ');

export function trainerPackBlocks(activityNotice: { body: string; tick: string }, r: CoachRules = coachRules): Block[] {
  const b: Block[] = [];
  const goalName = (g: CoachGoal) => r.goals[g].name;
  b.push({ h: 1, text: 'RunLime Personal Coach v1: trainer pack' });
  b.push({ p: `Rules version: ${r.version} (${r.status}). Generated from the app's own rules and planner: every number and sample week below is exactly what the app does.` });
  b.push({ p: 'Short on time? Sections 1, 2 and 6 are the rules and the questions. The rest is reference: sample people (4), race plans (4c), catalogue (4d), rainy days (4e), modules (4f), exercises (4g), MET (4h), focus programmes (4i), seasons (4j), reviews and milestones (4k), spoken cues (4l) and every text (5).' });
  b.push({ p: 'How to use this pack: write your changes in the "Change to" column or the margins, answer the questions on the last page, and return one marked-up copy. Your changes go into the rules table and a new pack is generated for a final check.' });

  b.push({ h: 2, text: '1. What Coach does and does not do' });
  b.push({ ul: [
    `${['Zero','One','Two','Three','Four','Five','Six','Seven','Eight'][Object.keys(r.goals).length]} goals: ${(Object.keys(r.goals) as CoachGoal[]).map(goalName).join(', ')}.`,
    'Builds a weekly plan of walks, walk-run intervals or easy runs from the person\'s answers: goal, days a week (2 to 6), minutes per session (20, 30, 45 or 60) and what they can do now.',
    'Programmes of 90 to 180 days in 30-day blocks, with a review after each block. Growth comes in layers, one change at a time: more minutes, then a new kind of session, then a harder level, then one more session.',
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
  for (const g of Object.keys(r.goals) as CoachGoal[]) if (g !== 'train_for_event') row(`${goalName(g)}: weekly ceiling`, g === 'lose_weight' ? `${r.loseWeight.firstTarget} min, then ${r.loseWeight.secondTarget} min` : `${r.goals[g].weeklyCeiling} min`);
  row('Run further: the longer session is longer by', `${Math.round(r.longSessionExtra * 100)} % (never past the chosen session length)`);
  row('Weight loss: weeks held at 150 minutes before building towards 300', r.loseWeight.holdWeeks);
  row('Weight loss: walkers (levels 1 and 2) are offered easy running (never moved to it)', r.loseWeight.walkersOfferWalkRun ? `Yes: after ${r.loseWeight.offerAfterWeeks} qualifying weeks with ${r.loseWeight.offerSessionMinutes}+ min walks; "no" is asked again after ${r.loseWeight.askAgainWeeks} weeks` : 'No, brisk walking');
  for (const [rule, value] of programmeRuleRows(r)) row(rule, value);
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
  b.push({ h: 2, text: '4. Six sample people across 180 days' });
  b.push({ p: 'Generated by the app\'s own planner: 26 weeks, a 180-day programme. "What happens next" is the planner\'s decision at the end of that week. Calorie estimates are shown to people on the weight-loss goal only.' });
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
      rows: simulate({ ...person.setup, programmeDays: 180 }, 26, person.logs, r).map(w => [
        `${w.plan.week}${w.plan.lighter ? ' (lighter)' : ''}`, String(w.plan.weeklyMinutes), ...(kcal ? [String(w.plan.kcal)] : []), weekText(w.plan), noteText(w.notes),
      ]),
    } });
  }
  b.push(...plateauBlocks(r));
  // A pain answer, for completeness: Coach pauses; resuming starts one week back.
  const pain = nextState(coachSamples[1]!.setup, startState(coachSamples[1]!.setup, r), { done: 1, feels: ['pain'], daysOff: 0 }, [], r);
  b.push({ p: `If any person answers "Pain or unwell": ${noteText(pain.notes)}, shows "${r.wording.pain}" and stays paused until they choose Resume; the plan then restarts one week back. Plan while paused: ${weekText(planWeek(coachSamples[1]!.setup, pain.state, r))}` });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '4b. Coached sessions, swaps and the weight-loss running offer' });
  b.push({ p: 'Any session in the current week can be started from the plan with "Start this session". The run screen opens with the session loaded as a guided workout; the phone speaks each cue and vibrates, also with the screen locked and even when the person has spoken updates turned off. The saved outing is linked to that session automatically (no "I did this" needed) and "How did that feel?" is asked on the summary. The timings below come from the same code the app uses.' });
  const mm = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
  const cueTable = (x: Session) => {
    const w = sessionWorkout(x, r);
    const total = w.steps.reduce((t, st) => t + ('durationS' in st ? st.durationS : 0), 0);
    const rows: string[][] = [];
    let at = 0;
    for (const st of w.steps) {
      const len = 'durationS' in st ? st.durationS : 0;
      rows.push([mm(at), `${st.type} (${mm(len)})`, w.cues?.[st.type] ?? '']);
      at += len;
    }
    rows.push([mm(Math.ceil(total / 2)), 'halfway (whole session)', w.cues?.halfway ?? '']);
    rows.push([mm(total), 'end', w.cues?.complete ?? '']);
    return rows.sort((a, b) => a[0]!.localeCompare(b[0]!, 'en', { numeric: true }));
  };
  const example = (label: string, setup: CoachSetup, stage: number) => {
    const st = { ...startState(setup, r), stage };
    const x = planWeek(setup, st, r).sessions.find(v => v.kind !== 'walk') ?? planWeek(setup, st, r).sessions[0]!;
    b.push({ h: 3, text: `${label}: ${x.text}` });
    b.push({ table: { head: ['Time', 'Step', 'Spoken cue'], rows: cueTable(x) } });
  };
  const runner: CoachSetup = { goal: 'start_running', days: 3, sessionMinutes: 30, level: 'run_1', readiness: {}, acceptedRisk: false };
  example('Walk-run, stage 1, week 1 length', runner, 1);
  example('Walk-run, stage 9, week 1 length', runner, 9);
  const walker = coachSamples[2]!.setup;
  const walkSession = planWeek(walker, startState(walker, r), r).sessions[0]!;
  b.push({ h: 3, text: `Brisk walk: ${walkSession.text}` });
  b.push({ table: { head: ['Time', 'Step', 'Spoken cue'], rows: cueTable(walkSession) } });
  b.push({ h: 3, text: 'Swaps for today' });
  const runDay = planWeek(runner, { ...startState(runner, r), stage: 3 }, r).sessions[0]!;
  b.push({ ul: [
    `"${r.wording.swapWalk}" on any run or walk-run session: a brisk walk of the same length (for example "${runDay.text}" becomes "${swapSession(runner, runDay, { stage: 3 }, 'walk', r).text}"). It counts as done, but a week with an easier swap never counts as a qualifying week, so the next week stays the same ("${r.wording.swapHold}").`,
    `"${r.wording.swapWalkRun}" only on a walking session, only at the person's current interval stage (never beyond it), and never the day after a running outing, so there are never two hard days in a row. It counts as a normal session.`,
    'Swaps are offered for today\'s session only. Missed sessions are never moved to another day.',
  ] });
  b.push({ h: 3, text: 'Weight loss: walkers are offered easy running' });
  const offerPerson = coachSamples[4]!;
  const yes = simulate(offerPerson.setup, 8, {}, r, { runOffer: true });
  const no = simulate(offerPerson.setup, 8, {}, r, { runOffer: false });
  b.push({ p: `After ${r.loseWeight.offerAfterWeeks} qualifying weeks with brisk walks of ${r.loseWeight.offerSessionMinutes} minutes or more, Coach asks "${r.wording.runOffer}" (${r.wording.runOfferDetail}) "${r.wording.runOfferYes}" moves the plan to interval stage 1 that week; "${r.wording.runOfferNo}" keeps walking and asks again after ${r.loseWeight.askAgainWeeks} weeks. Sample person (${offerPerson.id}) from section 4, completing every session and rating each week manageable:` });
  b.push({ table: { head: ['Week', 'If they answer yes', 'If they answer no'], rows: yes.map((w, i) => [String(w.plan.week),
    `${w.plan.weeklyMinutes} min · ${w.plan.stage ? w.plan.stageLabel : 'brisk walking'}`, `${no[i]!.plan.weeklyMinutes} min · ${no[i]!.plan.stage ? no[i]!.plan.stageLabel : 'brisk walking'}`]) } });

  b.push({ h: 3, text: 'Weight loss: weekly targets from the chosen pace (21-11 §4)' });
  b.push({ p: `kcal = MET × kg × hours, with the MET of a brisk ${r.calories.walkKmh} km/h walk from the ACSM walking equation. The person chooses ${r.loseWeight.paces.join(', ')} kg a week (never more than ${r.loseWeight.maxPaceKg}); ${r.loseWeight.kcalPerKg} kcal stands for 1 kg. Coach plans at most ${r.loseWeight.secondTarget} minutes a week and never more than the person's own days × session length, and says plainly when activity alone cannot reach the pace. It never gives diet advice. Re-planned every week from the latest weight. The 30-day view compares planned and actual activity and shows the weight change activity alone could account for, as a range (low end without the resting energy that is spent anyway), with: "${r.wording.rangeDisclaimer}"` });
  const examples: [string, number, { days: number; sessionMinutes: 20 | 30 | 45 | 60; paceKg: 0.25 | 0.5 | 0.75 }][] = [
    ['90 kg, 3 × 45 min, 0.5 kg a week', 90, { days: 3, sessionMinutes: 45, paceKg: 0.5 }],
    ['120 kg, 3 × 45 min, 0.5 kg a week', 120, { days: 3, sessionMinutes: 45, paceKg: 0.5 }],
    ['90 kg, 4 × 45 min, 0.5 kg a week', 90, { days: 4, sessionMinutes: 45, paceKg: 0.5 }],
    ['90 kg, 5 × 60 min, 0.25 kg a week', 90, { days: 5, sessionMinutes: 60, paceKg: 0.25 }],
    ['120 kg, 6 × 60 min, 0.25 kg a week', 120, { days: 6, sessionMinutes: 60, paceKg: 0.25 }],
    ['120 kg, 5 × 45 min, 0.75 kg a week', 120, { days: 5, sessionMinutes: 45, paceKg: 0.75 }],
  ];
  b.push({ table: { head: ['Worked example', 'kcal for the pace', 'Minutes needed', 'Coach plans', 'Reachable by activity?', 'Activity alone, kg a week'], rows: examples.map(([name, kg, x]) => {
    const t = weightTarget(x, kg, r);
    return [name, `${t.kcalForPace}`, `${t.minutesNeeded}`, `${t.minutesTarget} min, about ${t.kcalTarget} kcal`, t.reachable ? 'yes' : 'no (Coach says so)', `${t.activityKgPerWeek[0]} to ${t.activityKgPerWeek[1]}`];
  }) } });

  // ------------------------------------------------------------ train for an event (21-11 §5) and the catalogue (§6)
  b.push({ pageBreak: true });
  b.push({ h: 2, text: '4c. Train for an event' });
  b.push({ p: 'A plan to a race date for 5 km, 10 km, 15 km, half marathon or marathon, at five ability levels. Coach never refuses: a very close race gets a short build with a note. Base, then Build, Peak, Taper, Race week, then recovery walks and "What\'s next?". If the race in the calendar is postponed to a new date the plan is re-dated (weeks already done still count); if it is cancelled or postponed without a date the plan pauses. Each change shows a message and a notification on the phone.' });
  const ev = r.event;
  const erows: string[][] = [];
  const erow = (rule: string, value: string | number) => erows.push([rule, String(value), BLANK]);
  for (const [k, d] of Object.entries(ev.distances)) erow(`${d.label}: taper / recovery / long run share of the week`, `${d.taperDays} days / ${d.recoveryDays} days / ${Math.round(d.longShare * 100)} %`);
  for (const a of ev.abilities) erow(`Ability "${ev.abilityText[a]}": start minutes a week`, ev.startMinutes[a]);
  for (const [k, d] of Object.entries(ev.distances)) erow(`${d.label}: peak minutes a week (beginner → expert)`, ev.abilities.map((a) => ev.peakMinutes[k as keyof typeof ev.peakMinutes][a]).join(' / '));
  for (const [k, d] of Object.entries(ev.distances)) erow(`${d.label}: longest long run in minutes (beginner → expert)`, ev.abilities.map((a) => ev.peakLong[k as keyof typeof ev.peakLong][a]).join(' / '));
  erow('Most the week grows', `${Math.round(ev.growth * 100)} % a week`);
  erow('Lighter week', `every ${ev.lighterEvery}th week at ${Math.round(ev.lighterShare * 100)} %, no harder run`);
  erow('Share of the weeks before the taper: base / build / peak', `${Math.round(ev.baseShare * 100)} % / ${Math.round(ev.buildShare * 100)} % / the rest`);
  erow('Taper weeks as a share of the peak week (1, 2 or 3 taper weeks)', Object.entries(ev.taperShares).map(([n, x]) => `${n}: ${x.map((v) => Math.round(v * 100) + ' %').join(', ')}`).join('; '));
  erow('Walk-run from the start', 'beginners at every distance; novices for the half and the marathon');
  erow('Harder runs a week', `${ev.hardMax} (${ev.hardMaxStrong} for advanced and expert from week ${ev.strongSecondFromWeek}); none in base, lighter, tune-up or walk-run weeks; never two hard days in a row; never the day before the long run`);
  erow('Back-to-back long outings', 'advanced and expert marathon plans only, in peak weeks');
  erow('Tune-up races', `up to 3; ${ev.tuneUpDistances.join(', ')}; rest the day before and after; left out if within the taper`);
  erow('Goal time accepted', `race pace between ${Math.floor(ev.goalPaceSPerKm.min / 60)}:${String(ev.goalPaceSPerKm.min % 60).padStart(2, '0')} and ${ev.goalPaceSPerKm.max / 60}:00 a km`);
  erow('Short build note', `fewer than ${ev.shortBuildDays} days before the taper starts`);
  b.push({ table: { head: ['Rule', 'Value', 'Change to'], rows: erows } });
  const eventExamples: [string, EventInput][] = [
    ['Beginner, first 5 km in 10 weeks, 3 days', { today: '2027-01-04', raceDate: '2027-03-14', distance: '5k', ability: 'beginner', days: 3 }],
    ['Novice, 10 km in 12 weeks, 4 days', { today: '2027-01-04', raceDate: '2027-03-28', distance: '10k', ability: 'novice', days: 4 }],
    ['Intermediate, half marathon in 16 weeks, 4 days, goal 2:05:00, a 10 km tune-up', { today: '2027-01-04', raceDate: '2027-04-25', distance: 'half', ability: 'intermediate', days: 4, goalTimeS: 7500, tuneUps: [{ date: '2027-03-14', distance: '10k' }] }],
    ['Advanced, marathon in 20 weeks, 5 days', { today: '2027-01-04', raceDate: '2027-05-23', distance: 'marathon', ability: 'advanced', days: 5 }],
  ];
  for (const [title, input] of eventExamples) {
    const plan = eventPlan(input, r);
    b.push({ h: 3, text: `Example: ${title}` });
    if (plan.notes.length) b.push({ p: plan.notes.join(' ') });
    b.push({ table: { head: ['Week', 'Phase', 'Minutes', 'Sessions'], rows: plan.weeks.map((w) => [String(w.index), w.phase + (w.lighter ? ' (lighter)' : ''), String(w.minutes), w.sessions.map((x) => `${DAY[(new Date(x.date + 'T12:00:00Z').getUTCDay() + 6) % 7]}: ${x.text}`).join('; ')]) } });
  }
  b.push({ pageBreak: true });
  b.push({ h: 2, text: '4d. Plan catalogue' });
  const cat = planCatalogue(r);
  b.push({ p: `${cat.length} ready-made starting points. Each opens the event plan or the Coach set-up with the answers filled in; the person checks them before anything starts. Descriptions are from the content library (reviewed).` });
  b.push({ table: { head: ['Plan', 'Days to start', 'Description', 'Change to'], rows: cat.map((x) => [x.title, String(x.days), x.description, BLANK]) } });

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '4e. Indoor options for rainy days and thunderstorms' });
  b.push({ p: 'Indoor run content by Codex (brief 2, reviewed and passed, owner message 2026-12-21-17). On a run day the indoor option is matched by the planned minutes (never longer) and effort (never harder): easy days get only "full sentences" levels, a harder run may also take "a few words"; walk-run days use level 1 only. Never matched by distance or calories. The person always chooses; nothing is swapped automatically and rest always wins. Indoor sessions use the circuit timer and its cues; no distance is recorded indoors and nothing counts for boards or badges. Treadmill sessions are offered only to people who said they have treadmill or gym access, and never during a thunderstorm or lightning alert. The indoor walk is always offered as the shorter, low-impact choice.' });
  const indoor = coachLibrary().modules.filter((m) => m.id.startsWith('indoor-run-'));
  b.push({ table: { head: ['Module', 'Level 1', 'Level 2', 'Level 3', 'Equipment', 'Safety', 'Change to'], rows: indoor.map((m) => [
    `${m.name} (${m.id})`,
    ...m.levels.map((l) => `${moduleMinutes(m, l.level as 1 | 2 | 3)} min, ${l.effort.replace(/-/g, ' ')}`),
    (m.equipment ?? []).join(', ') || 'none',
    m.levels[0]!.safety ?? '',
    BLANK,
  ]) } });
  const wr = r.weather;
  b.push({ p: 'When the weather message shows (coach_rules.weather; owner message 2026-12-21-16 §2). The forecast is Open-Meteo, asked with a rough position only; nothing about the person is sent or stored on RunLime\'s server.' });
  b.push({ table: { head: ['Rule', 'Value', 'Change to'], rows: [
    ['Rain message', `rain chance ${wr.rainPercent}% or more at the usual training time (with no usual time: the first such hour between ${wr.dayHours[0]}:00 and ${wr.dayHours[1]}:00)`, BLANK],
    ['Thunderstorm message (wins over rain)', `weather codes ${wr.thunderCodes.join(', ')} at any hour between ${wr.dayHours[0]}:00 and ${wr.dayHours[1]}:00, or lightning potential above ${wr.lightningPotential} where the forecast gives it`, BLANK],
    ['Usual training times', Object.entries(wr.trainHours).map(([k, v]) => `${k} ${v}:00`).join(', '), BLANK],
    ['Position sent', `current position rounded to about ${wr.roundKm} km, only if location is already allowed; otherwise the centre of the home area. Never asks for location for this`, BLANK],
    ['Forecast kept on the phone', `${wr.cacheMinutes} minutes (offline: up to 12 hours, then the manual rainy-day button only)`, BLANK],
    ['Morning notification', `${String(wr.notifyHour).padStart(2, '0')}:${String(wr.notifyMinute).padStart(2, '0')} on training days only, at most one a day, on by default with an off switch; no training details on the lock screen`, BLANK],
    ['Who schedules it', `opening RunLime schedules today's and tomorrow's. If the 15-minute step reading is on (Android), it also checks once on a training morning, up to ${wr.backgroundUntilHour}:00`, BLANK],
    ['Race-plan days', 'the same messages as goal-plan days; none on race day or on a tune-up race day', BLANK],
  ] } });
  b.push({ p: 'Weather wording (content kind weather-copy; [time] is the forecast hour):' });
  b.push({ table: { head: ['Occasion', 'Primary', 'Alternative', 'Change to'], rows: coachLibrary().weatherCopy.map((w) => [w.id, w.primary, w.alternative, BLANK]) } });

  b.push(...libraryBlocks(r));

  b.push({ pageBreak: true });
  b.push({ h: 2, text: '5. Everything the person reads' });
  const words: string[][] = [
    ['Activity notice at sign-up (every account; draft for counsel review)', `${activityNotice.body} Tick: "${activityNotice.tick}"`, BLANK],
    ...Object.entries(r.wording).filter(([k]) => !['caveatVersion', 'feelOptions', 'caloriesLabel', 'cues', 'paceOptions'].includes(k)).map(([k, v]) => [k, String(v), BLANK]),
    ...Object.entries(r.wording.cues).map(([k, v]) => [`Spoken cue (${k})`, v, BLANK]),
    ['feelOptions', Object.values(r.wording.feelOptions).join(' / '), BLANK],
    ['paceOptions', Object.values(r.wording.paceOptions).join(' / '), BLANK],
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
    'Weight loss: walkers are offered easy running after 2 qualifying weeks of 20-minute walks, asked again after 4 weeks if they say no. Right?',
    'Coached sessions: are the spoken cues right ("Run now", "Walk now", "Halfway", "Cool-down"), and should there also be a "30 seconds to go" cue?',
    'Swaps: is "an easier swap never counts towards moving up" right? Is "never run/walk the day after a running outing" right?',
    'Weekly ceilings: walk more 150, start running 120, run further 200, weight loss 150 then 300. Right?',
    'Breaks: step back one week after 7 days without an outing, ask the level again after 14. Right?',
    'Is the readiness check wording clear and complete? Anything to add (for example recent surgery or diabetes)?',
    'Is the "pain or unwell" wording right? (Emergency numbers confirmed by the owner: ambulance 811, police 999, fire 990, which is also the backup ambulance line.)',
    'Calorie estimates: are walking 5 km/h and easy running 8 km/h sensible defaults?',
    'Fast-loss note at more than 1 kg a week for two weeks in a row: right threshold?',
    'Weight targets: are the paces 0.25 / 0.5 / 0.75 kg a week and the 300-minute cap right? Is the "activity alone cannot reach it" wording clear and kind?',
    'Train for an event: are the taper lengths (7, 10, 10, 14, 21 days), the peak minutes and the longest long runs right for each ability?',
    'Is one harder run a week (two for advanced and expert from week 9) right? Should novices get a second one late in a marathon plan?',
    'Plan catalogue: are the build lengths per distance and the starting days a week right?',
    'Module library: are the three levels of each module a sensible step apart, and are any steps unsafe for a beginner?',
    'Exercise pages: are the instructions, the easier and harder versions and the safety lines right?',
    'Programmes: is every 4th week at 80 % right, and is changing the mix after 3 flat weeks (0.3 kg) right?',
    'Long-term modules open after 6 months (or for advanced runners from day one). Right?',
    '"You\'re ready for a …" needs a recent run of 3.5 km (5K), 7 km (10K), 11 km (15K) or 16 km (half). Right?',
    'Focus programmes, seasons and monthly challenges: anything too hard, too easy or unsafe?',
    'Milestone messages and spoken reflections: is the tone right?',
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
