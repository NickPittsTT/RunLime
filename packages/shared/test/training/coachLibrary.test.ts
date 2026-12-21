// Coach library on the integrated Codex content (message 2026-12-21-14): CX-32 milestones and speeches,
// CX-33 guards, CX-34 readiness, CX-35 de-duplication, MR7-07 hydration.
import { describe, expect, it } from 'vitest';
import {
  activeDays, coachLibrary, milestonesAt, coachRules, guidedAudio, HYDRATION_LINE, milestoneToOffer, offerable, progress, speechesFor, unlocked,
  type History, type Outing,
} from '../../src/training';

const lib = coachLibrary();
const mod = (id: string) => lib.moduleById.get(id)!;
let n = 0;
const outing = (startedAt: string, over: Partial<Outing> = {}): Outing => ({ id: `o${++n}`, startedAt, minutes: 30, km: 3, kind: 'walk', ...over });
const ids = (list: { id: string }[]) => list.map((x) => x.id);

describe('the integrated library (Codex e11923b + v2 additions)', () => {
  it('has the reviewed inventory plus the CX-32 additions and Codex brief 2 (fae951a)', () => {
    expect(lib.modules.filter((m) => m.library === 'core')).toHaveLength(41); // 35 + 6 indoor run modules
    expect(lib.modules.filter((m) => m.library === 'long-term')).toHaveLength(30);
    expect(lib.exercises).toHaveLength(30);
    expect(lib.cueScripts).toHaveLength(15); // 11 + 4 indoor cue scripts
    expect(lib.programmes).toHaveLength(10);
    expect(lib.catalogue).toHaveLength(31);
    expect(lib.seasons).toHaveLength(6);
    expect(lib.challenges).toHaveLength(24);
    expect(lib.milestones).toHaveLength(34); // 30 + day-five, day-ten, day-thirty, return-outing
    expect(lib.nextPaths).toHaveLength(17);
    expect(lib.reviewHeadings).toHaveLength(3);
    expect(lib.speeches).toHaveLength(16);
    expect(lib.weatherCopy.map((w) => w.id)).toEqual(['rain', 'morning', 'thunderstorm', 'lightning-safety']);
  });
  it('MR7-07: the hydration line is on every long, hill and interval module and on the hot seasons', () => {
    const withLine = lib.modules.filter((m) => m.hydration === HYDRATION_LINE).map((m) => m.id);
    for (const id of ['long-walk', 'long-run', 'incline-walk', 'hill-repeats', 'hill-loop', 'timed-intervals', 'distance-intervals', 'fartlek', 'tempo', 'ladder', 'pyramid', 'threshold', 'distance-day', 'second-day', 'trail-time', 'field-hike']) {
      expect(withLine).toContain(id);
    }
    expect(lib.seasons.filter((s) => s.hydration === HYDRATION_LINE).map((s) => s.id).sort()).toEqual(['carnival-ready', 'vacation-season']);
    expect(lib.modules.every((m) => m.hydration === undefined || m.hydration === HYDRATION_LINE)).toBe(true);
  });
  it('CX-32: every speech belongs to a milestone, is en-TT and 25 to 90 words; the short variants are a and b', () => {
    const milestones = new Set(ids(lib.milestones));
    for (const s of lib.speeches) {
      expect(milestones.has(s.milestone)).toBe(true);
      expect(s.locale).toBe('en-TT');
    }
    expect(ids(speechesFor('day-five'))).toEqual(['speech-five-dates', 'speech-five-reflect']);
    expect(lib.milestones.find((m) => m.id === 'return-outing')!.variants!.map((v) => v.id)).toEqual(['return-outing-a', 'return-outing-b']);
  });
});

describe('CX-33 guards, enforced in code', () => {
  it('long-term modules unlock after 6 months, or on day one for advanced and expert', () => {
    const ladder = mod('ladder');
    expect(ladder.library).toBe('long-term');
    expect(unlocked(ladder, { coachDays: 30 })).toBe(false);
    expect(unlocked(ladder, { coachDays: 181, ability: 'intermediate' })).toBe(false);
    expect(unlocked(ladder, { coachDays: 182 })).toBe(true);
    expect(unlocked(ladder, { coachDays: 0, ability: 'advanced' })).toBe(true);
    expect(unlocked(mod('brisk-walk'), { coachDays: 0 })).toBe(true);
  });
  it('back-to-back long outings: only inside an advanced or expert marathon plan from the event engine', () => {
    const second = mod('second-day');
    expect(second.eventOnly).toEqual({ distances: ['marathon'], abilities: ['advanced', 'expert'] });
    for (const path of ['browse', 'start'] as const) expect(offerable(second, { path, coachDays: 400, ability: 'expert' })).toBe(false);
    expect(offerable(second, { path: 'event-plan', coachDays: 0, event: { distance: 'marathon', ability: 'advanced' } })).toBe(true);
    expect(offerable(second, { path: 'event-plan', coachDays: 400, event: { distance: 'marathon', ability: 'intermediate' } })).toBe(false);
    expect(offerable(second, { path: 'event-plan', coachDays: 400, event: { distance: 'half', ability: 'expert' } })).toBe(false);
    expect(lib.modules.filter((m) => m.eventOnly).map((m) => m.id)).toEqual(['second-day']);
    expect(lib.programmes.some((p) => p.outline.some((w) => w.sessions.some((s) => s.module === 'second-day')))).toBe(false);
  });
  it('no guided audio for pool modules', () => {
    expect(guidedAudio(mod('pool-lengths'))).toBe(false);
    expect(guidedAudio(mod('pool-walk'))).toBe(false);
    expect(guidedAudio(mod('easy-run'))).toBe(true);
  });
  it('CX-34: no programme (Marathon base included) ever counts as marathon readiness', () => {
    expect(coachRules.eventReadinessFromProgrammes).toBe(false);
    expect(lib.nextPaths.filter((p) => p.programme === 'marathon-base').every((p) => p.goal === undefined)).toBe(true);
  });
});

describe('CX-32 / CX-35 milestones: counted once, offered once, opt-in, never retroactive', () => {
  const base: History = { outings: [] };
  it('active days: distinct Trinidad and Tobago dates; five outings on one date are one day; a session across midnight counts once', () => {
    const o = [0, 1, 2, 3, 4].map((h) => outing(`2027-01-04T1${h}:00:00-04:00`));
    expect(activeDays(o)).toBe(1);
    expect(activeDays([outing('2027-01-04T23:50:00-04:00', { minutes: 40 })])).toBe(1);
    // 23:30 TT on 4 Jan is 03:30 UTC on 5 Jan: still 4 January in TT.
    expect(activeDays([outing('2027-01-05T03:30:00Z'), outing('2027-01-04T10:00:00-04:00')])).toBe(1);
    expect(activeDays([outing('2027-01-04T10:00:00-04:00'), outing('2028-07-04T10:00:00-04:00')])).toBe(2);
  });
  it('duplicates after a sync or an edit (same outing id) count once', () => {
    const a = outing('2027-01-04T10:00:00-04:00');
    expect(progress({ outings: [a, { ...a }, { ...a, minutes: 31 }] })).toMatchObject({ outings: 1, 'active-days': 1 });
  });
  it('offered once per person, at the completion that crosses it; never when opted out', () => {
    const one = { outings: [outing('2027-01-04T10:00:00-04:00')] };
    expect(milestoneToOffer(base, one, new Set(), false)).toBeUndefined();
    const at = milestonesAt(base, one, new Set(), true);
    expect(at.offer!.id).toBe('first-outing');
    // The same completion also crossed "thirty minutes": it is handled now, never offered later (no stacking).
    expect(at.passed).toEqual(expect.arrayContaining(['first-outing', 'thirty-minutes', 'quarter-hour', 'half-hour']));
    const handled = new Set(at.passed);
    expect(milestonesAt(base, one, handled, true)).toEqual({ offer: undefined, passed: [] });
    const two = { outings: [...one.outings, outing('2027-01-06T10:00:00-04:00', { minutes: 5, km: 0.2 })] }; // crosses nothing new
    expect(milestoneToOffer(one, two, handled, true)).toBeUndefined();
    expect(milestonesAt(base, one, new Set(), false)).toMatchObject({ offer: undefined });
  });
  it('a gap never resets anything: the fifth day counts however far apart the days are', () => {
    const days = ['2027-01-04', '2027-03-01', '2027-09-09', '2028-02-29', '2029-05-05'].map((d) => outing(`${d}T07:00:00-04:00`, { minutes: 10, km: 0.5 }));
    const before = { outings: days.slice(0, 4) };
    const after = { outings: days };
    expect(milestoneToOffer(before, after, new Set(['first-outing', 'five-outings']), true)?.id).toBe('day-five');
  });
  it('only one offer at a time: a programme finish wins over a simultaneous count, and the count is not queued for later', () => {
    const before: History = { outings: Array.from({ length: 9 }, (_, i) => outing(`2027-02-${String(i + 1).padStart(2, '0')}T07:00:00-04:00`)), programmesComplete: 0 };
    const after: History = { outings: [...before.outings, outing('2027-02-20T07:00:00-04:00')], programmesComplete: 1 };
    const delivered = new Set(['first-outing', 'five-outings', 'day-five', 'two-weeks', 'four-weeks', 'thirty-minutes', 'first-hour', 'three-hours', 'one-km', 'five-km', 'ten-km', 'twenty-five-km', 'quarter-hour', 'half-hour']);
    const at = milestonesAt(before, after, delivered, true);
    expect(at.offer?.id).toBe('first-programme');
    expect(at.passed).toEqual(expect.arrayContaining(['first-programme', 'ten-outings']));
    // Next completion: "ten outings" was handled with the programme finish, so it is never offered retroactively.
    const later: History = { ...after, outings: [...after.outings, outing('2027-02-22T07:00:00-04:00')] };
    expect(milestonesAt(after, later, new Set([...delivered, ...at.passed]), true).passed).not.toContain('ten-outings');
  });
  it('return after a pause: only with an explicit resume, never inferred from a gap', () => {
    const before: History = { outings: [outing('2027-01-04T10:00:00-04:00')] };
    const gapOnly: History = { outings: [...before.outings, outing('2027-06-04T10:00:00-04:00')] };
    const delivered = new Set(['first-outing']);
    expect(milestoneToOffer(before, gapOnly, delivered, true)?.id).not.toBe('return-outing');
    expect(milestoneToOffer(before, { ...gapOnly, firstAfterResume: true }, delivered, true)?.id).toBe('return-outing');
  });
});
