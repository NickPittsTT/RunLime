/**
 * Personal Coach v1: every number and every sentence the Coach uses (owner message 2026-12-21-06 §3, map C-20).
 * This object is the `coach_rules` table: the trainer's changes are a data edit here, then a new `version`.
 * The trainer pack (docs/phase-7/coach/TRAINER-PACK.md) is generated from it, so the two never drift apart.
 * RunLime's own rules, built on public principles (gradual walk-run intervals, about 10 % a week, rest days,
 * adult activity guidance of 150 to 300 minutes of moderate activity a week). No branded plan is copied.
 */
export const coachRules = {
  version: 'coach-rules-v1-2026-12-21',
  status: 'Draft for trainer review',

  setup: {
    daysMin: 2,
    daysMax: 6,
    sessionMinutes: [20, 30, 45, 60],
    weightKg: { min: 30, max: 300 },
    heightCm: { min: 120, max: 230 },
  },

  /** The six start levels. `startSessionMinutes` is week 1's session length (never more than the person's choice). */
  levels: [
    { id: 1, name: 'Gentle walking', kind: 'walk', startSessionMinutes: 15, stage: 0 },
    { id: 2, name: 'Brisk walking', kind: 'walk', startSessionMinutes: 20, stage: 0 },
    { id: 3, name: 'Walk-run start', kind: 'walk_run', startSessionMinutes: 20, stage: 1 },
    { id: 4, name: 'Walk-run build', kind: 'walk_run', startSessionMinutes: 25, stage: 4 },
    { id: 5, name: 'Continuous running builder', kind: 'walk_run', startSessionMinutes: 25, stage: 7 },
    { id: 6, name: 'Regular runner', kind: 'run', startSessionMinutes: 30, stage: 10 },
  ],
  /** The answer to "What can you do now?" picks the start level. */
  levelFromAnswer: { cant_walk_30: 1, walk_30: 2, run_1: 3, run_10: 5, run_30: 6 },

  /** Higher starting weight (worked out internally, never shown or named) or age 60+: one level lower, slower stages. */
  adjustment: {
    bodyMassIndexFrom: 30,
    ageBands: ['60+'],
    levelsLower: 1,
    /** Qualifying weeks needed before the next walk-run stage (others: `progression.weeksPerStage`). */
    weeksPerStage: 2,
  },

  progression: {
    /** Weekly minutes grow by at most this share, and only after a completed week that felt easy or manageable.
     *  Sessions grow in whole minutes (at least 1), so the weekly total never rises by more than this. */
    maxWeeklyIncrease: 0.1,
    /** Qualifying weeks before the next walk-run stage. */
    weeksPerStage: 1,
    /** Never raise minutes and the walk-run stage in the same week. */
    oneChangeAtATime: true,
    /** Walkers on a running goal move to walk-run stage 1 after this many qualifying weeks at 20+ minute sessions. */
    walkToRunAfterWeeks: 2,
    walkToRunSessionMinutes: 20,
  },

  breaks: {
    /** Days without any outing before the plan steps back one week. */
    stepBackAfterDays: 7,
    /** Days without any outing before Coach asks the set-up level question again. */
    restartAfterDays: 14,
  },

  week: {
    /** Session days by number of days chosen (0 = Monday … 6 = Sunday). Every pattern leaves at least one rest day. */
    dayPatterns: { 2: [1, 4], 3: [0, 2, 5], 4: [0, 1, 3, 5], 5: [0, 1, 3, 4, 6], 6: [0, 1, 2, 3, 4, 5] } as Record<number, number[]>,
    /** On running goals, a session the day after a running session becomes a brisk walk (no two hard days in a row). */
    noRunDaysInARow: true,
    /** Warm-up and cool-down walk inside every walk-run or run session (minutes, each). */
    warmUpMinutes: 5,
  },

  /** Walk-run stages, in seconds. Stage 0 is walking only; the last stage is continuous running. */
  stages: [
    { stage: 0, run: 0, walk: 0, label: 'Brisk walk' },
    { stage: 1, run: 60, walk: 120, label: 'Run 1 min, walk 2 min' },
    { stage: 2, run: 60, walk: 90, label: 'Run 1 min, walk 1½ min' },
    { stage: 3, run: 120, walk: 120, label: 'Run 2 min, walk 2 min' },
    { stage: 4, run: 180, walk: 120, label: 'Run 3 min, walk 2 min' },
    { stage: 5, run: 300, walk: 120, label: 'Run 5 min, walk 2 min' },
    { stage: 6, run: 480, walk: 120, label: 'Run 8 min, walk 2 min' },
    { stage: 7, run: 600, walk: 60, label: 'Run 10 min, walk 1 min' },
    { stage: 8, run: 900, walk: 60, label: 'Run 15 min, walk 1 min' },
    { stage: 9, run: 1200, walk: 0, label: 'Run 20 min without stopping' },
    { stage: 10, run: 0, walk: 0, label: 'Continuous easy run' },
  ],

  /** The seven goals (message 2026-12-21-11 §1). `strength` is strength sessions a week per 30-day block (block 1, 2,
   *  3…; the last value continues); `hardRuns` lets continuous runners add hard sessions; `grows` = weekly minutes
   *  may rise; `stages` = walk-run stages may rise (otherwise the start stage is kept). */
  goals: {
    walk_more: { name: 'Walk more', weeklyCeiling: 150, finalStage: 0, longSession: false, strength: [0, 1], hardRuns: false, grows: true, stages: true },
    start_running: { name: 'Start running', weeklyCeiling: 120, finalStage: 10, longSession: false, strength: [0, 0, 1], hardRuns: false, grows: true, stages: true },
    run_further: { name: 'Run further', weeklyCeiling: 200, finalStage: 10, longSession: true, strength: [0, 1], hardRuns: true, grows: true, stages: true },
    lose_weight: { name: 'Lose weight through activity', weeklyCeiling: 150, finalStage: 10, longSession: false, strength: [0, 1, 2], hardRuns: false, grows: true, stages: true },
    get_stronger: { name: 'Get stronger and fitter', weeklyCeiling: 150, finalStage: 10, longSession: false, strength: [1, 2], hardRuns: false, grows: true, stages: false },
    train_for_event: { name: 'Train for an event', weeklyCeiling: 0, finalStage: 10, longSession: true, strength: [0, 1], hardRuns: true, grows: true, stages: true },
    maintenance: { name: 'Maintenance', weeklyCeiling: 300, finalStage: 10, longSession: false, strength: [1], hardRuns: true, grows: false, stages: false },
  },
  /** Content library (message 2026-12-21-14, CX-33): long-term modules unlock after about 6 months on Coach, or from
   *  day one for these abilities. Personal milestones and spoken reflections are opt-in (CX-32). */
  library: { longTermUnlockDays: 182, dayOneAbilities: ['advanced', 'expert'], milestonesDefaultOn: false },
  /**
   * After 6 months and long-term extras (message 2026-12-21-11 §7 and §9). Everything here is personal: nothing counts
   * for boards or badges, and nothing leaves the phone except the monthly-challenge "friends" choice (its month only).
   */
  journey: {
    /** The "Your 6 months" review is offered from this many days after the first Coach day. */
    reviewDays: 182,
    /** Before / after: average active minutes a week over the first and the last this many weeks. */
    compareWeeks: 4,
    /** "Level up": the next goal after each one (the level comes from what the person does today). */
    levelUp: {
      walk_more: 'start_running', start_running: 'run_further', run_further: 'train_for_event', lose_weight: 'run_further',
      get_stronger: 'run_further', train_for_event: 'run_further', maintenance: 'run_further',
    },
    /** A person still walking steps up to "Start running" first, whatever the ladder says. */
    levelUpWalker: 'start_running',
    /** "You're ready for a …": longest single RUN (km) in the last `readyWeeks` weeks. Measured outings only, never a
     *  finished programme (CX-34). The marathon is never offered as "ready". */
    readyKm: { '5k': 3.5, '10k': 7, '15k': 11, half: 16 },
    readyWeeks: 8,
    racesShown: 3,
    /** Continuing at today's level: weekly minutes never start more than this above the last plan's (share). */
    carryIncrease: 0.1,
    /** Maintenance: each week's mix of sessions, in turn (variety); lighter weeks stay plain. */
    maintenanceMixes: ['standard', 'power-intervals', 'longer'],
    /** Maintenance nudge: `dropWeeks` full weeks running below `dropShare` of the usual week before them, or falling
     *  week after week that many times. `usualWeeks` weeks set the usual; below `usualMinimum` minutes there is none. */
    dropWeeks: 3,
    dropShare: 0.7,
    usualWeeks: 4,
    usualMinimum: 30,
    /** The yearly review shows from 1 December to 15 January. */
    yearlyFrom: '12-01',
    yearlyTo: '01-15',
    /** Monthly challenges: the two-year cycle starts here. */
    challengeCycleStart: 2027,
    /** Cross-training logged as time and feel: minutes allowed, and MET for the calorie estimate (Compendium of Physical
     *  Activities, the gentle figure for each activity). */
    logMinutes: { min: 5, max: 300 },
    crossTrainingMet: { 'easy-cycle': 4, 'cycle-flow': 4, 'pool-lengths': 5.8, 'pool-walk': 4.5, 'stair-loop': 4, 'dance-step': 5, 'dance-loop': 5 } as Record<string, number>,
    otherMet: 3.5,
    mobilityMet: 2.5,
  },
  /** CX-34: no goal, programme or completed module (e.g. "Marathon base") ever counts as marathon readiness; only the
   *  event engine's ability check decides a race plan's level. */
  eventReadinessFromProgrammes: false,

  /**
   * Train for an event (message 2026-12-21-11 §5). RunLime's own rules, not a copy of any branded plan. Phases Base →
   * Build → Peak → Taper → Race week; never refuses (a short run-up gets a short build and says so).
   */
  event: {
    distances: {
      '5k': { km: 5, label: '5 km', taperDays: 7, recoveryDays: 4, longShare: 0.3 },
      '10k': { km: 10, label: '10 km', taperDays: 10, recoveryDays: 5, longShare: 0.33 },
      '15k': { km: 15, label: '15 km', taperDays: 10, recoveryDays: 7, longShare: 0.35 },
      half: { km: 21.1, label: 'Half marathon', taperDays: 14, recoveryDays: 10, longShare: 0.38 },
      marathon: { km: 42.2, label: 'Marathon', taperDays: 21, recoveryDays: 14, longShare: 0.42 },
    },
    abilities: ['beginner', 'novice', 'intermediate', 'advanced', 'expert'],
    abilityText: {
      beginner: 'New to running (walk-run)', novice: 'I can run 20 to 30 minutes', intermediate: 'I run most weeks',
      advanced: 'I train regularly and have raced', expert: 'I race often and train hard',
    },
    /** Weekly minutes in week 1 without a recent figure, and the most a week at the peak (by distance). */
    startMinutes: { beginner: 75, novice: 100, intermediate: 140, advanced: 200, expert: 260 },
    peakMinutes: {
      '5k': { beginner: 120, novice: 150, intermediate: 190, advanced: 240, expert: 300 },
      '10k': { beginner: 140, novice: 170, intermediate: 220, advanced: 280, expert: 340 },
      '15k': { beginner: 160, novice: 190, intermediate: 240, advanced: 300, expert: 370 },
      half: { beginner: 180, novice: 210, intermediate: 270, advanced: 330, expert: 400 },
      marathon: { beginner: 220, novice: 260, intermediate: 320, advanced: 390, expert: 460 },
    },
    /** Longest session at the peak (minutes). */
    peakLong: {
      '5k': { beginner: 45, novice: 50, intermediate: 60, advanced: 70, expert: 75 },
      '10k': { beginner: 60, novice: 70, intermediate: 80, advanced: 90, expert: 95 },
      '15k': { beginner: 80, novice: 90, intermediate: 100, advanced: 110, expert: 115 },
      half: { beginner: 110, novice: 120, intermediate: 130, advanced: 140, expert: 150 },
      marathon: { beginner: 180, novice: 180, intermediate: 180, advanced: 180, expert: 180 },
    },
    /** Growth a week at most (the same 8 % as the race plans in plans.ts), every 4th week lighter (×0.8). */
    growth: 0.08,
    lighterEvery: 4,
    lighterShare: 0.8,
    /** Share of the weeks before the taper: base, build, peak (the rest). */
    baseShare: 0.4,
    buildShare: 0.4,
    /** Weekly minutes in the taper (share of the peak), by the number of taper weeks; the last is race week. */
    taperShares: { 1: [0.6], 2: [0.75, 0.5], 3: [0.75, 0.6, 0.4] } as Record<number, number[]>,
    /** Recovery after the race: easy walks, this share of the peak a week. */
    recoveryShare: 0.3,
    /** Goal times give a race pace only between these (seconds a km). */
    goalPaceSPerKm: { min: 150, max: 720 },
    hardShare: 0.2,
    minSessionMinutes: 15,
    strengthMinutes: 20,
    /** Walk-run for beginners; novices too for the half and the marathon. */
    walkRun: { beginner: ['5k', '10k', '15k', 'half', 'marathon'], novice: ['half', 'marathon'] },
    /** Harder runs: none in base; 1 a week from build; 2 for advanced and expert from week 9 (never two hard days in a row). */
    hardFromPhase: 'build',
    hardMax: 1,
    hardMaxStrong: 2,
    strongAbilities: ['advanced', 'expert'],
    strongSecondFromWeek: 9,
    /** Back-to-back long outings (CX-33): only advanced and expert marathon plans, in the peak. */
    backToBack: { distances: ['marathon'], abilities: ['advanced', 'expert'] },
    /** Fewer days than this before the taper: "short build" note (still a plan). */
    shortBuildDays: 21,
    /** Tune-up race: no harder run that week, rest the day before, easy (or rest) the day after. */
    tuneUpDistances: ['5k', '10k', '15k', 'half'],
  },
  /** Seasons (message 2026-12-21-11 §8). Carnival Monday and Tuesday and Ash Wednesday from the owner's table for
   *  2027–2029; from 2030 Easter (Gregorian) −48 / −47 / −46 days. A website admin can move a season for one year
   *  (coach_season_overrides, MFA, audit-logged). Personal and opt-in; never on boards. */
  seasons: {
    order: ['holiday-maintenance', 'carnival-ready', 'lent-reset', 'vacation-season', 'back-to-routine', 'christmas-countdown'],
    table: {
      2027: { carnivalMonday: '2027-02-08', carnivalTuesday: '2027-02-09', ashWednesday: '2027-02-10', easter: '2027-03-28' },
      2028: { carnivalMonday: '2028-02-28', carnivalTuesday: '2028-02-29', ashWednesday: '2028-03-01', easter: '2028-04-16' },
      2029: { carnivalMonday: '2029-02-12', carnivalTuesday: '2029-02-13', ashWednesday: '2029-02-14', easter: '2029-04-01' },
    },
    easterOffsets: { carnivalMonday: -48, carnivalTuesday: -47, ashWednesday: -46 },
    /** Carnival Ready starts on 2 January; Vacation Season ends 31 August; Back to Routine 1 Sep–31 Oct; Christmas
     *  Countdown 1 Nov–25 Dec; the holiday maintenance week 26 Dec–1 Jan. */
    fixed: { carnivalReadyFrom: '01-02', vacationTo: '08-31', routineFrom: '09-01', routineTo: '10-31', christmasFrom: '11-01', christmasTo: '12-25', holidayFrom: '12-26', holidayTo: '01-01' },
  },
  /** Plan catalogue (message 2026-12-21-11 §6): each event description × three build lengths, each goal × each
   *  programme length. Days a week are a starting suggestion; the person can change them. */
  catalogue: {
    buildWeeks: { '5k': [8, 12, 16], '10k': [10, 14, 18], '15k': [12, 16, 20], half: [12, 16, 20], marathon: [16, 20, 24] },
    defaultDays: { beginner: 3, novice: 3, intermediate: 4, advanced: 5, expert: 5 },
    goalDays: 4,
  },
  /** Programmes of 90 to 180 days in 30-day blocks (message 2026-12-21-11 §2). */
  programme: {
    lengthsDays: [90, 120, 150, 180],
    defaultDays: 90,
    blockDays: 30,
    /** Every 4th week is about 20 % lighter: shorter sessions, no hard run, no change to the plan. */
    lighterEvery: 4,
    lighterShare: 0.8,
    /** The shortest a session becomes in a lighter week (minutes). */
    minSessionMinutes: 10,
    /** Strength session length (minutes) and MET for the calorie estimate (Compendium 02054, light-moderate circuit). */
    strengthMinutes: 20,
    strengthMet: 3.5,
    /** Never more strength sessions a week than this, whatever the block or the plateau mix adds (21-11 §2). */
    strengthMaxPerWeek: 2,
    /** Hard runs: only for continuous runners (the last stage), after this many qualifying weeks there; at most one a
     *  week (Run further: two from week `runFurtherSecondFromWeek`). Never the day after a running day (no two hard days). */
    hardFromQualifyingWeeks: 2,
    hardMaxPerWeek: 1,
    runFurtherHardMax: 2,
    runFurtherSecondFromWeek: 9,
    /** Hard-run types, rotated week by week. Seconds. */
    hardTypes: ['intervals', 'tempo', 'hills', 'fartlek'],
    hardSessions: {
      intervals: { label: 'Intervals', fast: 60, easy: 120, effort: 'hard-to-talk' },
      tempo: { label: 'Tempo run', fast: 600, easy: 0, effort: 'a-few-words' },
      hills: { label: 'Hill repeats', fast: 45, easy: 90, effort: 'hard-to-talk' },
      fartlek: { label: 'Fartlek', fast: 30, easy: 90, effort: 'hard-to-talk' },
    },
    /** At least this many full rest days every week (no session and no strength). */
    restDaysMin: 1,
    /** Weight loss: weight flat (within `flatKg`) over `plateauWeeks` weeks → change the mix of sessions, with a note.
     *  Mixes in order, then round again: power-walk intervals instead of one brisk walk, one more strength session,
     *  one longer session. */
    plateauWeeks: 3,
    flatKg: 0.3,
    mixes: ['standard', 'power-intervals', 'extra-strength', 'longer'],
    /** Power-walk intervals: fast walk / easy walk, seconds. */
    powerWalk: { fast: 120, easy: 120 },
  },
  /** Run further: one longer session a week, this share longer than the others (never past the chosen length). */
  longSessionExtra: 0.5,

  loseWeight: {
    /** Public adult guidance: build to 150 minutes a week, then towards 300. */
    firstTarget: 150,
    secondTarget: 300,
    /** Weeks held at the first target before the ceiling rises to the second. */
    holdWeeks: 2,
    /** Walkers (levels 1 and 2) are OFFERED walk-run, never moved to it (message 2026-12-21-09 §3): after
     *  `offerAfterWeeks` qualifying weeks at `offerSessionMinutes`+ minute brisk walks, "Ready to add some easy
     *  running?" Yes → walk-run stage 1. No → keep walking, asked again after `askAgainWeeks` weeks. */
    walkersOfferWalkRun: true,
    offerAfterWeeks: 2,
    offerSessionMinutes: 20,
    askAgainWeeks: 4,
    /** Healthy pace guide shown to the person (kg a week). */
    paceGuideKg: [0.25, 0.75],
    /** 21-11 §4: the pace the person chooses (kg a week); Coach never plans above `maxPaceKg`. */
    paces: [0.25, 0.5, 0.75],
    defaultPaceKg: 0.5,
    maxPaceKg: 1,
    /** Energy in 1 kg of body weight change (kcal), the usual planning figure; an estimate, not a law. */
    kcalPerKg: 7700,
    /** Resting energy (1 MET) is spent anyway: the low end of the activity-only range leaves it out. */
    restingMet: 1,
    /** The planned vs actual view covers this many days. */
    viewDays: 30,
    /** Faster than this (kg a week) for `fastLossWeeks` weeks in a row → gentle doctor note, no increase that week. */
    fastLossKgPerWeek: 1,
    fastLossWeeks: 2,
    /** Weight below this body mass index (never shown or named) → the same note and no increase. */
    lowBodyMassIndex: 18.5,
  },

  calories: {
    /** Assumed speeds for the estimate (the tracker's ACSM equations; docs/phase-5/CALORIES.md). */
    walkKmh: 5,
    runKmh: 8,
    /** Without a weight, the tracker's standard weight. */
    defaultKg: 70,
  },

  /** Owner D-9 (message 2026-12-21-12): confirmed against the TTPS and ODPM lists. 990 is also the backup ambulance line. */
  emergency: { ambulance: '811', police: '999', fire: '990', confirmed: true },

  /** Coached sessions started from the plan (message 2026-12-21-09 §1 and §2). */
  guided: {
    /** One halfway cue for the whole session, no "30 seconds to go" countdown, a vibration with every cue. */
    halfway: 'session',
    countdown: false,
    vibrateMs: [0, 300, 150, 300],
  },
  /**
   * Weather-linked rainy-day swaps (owner message 2026-12-21-16 §2). Open-Meteo hourly forecast (already approved for
   * the heat guide; no account, no key). Rough location only: the last known position rounded to about `roundKm`
   * before it is sent, only when location is already allowed (never asked for this), otherwise the home area. Nothing
   * about the person is stored on the server. The forecast is cached on the phone for `cacheMinutes`.
   */
  weather: {
    rainPercent: 60,
    /** WMO weather codes for thunderstorms (Open-Meteo `weather_code`). */
    thunderCodes: [95, 96, 99],
    /** `lightning_potential` (J/kg) above this counts as thunderstorm risk where the model provides it. */
    lightningPotential: 0,
    roundKm: 5,
    cacheMinutes: 60,
    /** Hours of the day checked for thunderstorm risk, and for rain when no usual training time is set. */
    dayHours: [5, 19] as [number, number],
    /** "When do you usually train?" (optional Coach question) → the forecast hour checked. */
    trainHours: { early: 6, midday: 12, afternoon: 16, evening: 18 },
    /** Morning notification (on by default, off switch in Coach settings): at most one a day, never on rest days. */
    notifyHour: 6,
    notifyMinute: 0,
    /** MR7-09: the background step reading may still show the notice until this hour (TT) if the phone was asleep at 06:00. */
    backgroundUntilHour: 11,
  },
  swaps: {
    /** "Walk instead today": a brisk walk of the same length. Counts as done, never towards a qualifying week. */
    easierCountsAsQualifying: false,
    /** "Run/walk instead today": only at the person's current stage (never beyond it), and never the day after a
     *  running outing (keeps "no two hard days in a row"). Counts as done and as a normal session. */
    harderOnlyAtCurrentStage: true,
  },

  readiness: [
    { id: 'heart', text: 'Has a doctor ever said you have a heart condition, or do you get chest pain?' },
    { id: 'faint', text: 'Do you faint or get dizzy?' },
    { id: 'limit', text: 'Has a doctor told you to limit your physical activity?' },
    { id: 'pregnant', text: 'Are you pregnant?' },
    { id: 'joint', text: 'Do you have a joint or bone problem that activity makes worse?' },
    { id: 'medication', text: 'Do you take medication for blood pressure or your heart?' },
  ],

  wording: {
    caveatTitle: 'Before you use Coach',
    caveat:
      'RunLime is not a doctor or medical service. This is a suggested plan based on general fitness guidance and the answers you give. It is not medical advice. Check with a doctor before starting, especially if you have a health condition, are pregnant, or have not been active for a long time. Stop and seek medical help if you feel pain, dizziness, chest discomfort or shortness of breath. You take part at your own risk.',
    caveatTick: 'I have read this and want to use Coach',
    caveatVersion: 'coach-caveat-v1-2026-12-21',
    everyScreen: 'Suggested plan, not medical advice. Check with a doctor if unsure.',
    readinessTitle: 'A few health questions',
    readinessIntro: 'Answer yes or no. Your answers stay on this phone.',
    doctorTitle: 'Please check with a doctor before starting this plan',
    doctor:
      'You answered yes to at least one health question. Talk to a doctor before you start, and tell them what you plan to do.',
    doctorTick: 'I have checked or I accept the risk',
    privacy:
      'Your Coach answers, weight and check-ins stay on this phone. They are never sent to RunLime, other people or crash reports. They do not move to a new phone. Delete them at any time.',
    feelQuestion: 'How did that feel?',
    feelOptions: { easy: 'Easy', manageable: 'Manageable', hard: 'Hard', pain: 'Pain or unwell' },
    pain:
      'Stop and seek medical advice. If you have chest pain, trouble breathing or feel faint, call 811 (or 990).',
    paused: 'Coach is paused. Resume only when you feel well, ideally after a check with a doctor.',
    weekQuestion: 'How did this week feel?',
    weightPrompt: 'Optional: your weight this week. Only you see it.',
    increase: 'Well done. This week is a little longer.',
    stageUp: 'Well done. Your run intervals move up this week.',
    repeat: 'This week repeats last week. That is normal: steady weeks build fitness.',
    hold: 'You have reached this goal’s weekly time. Keep it steady.',
    stepBack: 'Welcome back. After a break, this week steps back one week.',
    restart: 'Welcome back. After two weeks off, tell Coach what you can do now and it will restart your plan.',
    fastLoss:
      'Your weight is coming down faster than about 1 kg a week. Consider checking with a doctor. Coach keeps this week the same.',
    lowWeight: 'Consider checking with a doctor before losing more weight. Coach keeps this week the same.',
    lowGoal: 'That goal weight may be lower than is healthy for your height. Consider checking with a doctor.',
    needMoreTime: 'To build towards 150 minutes a week, add days or longer sessions in your Coach answers.',
    paceGuide: 'A healthy pace is about 0.25 to 0.75 kg a week, never more than 1 kg. Activity also helps your heart, mood and sleep, whatever the scale says.',
    paceQuestion: 'How fast would you like to go?',
    paceOptions: { '0.25': 'Gently: about 0.25 kg a week', '0.5': 'Steady: about 0.5 kg a week', '0.75': 'Faster: about 0.75 kg a week' },
    targetLine: 'Your weekly activity target: {minutes} minutes, about {kcal} kcal (estimate).',
    targetReached: 'At this amount, activity alone could cover your chosen pace.',
    targetUnreachable: 'Activity alone can’t safely reach {pace} kg a week for you: that would take about {needed} minutes a week. Coach plans up to {minutes} minutes, which on its own could account for about {low} to {high} kg a week. Food matters too: Coach does not give diet advice; a doctor or dietitian can help.',
    rangeDisclaimer: 'This range is an estimate from activity alone. Food, sleep, water, hormones, medicines and health change weight too, so the scale may differ. It is not a prediction or a promise.',
    viewTitle: 'Your last 30 days',
    eventShortBuild: 'Your race is close, so this is a short build: fewer weeks to grow, a full taper, and the aim is to finish feeling good.',
    eventRedated: 'Your race moved to {date}. Your plan is rebuilt around the new date, and the weeks you have done are kept.',
    eventMovedPast: 'Your race moved to {date}, so your training plan has ended.',
    eventEnded: 'Your race was cancelled, so your race plan has ended. The sessions you did stay in your history. If the race comes back, you can make a new plan from its race page.',
    eventEndedCoach: 'Your Coach plan goes on.',
    seasonJoin: 'Join {name}',
    seasonJoined: 'You joined {name}. Enjoy it: {days} days to go.',
    seasonLeave: 'Leave this season',
    seasonPersonal: 'Seasons are personal: just for you, never on boards.',
    reviewDue: 'Your 6 months with Coach are ready to look back on.',
    reviewPhone: 'Counted from the outings and sessions saved on this phone.',
    reviewWeight: 'Your weight entries (only you see this)',
    whatsNext: 'What’s next?',
    keepGoing: 'Keep it going',
    keepGoingDetail: 'A steady routine with variety, a light check-in once a month, and a friendly nudge if your activity drops for 3 weeks.',
    levelUp: 'Level up',
    levelUpDetail: 'Next: {name}, starting from what you do today.',
    forEvent: 'Train for an event',
    forEventReady: 'Your recent runs say you are ready for {a} {distance}. Next races near you:',
    forEventNone: 'Pick a race or a date and Coach builds the plan to race day.',
    newGoal: 'New goal',
    newGoalDetail: 'Start fresh: choose a goal and answer the questions again.',
    twist: 'Repeat with a twist',
    twistDetail: 'The same goal, starting from today’s level.',
    carryNote: 'Starting from today’s level. The health questions are asked again.',
    themed: 'Six-week focus programmes',
    themedReplaces: 'This ends your current Coach programme. What you have done stays in your history.',
    maintenanceMonthly: 'Keep it going has one light check-in a month. The next one appears with your block review.',
    nudge: 'Your activity has been lower for 3 weeks. That happens. One short outing this week is a good way back.',
    nudgeNoticeTitle: 'RunLime',
    nudgeNotice: 'It has been a quiet few weeks. A short, easy outing is a good way back.',
    yearTitle: 'Your year with RunLime',
    milestonesTitle: 'Personal milestones',
    milestonesIntro: 'Quiet notes for moments of your own, such as your first 10 km in total or your first strength session. Off unless you turn them on. Only on this phone, separate from race badges, never on boards.',
    milestonesOn: 'Turn on milestone notes',
    milestonesOff: 'Turn off milestone notes',
    milestoneOffer: 'A milestone of your own',
    speechListen: 'Listen',
    speechStop: 'Stop',
    speechSkip: 'Skip',
    challengeTitle: 'This month’s challenge',
    challengePersonal: 'Personal and optional. Never on boards or badges. Your progress stays on this phone.',
    challengeFriends: 'Let friends see I joined',
    challengeFriendsDetail: 'Friends are people you follow who follow you back. They see only that you joined this month’s challenge, never your progress. RunLime’s server stores only your account and the month.',
    challengeDone: 'Done. Well done.',
    crossTraining: 'Counts towards your weekly minutes and calories, never boards or badges.',
    /** After 14 days without training (breaks.restartAfterDays) the level question comes first; `restart` is shown with it. */
    eventRedatedAsk: 'Your race moved to {date}. After two weeks off, tell Coach what you can do now, and your plan is built up to the new date.',
    eventResumedAsk: 'Your race is back on. After two weeks off, tell Coach what you can do now, and your plan is built up to race day.',
    eventResumed: 'Your race is back on. Your plan carries on from this week.',
    eventNotifyTitle: 'Your race plan changed',
    eventPostponed: 'Your race was postponed with no new date yet. Your race plan waits until it has one.',
    eventPostponedCoach: 'Your Coach plan goes on until then.',
    eventFewerDays: 'Fewer outings than the days you chose: the minutes build up slowly, and very short outings are not worth it. The other days are rest.',
    eventRaceWeek: 'Race week: short, easy outings and plenty of rest. Lay out your kit the night before.',
    eventRecovery: 'Recovery week: easy walks or very easy runs only, as you feel. Well done.',
    eventWhatsNext: 'What’s next?',
    eventLeads: 'Your race plan leads for now. Weight targets stay as information until after the race.',
    eventGoalPace: 'Goal time {time}: race pace about {pace} a km. Race-pace sessions use it; easy runs stay easy.',
    replanned: 'This week’s plan uses your latest weight.',
    caloriesLabel: 'estimate',
    linked: 'Pick a race from the calendar, or a date, and Coach builds your plan to race day. Older race plans stay in My races.',
    blockReview: 'Block review: well done on 30 days. Look back at what you did, then the next block begins.',
    lighterWeek: 'Lighter week: about 20 % less this week so your body can recover and get stronger.',
    lighterDone: 'Lighter week done. Next week picks up where you left off.',
    strengthAdded: 'New this week: a short strength session. One change at a time.',
    hardAdded: 'New this week: one harder run. Keep every other run easy.',
    plateau: 'Your weight has held steady for a few weeks. That happens. Coach changes the mix of sessions this week. Keep going: activity helps your heart, mood and sleep.',
    programmeEnd: 'You have finished your programme. Well done. See what is next.',
    strengthSession: 'Strength circuit',
    powerCue: 'Fast walk now.',
    hardRest: 'The day after a hard run is always easy or rest.',
    eventAfterRace: 'After your race',
    eventAfterLeads: 'The easy days after your race come first for now. After them you choose what’s next.',
    oldRacePlan: 'This race plan was made on a screen that RunLime no longer has. Move it to Train for an event, where it follows the race date, or remove it. Your saved runs are never touched.',
    oldRacePlanNotice: 'Your race plan needs a new home. Open Coach to move it to Train for an event, or to remove it.',
    rest: 'Rest day',
    walkDay: 'Easy brisk walk (the day after a run is an easy day)',
    cues: {
      'warm-up': 'Warm-up. Walk easy.',
      run: 'Run now.',
      walk: 'Walk now.',
      recover: 'Walk now.',
      'cool-down': 'Cool-down. Walk easy.',
      fast: 'Pick it up now.',
      easy: 'Ease off. Run easy.',
      halfway: 'Halfway.',
      complete: 'Session done. Well done.',
    },
    brisk: 'Brisk walk. A pace where you can talk but not sing.',
    startSession: 'Start this session',
    swapWalk: 'Walk instead today',
    swapWalkRun: 'Run/walk instead today',
    swapped: 'Swapped for today',
    swapHold: 'You swapped a session for an easier one this week, so next week stays the same. That is fine: listen to your body.',
    runOffer: 'Ready to add some easy running?',
    runOfferDetail: 'You have walked steadily for a few weeks. Coach can add short, easy runs between walks (run 1 min, walk 2 min). It is your choice.',
    runOfferYes: 'Yes, add easy running',
    runOfferNo: 'Not now, keep walking',
  },
} as const;

export type CoachRules = typeof coachRules;
export type CoachGoal = keyof CoachRules['goals'];
export type LevelAnswer = keyof CoachRules['levelFromAnswer'];
export type Feel = keyof CoachRules['wording']['feelOptions'];
