/**
 * Personal Coach content schema (owner message 2026-12-21-11 §0).
 *
 * Content is DATA: JSON files in `packages/shared/src/training/content/*.json`, one envelope per file:
 *   { "kind": "<kind>", "items": [ ... ] }
 * A kind may be split over several files (e.g. modules-walk.json, modules-run.json). Ids are unique per kind across
 * all files. Cross-references (module ↔ exercise ↔ cue script ↔ programme ↔ season) must resolve.
 * Human guide: docs/phase-7/coach/CONTENT-SCHEMA.md. Validation: packages/shared/test/training/content.test.ts.
 */
import { z } from 'zod';

export const CONTENT_SCHEMA_VERSION = 3;
/** v2 (message 2026-12-21-14, review dispositions CX-32, CX-33 and MR7-07): `active-days` and return milestones with
 *  short message variants, the `motivational-speeches` kind, `hydration` lines on modules and seasons, and
 *  `eventOnly` modules (back-to-back long outings inside advanced/expert marathon plans only). */
/** The owner-approved hydration line (MR7-07), in RunLime's own words. */
export const HYDRATION_LINE = 'Bring water for sessions over 45 minutes, and drink before you feel thirsty in the heat.';

// ---------------------------------------------------------------- shared pieces
export const contentId = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'lower-case words joined by hyphens, e.g. "brisk-walk"').max(60);
const text = (max: number) => z.string().trim().min(1).max(max);
/** Talk test: "full sentences" (easy), "a few words" (moderate to brisk), "hard to talk" (hard). */
export const talkTest = z.enum(['full-sentences', 'a-few-words', 'hard-to-talk']);
export const level = z.union([z.literal(1), z.literal(2), z.literal(3)]);
/** The seven Coach goals (21-11 §1). */
export const goal = z.enum(['walk_more', 'start_running', 'run_further', 'lose_weight', 'get_stronger', 'train_for_event', 'maintenance']);
export const raceDistance = z.enum(['5k', '10k', '15k', 'half', 'marathon']);
export const ability = z.enum(['beginner', 'novice', 'intermediate', 'advanced', 'expert']);
/** `treadmill` (21-17 disposition 1): offered only to people who said they have treadmill or gym access, never during a
 *  thunderstorm or lightning alert. */
export const equipment = z.enum(['none', 'stairs', 'step', 'chair', 'wall', 'mat', 'resistance-band', 'backpack', 'bicycle', 'pool', 'treadmill']);
export const seasonId = z.enum(['carnival-ready', 'lent-reset', 'vacation-season', 'back-to-routine', 'christmas-countdown', 'holiday-maintenance']);
/** Compendium of Physical Activities activity code (5 digits, e.g. "17200") and its MET value. */
export const compendiumCode = z.string().regex(/^\d{5}$/, '5-digit Compendium activity code');
export const met = z.number().min(1).max(23);

// ---------------------------------------------------------------- module (A, D)
/** What the person does in a step. The engine maps these to guided cues: walk kinds → "Walk now", run kinds → "Run now". */
export const stepKind = z.enum([
  'walk', 'brisk-walk', 'power-walk', 'hill-walk', 'stairs',
  'easy-run', 'run', 'tempo', 'fast', 'stride', 'hill-run', 'race-pace',
  'recover', 'rest', 'exercise', 'stretch', 'mobility', 'cross-training',
]);
export const WALK_KINDS = ['walk', 'brisk-walk', 'power-walk', 'hill-walk', 'stairs', 'recover', 'rest'] as const;
export const RUN_KINDS = ['easy-run', 'run', 'tempo', 'fast', 'stride', 'hill-run', 'race-pace'] as const;
export const part = z.enum(['warm-up', 'main', 'cool-down']);

/** One step: exactly one of seconds, metres or reps. */
export const moduleStep = z.strictObject({
  part,
  kind: stepKind,
  /** Plain-English instruction shown on screen, e.g. "Walk briskly, arms swinging". */
  text: text(160),
  durationS: z.int().min(5).max(3 * 3600).optional(),
  distanceM: z.int().min(20).max(50_000).optional(),
  reps: z.int().min(1).max(100).optional(),
  /** For kind "exercise" or "stretch": the exercise id (B). */
  exercise: contentId.optional(),
  /** Talk-test effort for this step; defaults to the level's effort. */
  effort: talkTest.optional(),
}).refine((s) => [s.durationS, s.distanceM, s.reps].filter((v) => v !== undefined).length === 1, 'give exactly one of durationS, distanceM or reps')
  .refine((s) => s.reps === undefined || ['exercise', 'stretch', 'mobility', 'stride', 'hill-run', 'stairs'].includes(s.kind), 'reps only for exercise, stretch, mobility, stride, hill-run or stairs')
  .refine((s) => s.exercise === undefined || ['exercise', 'stretch', 'mobility'].includes(s.kind), 'exercise only on exercise, stretch or mobility steps');
/** A repeated block, e.g. 6 × (run 1 min, walk 2 min), or 3 rounds of a circuit. */
export const moduleBlock = z.strictObject({
  part: z.literal('main'),
  repeat: z.int().min(2).max(30),
  text: text(160).optional(),
  steps: z.array(moduleStep).min(1).max(12),
});
export const moduleItem = z.union([moduleStep, moduleBlock]);

export const moduleLevel = z.strictObject({
  level,
  steps: z.array(moduleItem).min(1).max(20),
  effort: talkTest,
  /** Effort guide in plain words, e.g. "Brisk: you can talk in short sentences." */
  effortText: text(200),
  /** When to stop, e.g. "Stop if you feel pain, dizziness, chest discomfort or shortness of breath." */
  stopIf: text(240),
  /** One safety line. */
  safety: text(200),
  met,
  compendiumCode,
  /** Voice cue script id (C); defaults to the module's. */
  cueScript: contentId.optional(),
});

export const moduleType = z.enum(['walk', 'run', 'strength', 'mobility', 'recovery', 'rain-day', 'cross-training']);
export const module = z.strictObject({
  id: contentId,
  type: moduleType,
  name: text(60),
  /** One or two sentences: what it is and why. */
  summary: text(280),
  /** "core" (day one) or "long-term" (unlocks after 6 months, or day one for advanced; 21-11 §7). */
  library: z.enum(['core', 'long-term']),
  equipment: z.array(equipment).max(4).default(['none']),
  /** Rain-day options: the outdoor module ids this can replace (June–December swaps, 21-11 §3). */
  replaces: z.array(contentId).max(10).optional(),
  cueScript: contentId.optional(),
  /** MR7-07: required on long sessions (any level 45+ min), long runs and walks, and hill or interval sessions. */
  hydration: text(200).optional(),
  /** CX-33: only inside event plans built by the event engine for these distances and abilities; never offered when
   *  browsing or starting a session otherwise (enforced in `content/library.ts`). */
  eventOnly: z.strictObject({ distances: z.array(raceDistance).min(1), abilities: z.array(ability).min(1) }).optional(),
  levels: z.tuple([moduleLevel, moduleLevel, moduleLevel]),
}).refine((m) => m.levels.every((l, i) => l.level === i + 1), 'levels must be 1, 2, 3 in order')
  .refine((m) => m.type !== 'rain-day' || (m.replaces?.length ?? 0) > 0, 'rain-day modules list the modules they replace');

// ---------------------------------------------------------------- exercise (B)
export const exercise = z.strictObject({
  id: contentId,
  name: text(60),
  area: z.enum(['legs', 'glutes', 'core', 'upper-body', 'full-body', 'mobility', 'stretch', 'cardio']),
  equipment: z.array(equipment).max(3).default(['none']),
  how: z.array(text(200)).min(3).max(5),
  mistakes: z.array(text(160)).min(1).max(4),
  easier: text(200),
  harder: text(200),
  safety: text(200),
});

// ---------------------------------------------------------------- voice cue script (C)
export const cueEvent = z.enum([
  'start', 'run', 'walk', 'ease-off', 'pick-up', 'hill-up', 'hill-down', 'stride',
  'halfway', 'last-interval', 'cool-down', 'finish',
  'exercise', 'ten-seconds', 'rest', 'next-up', 'last-round',
]);
/** Placeholders the engine fills in: {exercise} (exercise name), {n} (a number, e.g. rounds left). */
export const CUE_PLACEHOLDERS = ['{exercise}', '{n}'] as const;
export const MAX_CUE_WORDS = 8;
export const cueWords = (s: string) => s.replace(/[{}]/g, '').trim().split(/\s+/).filter(Boolean).length;
const cueLine = text(60)
  .refine((s) => cueWords(s) <= MAX_CUE_WORDS, `cues are at most ${MAX_CUE_WORDS} words`)
  .refine((s) => (s.match(/\{[^}]*\}/g) ?? []).every((p) => (CUE_PLACEHOLDERS as readonly string[]).includes(p)), 'only {exercise} and {n} placeholders');
export const cueScript = z.strictObject({
  id: contentId,
  for: z.enum(['walk', 'run-walk', 'run', 'intervals', 'fartlek', 'hills', 'strides', 'tempo', 'circuit', 'mobility', 'general']),
  /** Each event: one or more variations; the engine rotates them so they do not repeat. */
  cues: z.partialRecord(cueEvent, z.array(cueLine).min(1).max(10)),
}).refine((c) => c.cues.start && c.cues.finish, 'every script has start and finish cues');

// ---------------------------------------------------------------- themed programme (D)
export const sessionRef = z.strictObject({ module: contentId, level, note: text(160).optional() });
export const programmeWeek = z.strictObject({
  week: z.int().min(1).max(12),
  focus: text(160),
  /** About 20% lighter week (every 4th week, 21-11 §2). */
  lighter: z.boolean().default(false),
  sessions: z.array(sessionRef).min(1).max(7),
});
export const programme = z.strictObject({
  id: contentId,
  name: text(60),
  purpose: text(280),
  /** Who it suits. */
  suits: text(280),
  library: z.enum(['core', 'long-term']).default('long-term'),
  goals: z.array(goal).min(1).max(7),
  weeks: z.int().min(6).max(8),
  outline: z.array(programmeWeek),
}).refine((p) => p.outline.length === p.weeks && p.outline.every((w, i) => w.week === i + 1), 'outline has one entry per week, numbered 1..weeks');

// ---------------------------------------------------------------- plan-catalogue description (E)
export const catalogueEntry = z.union([
  z.strictObject({ id: contentId, kind: z.literal('event'), distance: raceDistance, ability, title: text(60), description: text(320) }),
  z.strictObject({ id: contentId, kind: z.literal('goal'), goal, title: text(60), description: text(320) }),
]);

// ---------------------------------------------------------------- season description (E). Dates are engine rules, not content.
export const season = z.strictObject({
  id: seasonId,
  name: text(40),
  intro: text(320),
  focus: text(200),
  /** MR7-07: required for the hot seasons (Carnival Ready, Vacation Season). */
  hydration: text(200).optional(),
  exampleWeeks: z.tuple([
    z.strictObject({ title: text(60), sessions: z.array(sessionRef).min(1).max(7) }),
    z.strictObject({ title: text(60), sessions: z.array(sessionRef).min(1).max(7) }),
  ]),
});

// ---------------------------------------------------------------- monthly challenge (E). Personal and opt-in; never on boards.
export const measure = z.enum(['outings', 'active-minutes', 'km', 'active-days', 'walks', 'runs', 'strength-sessions', 'mobility-sessions', 'steps-days']);
export const challenge = z.strictObject({
  id: contentId,
  /** Two-year cycle: year 1 or 2, month 1–12. */
  year: z.union([z.literal(1), z.literal(2)]),
  month: z.int().min(1).max(12),
  name: text(50),
  description: text(280),
  target: z.strictObject({ measure, amount: z.number().positive().max(100_000) }),
  safety: text(200).optional(),
});

// ---------------------------------------------------------------- personal milestone (E). Kept separate from race badges.
export const milestone = z.strictObject({
  id: contentId,
  name: text(50),
  description: text(200),
  rule: z.strictObject({
    /** `active-days` (CX-32): distinct Trinidad and Tobago dates with a completed personal outing, ever; never a streak,
     *  never reset. `first-outing-after-resume`: the first completed outing after the person paused Coach and resumed. */
    measure: z.enum(['outings', 'active-minutes', 'km', 'active-weeks', 'streak-weeks', 'first-run', 'longest-outing-minutes', 'programme-complete', 'block-complete', 'strength-sessions', 'season-complete', 'active-days', 'first-outing-after-resume']),
    amount: z.number().positive().max(100_000),
  }),
  /** Optional short message variants (CX-32), ids `<milestone id>-a` and `-b`. */
  variants: z.array(z.strictObject({ id: contentId, text: text(200) })).min(1).max(2).optional(),
}).refine((m) => (m.variants ?? []).every((v, i) => v.id === `${m.id}-${'ab'[i]}`), 'variant ids are <milestone id>-a and <milestone id>-b');

// ---------------------------------------------------------------- motivational speeches (CX-32). Opt-in, private, never autoplayed.
export const SPEECH_WORDS = { min: 25, max: 90 } as const;
export const speech = z.strictObject({
  id: contentId.refine((v) => v.startsWith('speech-'), 'speech ids start with "speech-"'),
  /** The milestone it belongs to. */
  milestone: contentId,
  locale: z.literal('en-TT'),
  /** Plain transcript, shown on screen with stop and skip; about 15 to 30 seconds spoken. */
  transcript: text(600).refine((t) => { const n = t.split(/\s+/).filter(Boolean).length; return n >= SPEECH_WORDS.min && n <= SPEECH_WORDS.max; },
    `transcripts are ${SPEECH_WORDS.min} to ${SPEECH_WORDS.max} words (about 15 to 30 seconds)`),
});

// ---------------------------------------------------------------- "What's next?" paths and review headings (E)
export const nextPath = z.strictObject({
  id: contentId,
  name: text(60),
  description: text(280),
  /** Goals this path is suggested after. */
  after: z.array(goal).min(1),
  /** Where it leads: a goal, or a themed programme id. */
  goal: goal.optional(),
  programme: contentId.optional(),
}).refine((p) => (p.goal === undefined) !== (p.programme === undefined), 'give exactly one of goal or programme');
export const reviewHeadings = z.strictObject({
  id: z.enum(['block', 'six-month', 'yearly']),
  title: text(60),
  headings: z.array(z.strictObject({ id: contentId, title: text(60), intro: text(200).optional() })).min(2).max(12),
});

/**
 * Weather swap wording (21-16 §2, 21-17 disposition 2). `[time]` is replaced by the forecast hour (e.g. "3 pm"); only the
 * `rain` lines carry it. Without a reliable forecast time the app uses the `morning` wording. The `morning` lines are the
 * notification: they show on a lock screen, so they name no session, minutes, distance or other training detail.
 * `lightning-safety` is the visible safety note under the thunderstorm banner.
 */
export const WEATHER_TIME = '[time]';
export const weatherCopy = z.strictObject({
  id: z.enum(['rain', 'morning', 'thunderstorm', 'lightning-safety']),
  primary: text(400),
  alternative: text(400),
}).superRefine((w, ctx) => {
  for (const key of ['primary', 'alternative'] as const) {
    const n = w[key].split(WEATHER_TIME).length - 1;
    if (w.id === 'rain' && n !== 1) ctx.addIssue({ code: 'custom', path: [key], message: 'rain wording needs the [time] placeholder exactly once' });
    if (w.id !== 'rain' && n) ctx.addIssue({ code: 'custom', path: [key], message: 'only rain wording may use [time]' });
    if (w.id === 'morning' && (/\d|\bmin(ute)?s?\b|\bkm\b|\bpace\b/i.test(w[key]) || w[key].length > 90)) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'lock-screen wording: no numbers, minutes, distance or pace; at most 90 characters' });
    }
    if (w.id === 'thunderstorm' && /treadmill/i.test(w[key])) ctx.addIssue({ code: 'custom', path: [key], message: 'never suggest a powered treadmill during lightning' });
  }
});

// ---------------------------------------------------------------- file envelope
const envelope = <K extends string, T extends z.ZodType>(kind: K, item: T, extra: z.ZodRawShape = {}) =>
  z.strictObject({ $schema: z.string().optional(), kind: z.literal(kind), ...extra, items: z.array(item).min(1) });
export const contentFile = z.discriminatedUnion('kind', [
  /** Compendium edition used for the MET values (e.g. "2024 Adult Compendium"). */
  envelope('modules', module, { compendiumEdition: z.enum(['2011', '2024']) }),
  envelope('exercises', exercise),
  envelope('cue-scripts', cueScript),
  envelope('programmes', programme),
  envelope('catalogue', catalogueEntry),
  envelope('seasons', season),
  envelope('challenges', challenge),
  envelope('milestones', milestone),
  envelope('next-paths', nextPath),
  envelope('review-headings', reviewHeadings),
  envelope('motivational-speeches', speech),
  envelope('weather-copy', weatherCopy),
]);
export type ContentFile = z.infer<typeof contentFile>;
export type ContentKind = ContentFile['kind'];
export type CoachModule = z.infer<typeof module>;
export type ModuleStep = z.infer<typeof moduleStep>;

// ---------------------------------------------------------------- whole-library checks
/** Wording that content must never use (brief "Wording rules"; 21-11 §4 no diets). Case-insensitive. */
export const BANNED_WORDING: { pattern: RegExp; why: string }[] = [
  { pattern: /beach[\s-]?body/i, why: 'body-shaming' },
  { pattern: /burn(ing)?\s+off/i, why: 'food/exercise trade-off wording' },
  { pattern: /\bdiet(s|ing)?\b/i, why: 'no diet advice' },
  { pattern: /calorie\s+deficit/i, why: 'no diet advice' },
  { pattern: /ideal\s+weight|\bBMI\b/i, why: 'no weight labels' },
  { pattern: /guarantee/i, why: 'no guaranteed results' },
  { pattern: /no\s+pain,?\s+no\s+gain/i, why: 'unsafe slogan' },
  { pattern: /couch\s*(to|2)\s*5\s*k|\bC25K\b|hal\s+higdon|\bnike\b|\brunna\b|\bgarmin\b|\bstrava\b/i, why: 'branded plan or product' },
  { pattern: /(?<!10-)\bmiles?\b/i, why: 'metric units (only the race name "10-mile" is allowed)' },
];

export type ContentProblem = { file: string; path: string; message: string };
type Loaded = { file: string; data: ContentFile };

function strings(value: unknown, path: string, out: { path: string; value: string }[]) {
  if (typeof value === 'string') out.push({ path, value });
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) if (k !== '$schema') strings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** Parse every file, then check unique ids, cross-references and wording across the whole library. */
export function validateContent(files: { file: string; json: unknown }[]): { problems: ContentProblem[]; loaded: Loaded[] } {
  const problems: ContentProblem[] = [];
  const loaded: Loaded[] = [];
  for (const { file, json } of files) {
    const r = contentFile.safeParse(json);
    if (!r.success) for (const i of r.error.issues) problems.push({ file, path: i.path.join('.'), message: i.message });
    else loaded.push({ file, data: r.data });
  }
  const ids = new Map<string, Map<string, string>>();
  for (const { file, data } of loaded) {
    const seen = ids.get(data.kind) ?? new Map<string, string>();
    ids.set(data.kind, seen);
    data.items.forEach((item, i) => {
      const id = item.id;
      if (seen.has(id)) problems.push({ file, path: `items[${i}].id`, message: `duplicate ${data.kind} id "${id}" (also in ${seen.get(id)})` });
      seen.set(id, file);
    });
  }
  const has = (kind: ContentKind, id: string) => ids.get(kind)?.has(id) ?? false;
  const ref = (file: string, path: string, kind: ContentKind, id: string) => {
    if (!has(kind, id)) problems.push({ file, path, message: `unknown ${kind} id "${id}"` });
  };
  const slots = new Map<string, string>();
  for (const { file, data } of loaded) {
    data.items.forEach((item, i) => {
      const at = `items[${i}]`;
      if (data.kind === 'modules') {
        const m = item as CoachModule;
        m.replaces?.forEach((id, j) => ref(file, `${at}.replaces[${j}]`, 'modules', id));
        if (m.cueScript) ref(file, `${at}.cueScript`, 'cue-scripts', m.cueScript);
        m.levels.forEach((l, li) => {
          if (l.cueScript) ref(file, `${at}.levels[${li}].cueScript`, 'cue-scripts', l.cueScript);
          flatSteps(l.steps).forEach((s, si) => s.exercise && ref(file, `${at}.levels[${li}].steps(${si}).exercise`, 'exercises', s.exercise));
          if (m.type === 'run' && !flatSteps(l.steps).some((s) => (RUN_KINDS as readonly string[]).includes(s.kind))) problems.push({ file, path: `${at}.levels[${li}]`, message: 'a run module level needs at least one running step' });
        });
      }
      if (data.kind === 'modules') {
        const m = item as CoachModule;
        const long = m.levels.some((l) => levelSeconds(l.steps) >= 45 * 60);
        const hot = HYDRATION_MODULES.includes(m.id) || m.levels.some((l) => flatSteps(l.steps).some((x) => HYDRATION_KINDS.includes(x.kind)));
        if ((long || hot) && !m.hydration) problems.push({ file, path: `${at}.hydration`, message: 'hydration line needed (45+ min, long, hill or interval session; MR7-07)' });
      }
      if (data.kind === 'seasons') {
        const x = item as z.infer<typeof season>;
        if ((HYDRATION_SEASONS as readonly string[]).includes(x.id) && !x.hydration) problems.push({ file, path: `${at}.hydration`, message: 'hydration line needed for a hot season (MR7-07)' });
      }
      if (data.kind === 'motivational-speeches') {
        const x = item as z.infer<typeof speech>;
        ref(file, `${at}.milestone`, 'milestones', x.milestone);
      }
      if (data.kind === 'programmes') {
        const p = item as z.infer<typeof programme>;
        p.outline.forEach((w, wi) => w.sessions.forEach((s, si) => ref(file, `${at}.outline[${wi}].sessions[${si}].module`, 'modules', s.module)));
      }
      if (data.kind === 'seasons') {
        const s = item as z.infer<typeof season>;
        s.exampleWeeks.forEach((w, wi) => w.sessions.forEach((x, si) => ref(file, `${at}.exampleWeeks[${wi}].sessions[${si}].module`, 'modules', x.module)));
      }
      if (data.kind === 'next-paths') {
        const p = item as z.infer<typeof nextPath>;
        if (p.programme) ref(file, `${at}.programme`, 'programmes', p.programme);
      }
      if (data.kind === 'challenges') {
        const c = item as z.infer<typeof challenge>;
        const slot = `year ${c.year} month ${c.month}`;
        if (slots.has(slot)) problems.push({ file, path: at, message: `two challenges for ${slot} (also "${slots.get(slot)}")` });
        slots.set(slot, c.id);
      }
    });
    for (const s of strings(data, '', [])) {
      for (const b of BANNED_WORDING) {
        if (b.pattern.test(s.value)) {
          problems.push({ file, path: s.path, message: `wording not allowed (${b.why}): "${s.value.slice(0, 80)}"` });
        }
      }
    }
  }
  return { problems, loaded };
}

/** MR7-07: where the hydration line is required. */
export const HYDRATION_MODULES = ['long-walk', 'long-run', 'distance-day', 'second-day', 'trail-time', 'field-hike', 'fartlek', 'distance-intervals', 'timed-intervals', 'hill-repeats', 'ladder', 'pyramid'];
export const HYDRATION_KINDS: string[] = ['hill-run', 'hill-walk', 'fast', 'tempo', 'race-pace'];
export const HYDRATION_SEASONS = ['carnival-ready', 'vacation-season'] as const;

/** Steps of a level with blocks expanded once (not repeated): for reference and wording checks. */
export function flatSteps(items: z.infer<typeof moduleItem>[]): ModuleStep[] {
  return items.flatMap((x) => ('repeat' in x ? x.steps : [x]));
}

/** Total seconds of the timed parts of a level (blocks × repeat). Reps and distances are not timed. */
export function levelSeconds(items: z.infer<typeof moduleItem>[]): number {
  return items.reduce((t, x) => t + ('repeat' in x ? x.repeat * levelSeconds(x.steps) : x.durationS ?? 0), 0);
}

/**
 * Guided steps for the run screen's cue engine (`workouts.ts`), for walk and run modules: warm-up and cool-down parts
 * keep their names, walk kinds become "walk", run kinds "run". Returns undefined when a level has untimed steps
 * (reps), which use the circuit timer instead (21-11 §3).
 */
export function guidedSteps(items: z.infer<typeof moduleItem>[]): { type: 'warm-up' | 'run' | 'walk' | 'cool-down'; durationS?: number; distanceM?: number }[] | undefined {
  const out: { type: 'warm-up' | 'run' | 'walk' | 'cool-down'; durationS?: number; distanceM?: number }[] = [];
  const one = (s: ModuleStep) => {
    if (s.reps !== undefined) return false;
    const isRun = (RUN_KINDS as readonly string[]).includes(s.kind);
    const isWalk = (WALK_KINDS as readonly string[]).includes(s.kind);
    if (!isRun && !isWalk) return false;
    const type = s.part === 'main' ? (isRun ? 'run' : 'walk') : s.part;
    out.push(s.durationS !== undefined ? { type, durationS: s.durationS } : { type, distanceM: s.distanceM! });
    return true;
  };
  for (const x of items) {
    if ('repeat' in x) { for (let r = 0; r < x.repeat; r++) for (const s of x.steps) if (!one(s)) return undefined; }
    else if (!one(x)) return undefined;
  }
  return out;
}
