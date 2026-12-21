import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { activityNoticeFromSql, coachRules, trainerPackBlocks, trainerPackHtml, trainerPackMarkdown } from '../../src/training';

// Trainer pack (owner message 2026-12-21-06 §6, map C-24): always generated from coach_rules and the real planner.
const root = join(__dirname, '..', '..', '..', '..');
const notice = activityNoticeFromSql(readFileSync(join(root, 'supabase/migrations/20261221000400_coach_activity_notice.sql'), 'utf8'));
const markdown = trainerPackMarkdown(trainerPackBlocks(notice));

describe('Coach trainer pack', () => {
  it('the committed pack matches the rules (run scripts/coach-trainer-pack.ts after any rule change)', () => {
    expect(readFileSync(join(root, 'docs/phase-7/coach/TRAINER-PACK.md'), 'utf8')).toBe(markdown);
  });
  it('has the six parts, the rules version, the six levels and the six sample people', () => {
    for (const part of ['1. What Coach does', '2. Every rule and number', '3. The six start levels', '4. Six sample people', '5. Everything the person reads', '6. Questions for the trainer'])
      expect(markdown).toContain(`## ${part}`);
    expect(markdown).toContain(coachRules.version);
    for (const l of coachRules.levels) expect(markdown).toContain(`### Level ${l.id}: ${l.name}`);
    for (const id of 'abcdef') expect(markdown).toContain(`### (${id})`);
  });
  it('shows the person-facing wording, the activity notice and the readiness questions', () => {
    expect(markdown).toContain(coachRules.wording.pain);
    expect(markdown).toContain(notice.tick);
    for (const q of coachRules.readiness) expect(markdown).toContain(q.text);
  });
  it('the PDF source escapes text', () => {
    expect(trainerPackHtml([{ p: '<b>&' }])).toContain('<p>&lt;b&gt;&amp;</p>');
  });
});
