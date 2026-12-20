/**
 * Personal Coach stays hidden until the Main Reviewer has reviewed it (owner message 2026-12-20-02 §1, integration
 * map C-04). Fails if any screen or app code reaches the coach: the CoachReview component, coachSource, or the shared
 * coach planner. Only the coach's own files and their tests may use them.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = join(__dirname, '..', '..', '..');
const allowed = new Set([
  'apps/mobile/src/components/CoachReview.tsx',
  'apps/mobile/src/lib/coachSource.ts',
]);
function files(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === 'node_modules' || name.startsWith('.')) return [];
    return statSync(path).isDirectory() ? files(path) : /\.(ts|tsx|js|jsx|mjs)$/.test(name) ? [path] : [];
  });
}
const reach = /CoachReview|coachSource|\bcoachWeek\b|\bcoachProfile\b|\bcoachMonday\b/;

it('no screen, menu or app code imports the Personal Coach', () => {
  const dirs = ['apps/mobile/app', 'apps/mobile/src', 'apps/web/app', 'apps/web/src'].map(d => join(root, d));
  const hits = dirs.flatMap(d => { try { return files(d); } catch { return []; } })
    .map(p => relative(root, p).split('\\').join('/'))
    .filter(p => !allowed.has(p) && reach.test(readFileSync(join(root, p), 'utf8')));
  expect(hits).toEqual([]);
});
it('the coach component is still marked as outside the router', () => {
  expect(readFileSync(join(root, 'apps/mobile/src/components/CoachReview.tsx'), 'utf8')).toMatch(/outside the router/);
});
