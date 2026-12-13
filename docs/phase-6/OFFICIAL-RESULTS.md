# Official results import (slice 6.21)

Owner message 2026-12-12-04. Built on `phase-6` (13 Dec 2026).

## What it does
- An admin uploads the organiser's official timing sheet (CSV) on `/admin/events/<id>` → **Official results**.
  - The browser reads the file (columns such as Place / Pos, Bib, Name / Runner, Category / Age Group, Distance, Chip Time / Time; Name is required), shows a preview, and the server checks every row again.
  - Upload needs the tick **"I have the organiser's permission to publish these results on RunLime"**; the upload is audit-logged with that reason (counts and dates only, never names).
  - A new upload replaces the old one (and resets "This is me" links). Admins can remove results. Most rows per upload: setting `results.max_rows` (5000).
- The race page (website and app) shows **Official results**, separate from community times, with the line "RunLime does not time races; questions about a result go to the organiser".
- Official results **never count** for leaderboards, badges or personal bests.
- **Matching is opt-in only:** a signed-in runner searches for their name or bib and taps **This is me** (one line per race; undo with "This isn't me"). The public list never shows which account claimed a line. Claims are in the data export and are cleared when the account is deleted.
- Visitors without an account can read results but not claim them.

## Owner / lawyer question (open)
Official results contain the names of people who may not be RunLime users. Organisers publish them already, and we publish only with the organiser's permission, but RunLime republishing them is new processing of personal data.
1. Should the Privacy Policy say that RunLime shows organisers' official results (names, bib, category, time) with the organiser's permission, and how someone can ask for their line to be removed? (Suggested: yes, before the first upload on staging-with-real-data.)
2. Should a person be able to ask for removal of their own line (admin action) even if the organiser published it? (Suggested: yes, through Contact support.)

Nothing is uploaded on staging until the owner answers. Tests: pgTAP `047_official_results`, shared `results.test.ts`, app `OfficialResults.test.tsx`, e2e `official-results.spec.ts`.
