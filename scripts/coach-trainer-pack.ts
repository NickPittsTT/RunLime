/**
 * Writes the Personal Coach trainer pack from coach_rules and the real planner (owner message 2026-12-21-06 §6):
 *   docs/phase-7/coach/TRAINER-PACK.md and TRAINER-PACK.pdf
 * Run: pnpm exec tsx scripts/coach-trainer-pack.ts   (the PDF needs the pre-installed Chromium; --md-only skips it)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { activityNoticeFromSql, trainerPackBlocks, trainerPackHtml, trainerPackMarkdown } from '../packages/shared/src/training';

const root = join(__dirname, '..');
const notice = activityNoticeFromSql(readFileSync(join(root, 'supabase/migrations/20261221000400_coach_activity_notice.sql'), 'utf8'));
const blocks = trainerPackBlocks(notice);
writeFileSync(join(root, 'docs/phase-7/coach/TRAINER-PACK.md'), trainerPackMarkdown(blocks));
async function pdf() {
  const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
  const page = await browser.newPage();
  await page.setContent(trainerPackHtml(blocks));
  await page.pdf({ path: join(root, 'docs/phase-7/coach/TRAINER-PACK.pdf'), format: 'A4', margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' },
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font-size:8pt;width:100%;text-align:center;color:#555">RunLime Coach trainer pack · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
  await browser.close();
}
void (process.argv.includes('--md-only') ? Promise.resolve() : pdf()).then(() => console.log('Trainer pack written.'));
