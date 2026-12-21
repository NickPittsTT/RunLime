// Coach content validation (owner message 2026-12-21-11 §0). Every file in src/training/content/*.json must parse
// against the schema, ids must be unique, references must resolve and the wording rules must hold.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  contentFile, cueWords, guidedSteps, levelSeconds, validateContent, CONTENT_SCHEMA_VERSION,
} from '../../src/training/content/schema';

const CONTENT = join(__dirname, '../../src/training/content');
const FIXTURES = join(__dirname, 'fixtures/coach-content');
const read = (dir: string) => readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'content.schema.json').sort()
  .map((f) => ({ file: f, json: JSON.parse(readFileSync(join(dir, f), 'utf8')) as unknown }));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
const fixtures = read(FIXTURES);
// Loose JSON for mutation in the refusal tests.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;
const byName = (n: string): Json => clone(fixtures.find((f) => f.file === n)!.json);
const problemsWith = (file: string, json: unknown) => validateContent([...fixtures.filter((f) => f.file !== file), { file, json }]).problems;

describe('Coach content files (src/training/content/*.json)', () => {
  it('every content file parses, ids are unique, references resolve and wording rules hold', () => {
    const files = read(CONTENT);
    const { problems } = validateContent(files);
    // Print every problem at once so content authors can fix them in one go.
    expect(problems.map((p) => `${p.file} ${p.path}: ${p.message}`)).toEqual([]);
  });

  it('content.schema.json (for editors) is generated from the zod schema and up to date', () => {
    const generated = JSON.stringify({ ...z.toJSONSchema(contentFile, { io: 'input', unrepresentable: 'any' }), title: `RunLime Coach content file v${CONTENT_SCHEMA_VERSION}` }, null, 2) + '\n';
    const path = join(CONTENT, 'content.schema.json');
    if (process.env.UPDATE_CONTENT_SCHEMA) writeFileSync(path, generated);
    expect(readFileSync(path, 'utf8')).toBe(generated);
  });
});

describe('Coach content schema: the sample library', () => {
  it('a sample of every kind is valid', () => {
    expect(new Set(fixtures.map((f) => (f.json as { kind: string }).kind)).size).toBe(12);
    expect(validateContent(fixtures).problems).toEqual([]);
  });

  it('walk and run modules map to guided cue steps; circuits (reps) use the circuit timer instead', () => {
    const { loaded } = validateContent(fixtures);
    const modules = loaded.find((l) => l.data.kind === 'modules')!.data.items as unknown as Json[];
    const walkRun = modules.find((m) => m.id === 'run-walk-intervals')!;
    const steps = guidedSteps(walkRun.levels[0].steps)!;
    expect(steps.map((s) => s.type)).toEqual(['warm-up', ...Array(6).fill(['run', 'walk']).flat(), 'cool-down']);
    expect(levelSeconds(walkRun.levels[0].steps)).toBe(300 + 6 * 180 + 300);
    expect(guidedSteps(modules.find((m) => m.id === 'bodyweight-circuit')!.levels[0].steps)).toBeUndefined();
  });
});

describe('Coach content schema: what it refuses', () => {
  it('a module with a missing level, a wrong level order, or a step with both time and reps', () => {
    const m = byName('modules.json');
    const first = m.items[0];
    first.levels = first.levels.slice(0, 2);
    expect(problemsWith('modules.json', m).length).toBeGreaterThan(0);
    const n = byName('modules.json');
    const lv = (n.items[0]).levels;
    [lv[0].level, lv[1].level] = [2, 1];
    expect(problemsWith('modules.json', n).some((p) => p.message.includes('1, 2, 3'))).toBe(true);
    const o = byName('modules.json');
    ((o.items[0]).levels[0].steps[1]).reps = 10;
    expect(problemsWith('modules.json', o).some((p) => p.message.includes('exactly one'))).toBe(true);
  });

  it('a MET value or Compendium code that is out of range', () => {
    const m = byName('modules.json');
    const l = m.items[0].levels[0];
    l.met = 40; l.compendiumCode = '172';
    const p = problemsWith('modules.json', m);
    expect(p.some((x: Json) => x.path.endsWith('met'))).toBe(true);
    expect(p.some((x: Json) => x.path.endsWith('compendiumCode'))).toBe(true);
  });

  it('a run module with no running, and a rain-day module that replaces nothing', () => {
    const m = byName('modules.json');
    const run = m.items.find((x: Json) => x.id === 'run-walk-intervals');
    run.levels[0].steps = [{ part: 'main', kind: 'walk', text: 'Walk', durationS: 600 }];
    expect(problemsWith('modules.json', m).some((p) => p.message.includes('running step'))).toBe(true);
    const r = byName('modules.json');
    delete (r.items.find((x: Json) => x.id === 'indoor-walk')).replaces;
    expect(problemsWith('modules.json', r).some((p) => p.message.includes('replace'))).toBe(true);
  });

  it('references that do not resolve: exercise, cue script, programme module, season module, next-path programme', () => {
    const m = byName('modules.json');
    (m.items[2]).cueScript = 'no-such-cues';
    expect(problemsWith('modules.json', m).some((p) => p.message.includes('unknown cue-scripts id "no-such-cues"'))).toBe(true);
    const e = byName('exercises.json');
    e.items = e.items.filter((x: Json) => x.id !== 'squat');
    expect(problemsWith('exercises.json', e).some((p) => p.message.includes('unknown exercises id "squat"'))).toBe(true);
    const pr = byName('programmes.json');
    (pr.items[0]).outline[0].sessions[0].module = 'moon-walk';
    expect(problemsWith('programmes.json', pr).some((p) => p.message.includes('"moon-walk"'))).toBe(true);
    const s = byName('seasons.json');
    (s.items[0]).exampleWeeks[1].sessions[0].module = 'limbo';
    expect(problemsWith('seasons.json', s).some((p) => p.message.includes('"limbo"'))).toBe(true);
    const n = byName('next-paths.json');
    n.items[1].programme = 'nowhere';
    expect(problemsWith('next-paths.json', n).some((p) => p.message.includes('unknown programmes id "nowhere"'))).toBe(true);
  });

  it('duplicate ids across files of one kind, and two challenges in the same month', () => {
    const extra = { file: 'modules-extra.json', json: { kind: 'modules', compendiumEdition: '2024', items: [byName('modules.json').items[0]] } };
    expect(validateContent([...fixtures, extra]).problems.some((p) => p.message.includes('duplicate modules id "brisk-walk"'))).toBe(true);
    const c = byName('challenges.json');
    c.items.push({ ...c.items[0], id: 'another-january' });
    expect(problemsWith('challenges.json', c).some((p) => p.message.includes('year 1 month 1'))).toBe(true);
  });

  it('a programme outline that does not match its number of weeks, or is too short', () => {
    const p = byName('programmes.json');
    (p.items[0]).weeks = 7;
    expect(problemsWith('programmes.json', p).some((x: Json) => x.message.includes('one entry per week'))).toBe(true);
    const q = byName('programmes.json');
    const it0 = q.items[0];
    it0.weeks = 4; it0.outline = it0.outline.slice(0, 4);
    expect(problemsWith('programmes.json', q).length).toBeGreaterThan(0);
  });

  it('voice cues over 8 words, unknown placeholders, and a script without start or finish', () => {
    expect(cueWords('Next up: {exercise}.')).toBe(3);
    const c = byName('cue-scripts.json');
    (c.items[0]).cues.halfway = ['You are now exactly halfway through this lovely walk'];
    expect(problemsWith('cue-scripts.json', c).some((p) => p.message.includes('at most 8 words'))).toBe(true);
    const d = byName('cue-scripts.json');
    (d.items[2]).cues['next-up'] = ['Next: {name}'];
    expect(problemsWith('cue-scripts.json', d).some((p) => p.message.includes('placeholders'))).toBe(true);
    const e = byName('cue-scripts.json');
    delete (e.items[0]).cues.finish;
    expect(problemsWith('cue-scripts.json', e).some((p) => p.message.includes('start and finish'))).toBe(true);
  });

  it('catalogue entries need distance and ability for events, a goal for goals; next paths need exactly one target', () => {
    const c = byName('catalogue.json');
    delete c.items[0].ability;
    expect(problemsWith('catalogue.json', c).length).toBeGreaterThan(0);
    const n = byName('next-paths.json');
    n.items[0].programme = 'walk-further';
    expect(problemsWith('next-paths.json', n).some((p) => p.message.includes('exactly one of goal or programme'))).toBe(true);
  });

  it('the wording rules: no diets, body-shaming, guarantees, branded plans or miles (the "10-mile" race name is fine)', () => {
    const bad = [
      'Get your beach body ready', 'Burn off that roti', 'Pair this with a diet', 'Results guaranteed',
      'Like Couch to 5K but better', 'Run 3 miles', 'Reach your ideal weight', 'No pain, no gain',
    ];
    for (const phrase of bad) {
      const c = byName('catalogue.json');
      c.items[0].description = phrase;
      expect(problemsWith('catalogue.json', c).some((p) => p.message.startsWith('wording not allowed')), phrase).toBe(true);
    }
    expect(problemsWith('catalogue.json', byName('catalogue.json'))).toEqual([]); // includes "15K or 10-mile"
  });

  it('unknown fields, unknown kinds and an empty file are refused', () => {
    const m = byName('exercises.json');
    m.items[0].colour = 'red';
    expect(problemsWith('exercises.json', m).length).toBeGreaterThan(0);
    expect(validateContent([{ file: 'x.json', json: { kind: 'recipes', items: [{}] } }]).problems.length).toBeGreaterThan(0);
    expect(validateContent([{ file: 'x.json', json: { kind: 'milestones', items: [] } }]).problems.length).toBeGreaterThan(0);
  });

  it('v2: missing hydration lines (MR7-07), bad variant ids, a speech for an unknown milestone or of the wrong length (CX-32)', () => {
    const m = byName('modules.json');
    delete m.items[0].hydration;
    expect(problemsWith('modules.json', m).some((p) => p.message.includes('hydration line needed'))).toBe(true);
    const se = byName('seasons.json');
    delete se.items[0].hydration;
    expect(problemsWith('seasons.json', se).some((p) => p.message.includes('hot season'))).toBe(true);
    const mi = byName('milestones.json');
    mi.items.at(-1).variants[1].id = 'day-five-z';
    expect(problemsWith('milestones.json', mi).some((p) => p.message.includes('variant ids'))).toBe(true);
    const sp = byName('speeches.json');
    sp.items[0].milestone = 'moon-landing';
    expect(problemsWith('speeches.json', sp).some((p) => p.message.includes('unknown milestones id "moon-landing"'))).toBe(true);
    const short = byName('speeches.json');
    short.items[0].transcript = 'Well done.';
    expect(problemsWith('speeches.json', short).some((p) => p.message.includes('words'))).toBe(true);
    const id = byName('speeches.json');
    id.items[0].id = 'first-run-talk';
    expect(problemsWith('speeches.json', id).some((p) => p.message.includes('speech-'))).toBe(true);
  });
});

describe('21-17 dispositions: treadmill equipment and weather wording', () => {
  it('treadmill is an equipment value; the indoor treadmill module needs it', () => {
    const files = read(CONTENT);
    const run = files.find((f) => f.file === 'indoor-run.json')!.json as Json;
    expect(run.items.find((m: Json) => m.id === 'indoor-run-treadmill').equipment).toEqual(['treadmill']);
  });
  it('weather wording: rain has [time] once, the lock-screen morning line has no training details, no treadmill in a storm', () => {
    const w = byName('weather-copy.json');
    w.items[0].primary = 'Rain expected later: here is an indoor option.';
    expect(problemsWith('weather-copy.json', w).some((p) => p.message.includes('[time] placeholder'))).toBe(true);
    const m = byName('weather-copy.json');
    m.items[1].primary = 'Rain later. Your 30 min indoor run is ready.';
    expect(problemsWith('weather-copy.json', m).some((p) => p.message.includes('lock-screen'))).toBe(true);
    const t = byName('weather-copy.json');
    t.items.push({ id: 'thunderstorm', primary: 'Lightning risk: use the treadmill.', alternative: 'Stay inside.' });
    expect(problemsWith('weather-copy.json', t).some((p) => p.message.includes('treadmill'))).toBe(true);
    const x = byName('weather-copy.json');
    x.items[1].alternative = 'Rain around [time].';
    expect(problemsWith('weather-copy.json', x).some((p) => p.message.includes('only rain'))).toBe(true);
  });
});
