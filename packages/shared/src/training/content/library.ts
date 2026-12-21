/**
 * Personal Coach content library and the rules that guard it (message 2026-12-21-14; review dispositions CX-32, CX-33).
 * Pure TypeScript with JSON imports: the same code runs on Android, iOS and the web (no platform-specific paths).
 */
import { day } from '../calendar';
import { coachRules, type CoachRules } from '../coachRules';
import catalogue from './catalogue.json';
import challenges from './challenges.json';
import core from './core.json';
import cueScripts from './cue-scripts.json';
import exercises from './exercises.json';
import indoorRunCues from './indoor-run-cues.json';
import indoorRun from './indoor-run.json';
import longTerm from './long-term.json';
import milestones from './milestones.json';
import nextPaths from './next-paths.json';
import programmes from './programmes.json';
import reviewHeadings from './review-headings.json';
import { contentFile, type ContentFile } from './schema';
import seasons from './seasons.json';
import speeches from './speeches.json';
import weatherCopy from './weather-copy.json';

type Items<K extends ContentFile['kind']> = Extract<ContentFile, { kind: K }>['items'];
export type CoachModule = Items<'modules'>[number];
export type Milestone = Items<'milestones'>[number];
export type Speech = Items<'motivational-speeches'>[number];
export type Ability = 'beginner' | 'novice' | 'intermediate' | 'advanced' | 'expert';
type Distance = '5k' | '10k' | '15k' | 'half' | 'marathon';

const FILES: unknown[] = [core, longTerm, indoorRun, exercises, cueScripts, indoorRunCues, programmes, catalogue, seasons, challenges, milestones, nextPaths, reviewHeadings, speeches, weatherCopy];
let cached: ReturnType<typeof build> | undefined;
function build() {
  const parsed = FILES.map((f) => contentFile.parse(f));
  const all = <K extends ContentFile['kind']>(kind: K) => parsed.filter((f) => f.kind === kind).flatMap((f) => f.items as unknown[]) as Items<K>;
  const modules = all('modules');
  return {
    modules, moduleById: new Map(modules.map((m) => [m.id, m])),
    exercises: all('exercises'), cueScripts: all('cue-scripts'), programmes: all('programmes'), catalogue: all('catalogue'),
    seasons: all('seasons'), challenges: all('challenges'), milestones: all('milestones'), nextPaths: all('next-paths'),
    reviewHeadings: all('review-headings'), speeches: all('motivational-speeches'), weatherCopy: all('weather-copy'),
  };
}
/** The whole Coach library, parsed once (the content test guarantees it parses). */
export function coachLibrary() { return (cached ??= build()); }

// ---------------------------------------------------------------- CX-33 guards (enforced in code, not by wording)
/** Long-term modules unlock after 6 months on Coach, or from day one for advanced and expert runners (21-11 §7). */
export function unlocked(m: Pick<CoachModule, 'library'>, ctx: { coachDays: number; ability?: Ability }, r: CoachRules = coachRules) {
  if (m.library === 'core') return true;
  return ctx.coachDays >= r.library.longTermUnlockDays || (ctx.ability !== undefined && (r.library.dayOneAbilities as readonly string[]).includes(ctx.ability));
}
/** Can this module be shown here? `eventOnly` modules (back-to-back long outings) only inside an event-engine plan for a
 *  matching distance and ability; never when browsing or starting a session, never suggested anywhere else. */
export function offerable(m: Pick<CoachModule, 'library' | 'eventOnly'>, ctx: {
  path: 'browse' | 'start' | 'event-plan'; coachDays: number; ability?: Ability; event?: { distance: Distance; ability: Ability };
}, r: CoachRules = coachRules) {
  if (m.eventOnly) {
    return ctx.path === 'event-plan' && !!ctx.event && m.eventOnly.distances.includes(ctx.event.distance) && m.eventOnly.abilities.includes(ctx.event.ability);
  }
  return unlocked(m, ctx, r);
}
/** CX-33: no guided audio for pool/swimming modules (record time and feel afterwards instead). */
export function guidedAudio(m: Pick<CoachModule, 'equipment'>) {
  return !(m.equipment ?? []).includes('pool');
}

// ---------------------------------------------------------------- CX-32 personal milestones
/** A completed personal outing (walk, run, strength…). Ids make edits and re-syncs idempotent. */
export interface Outing { id: string; startedAt: string; minutes: number; km: number; kind: 'walk' | 'run' | 'strength' | 'mobility' | 'other' }
export interface History {
  outings: Outing[];
  blocksComplete?: number;
  programmesComplete?: number;
  seasonsComplete?: number;
  /** The latest outing is the first one after the person paused Coach and pressed Resume (never inferred from gaps). */
  firstAfterResume?: boolean;
}
export type Measure = Milestone['rule']['measure'];
const unique = (o: Outing[]) => [...new Map(o.map((x) => [x.id, x])).values()];
/** Distinct Trinidad and Tobago dates with a completed outing: five outings on one date are one day. No streaks. */
export function activeDays(outings: Outing[]) {
  return new Set(unique(outings).map((x) => day.parse(x.startedAt))).size;
}
export function progress(h: History): Record<Measure, number> {
  const o = unique(h.outings);
  const weeks = new Set(o.map((x) => Math.floor((day.parse(x.startedAt) + 3) / 7)));
  return {
    'outings': o.length,
    'active-minutes': o.reduce((t, x) => t + x.minutes, 0),
    'km': o.reduce((t, x) => t + x.km, 0),
    'active-weeks': weeks.size,
    'streak-weeks': 0, // not used: RunLime never rewards streaks
    'first-run': o.some((x) => x.kind === 'run') ? 1 : 0,
    'longest-outing-minutes': Math.max(0, ...o.map((x) => x.minutes)),
    'programme-complete': h.programmesComplete ?? 0,
    'block-complete': h.blocksComplete ?? 0,
    'strength-sessions': o.filter((x) => x.kind === 'strength').length,
    'season-complete': h.seasonsComplete ?? 0,
    'active-days': activeDays(o),
    'first-outing-after-resume': h.firstAfterResume ? 1 : 0,
  };
}
const PRIORITY: Measure[] = ['programme-complete', 'season-complete', 'block-complete', 'first-outing-after-resume'];
/**
 * At a new completion: the one milestone to offer (`offer`) and every milestone this completion crossed (`passed`).
 * The caller stores all of `passed` as handled, so nothing crossed at the same moment is queued, stacked or offered
 * later (no retroactive delivery), and an edit or re-sync of the same completion offers nothing new. Opt-in only:
 * when opted out, `offer` is empty but `passed` is still returned. A programme finish wins over a simultaneous count.
 */
export function milestonesAt(before: History, after: History, handled: ReadonlySet<string>, optedIn: boolean,
  list: Milestone[] = coachLibrary().milestones): { offer?: Milestone; passed: string[] } {
  return milestonesCrossed(progress(before), progress(after), handled, optedIn, list);
}
/** The same from two sets of totals (the phone keeps only the last totals, not a copy of the history). */
export function milestonesCrossed(a: Partial<Record<Measure, number>>, b: Record<Measure, number>, handled: ReadonlySet<string>, optedIn: boolean,
  list: Milestone[] = coachLibrary().milestones): { offer?: Milestone; passed: string[] } {
  const crossed = list.filter((m) => !handled.has(m.id) && (a[m.rule.measure] ?? 0) < m.rule.amount && b[m.rule.measure] >= m.rule.amount);
  const rank = (m: Milestone) => { const i = PRIORITY.indexOf(m.rule.measure); return i < 0 ? PRIORITY.length : i; };
  const sorted = [...crossed].sort((x, y) => rank(x) - rank(y));
  return { offer: optedIn ? sorted[0] : undefined, passed: crossed.map((m) => m.id) };
}
/** Convenience: only the milestone to offer. */
export function milestoneToOffer(before: History, after: History, handled: ReadonlySet<string>, optedIn: boolean,
  list?: Milestone[]): Milestone | undefined {
  return milestonesAt(before, after, handled, optedIn, list).offer;
}
/** Spoken reflections for a milestone: offered only after the person chooses to listen; transcript, stop and skip. */
export function speechesFor(milestoneId: string): Speech[] {
  return coachLibrary().speeches.filter((s) => s.milestone === milestoneId);
}
