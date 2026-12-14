# Official results import (slice 6.21)

Owner message 2026-12-12-04. Built on `phase-6` (13 Dec 2026). **Updated 14 Dec 2026 for owner message 2026-12-13-06 §1.4** (organisers publish their own results; "Official results from [organiser]"; removal of one line; Report a result) and the 13-06 race-only rule (claimed results now count).

## What it does
- An admin uploads the organiser's official timing sheet (CSV) on `/admin/events/<id>` → **Official results**, or (13-06) the race's **verified organiser** does the same on `/organiser/events/<id>` for **its own** race (members of the verified organisation that owns the event; co-organisers invited to one event and RunLime listings stay admin-only). Database rule: `can_publish_results`.
  - Organisers tick **"I have the right to publish these results on RunLime, and I am responsible for them being accurate."** (draft organiser terms line in `docs/legal/drafts/phase-6/terms-phase-6.md`).
  - The browser reads the file (columns such as Place / Pos, Bib, Name / Runner, Category / Age Group, Distance, Chip Time / Time; Name is required), shows a preview, and the server checks every row again.
  - Upload needs the tick **"I have the organiser's permission to publish these results on RunLime"**; the upload is audit-logged with that reason (counts and dates only, never names).
  - A new upload replaces the old one (and resets "This is me" links). Admins can remove results. Most rows per upload: setting `results.max_rows` (5000).
- The race page (website and app) shows **Official results from [organiser]** (the verified organisation's name; for RunLime listings the admin's "where the results came from" note, else "the race organiser"), separate from community times, with the line "RunLime does not time races; questions about a result go to the organiser".
- **Race-only rule (13-06):** a claimed official result counts for leaderboards and badges as race activity, once per race (preferred over a tracked run for the same race). Never for personal bests.
- **Removal on request:** admins and the race's organiser can remove one line (search by name or bib, Remove), audited on the set without the name; or remove all results.
- **Report a result:** signed-in runners tap Report on a line in the app (report target `result`, reasons "Something else" / "Pretending to be someone else"); the website links to Support. Reports appear in the admin queue with the line and a link to the race.
- **Matching is opt-in only:** a signed-in runner searches for their name or bib and taps **This is me** (one line per race; undo with "This isn't me"). The public list never shows which account claimed a line. Claims are in the data export and are cleared when the account is deleted.
- Visitors without an account can read results but not claim them.

## Owner / lawyer question (open)
Official results contain the names of people who may not be RunLime users. Organisers publish them already, and we publish only with the organiser's permission, but RunLime republishing them is new processing of personal data.
1. Should the Privacy Policy say that RunLime shows organisers' official results (names, bib, category, time) with the organiser's permission, and how someone can ask for their line to be removed? (Suggested: yes, before the first upload on staging-with-real-data.)
2. Should a person be able to ask for removal of their own line (admin action) even if the organiser published it? (Suggested: yes, through Contact support.)

Nothing is uploaded on staging until the owner answers. Tests: pgTAP `047_official_results`, shared `results.test.ts`, app `OfficialResults.test.tsx`, e2e `official-results.spec.ts`.
