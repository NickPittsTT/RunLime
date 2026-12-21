# Main Reviewer: Phase 7 review, Part 3 (C-33 to C-60), 21 Dec 2026

Scope: claude/phase-7-integration from f81105e to 094664b (185 files). Read: the 4 new migrations, IR-01/IR-02 sign-out and upload code, weather swaps, status bar, banner screenshot; reports and test lists. CI run 50894465813 passed (pgTAP incl. 063 to 065). Not re-run by me.

## Verified
- IR-01: `signOutFlow.ts` ends a recording, syncs, counts pending runs, and asks with the approved wording; pending runs are stored per account (tests: account B never sees or uploads A's runs; delete-account wipes only that account).
- IR-02: `classifyUploadError` stops the pass for network, timeout, 5xx, 401/408/429, expired session and connection errors, and marks only record-level refusals (22xxx, 23xxx, P0xxx, 42501, 4xx with a code) as "needs attention"; unknown errors stop (never lose a run to a guess); refused runs never block the queue.
- IR-04: `route_breaks` validated server-side (ascending, inside point_count, at most 10,000).
- IR-06: `my_run_stats` is owner-only (auth.uid), executes for authenticated only, bests only from counted/approved runs.
- Seasons override: strict shape check, at most 120 days a season, one per season and year; trigger function not callable through the API (C-55, caught by pgTAP 024).
- Weather: only Coach network call; position from existing permission only (never requested), rounded before sending; home-area centre otherwise; cached; Open-Meteo hourly rain probability, weather code and lightning potential.
- Profile banner and light status bar: emulator pass on Android 11, 14, 16.

## Findings (all LOW)
| ID | Finding | Suggested action |
|---|---|---|
| MR7-08 | `my_run_stats` checks sign-in but not `has_profile()`, unlike the other functions. | Add the same `has_profile()` check for consistency. |
| MR7-09 | The morning rain notification is only scheduled when the app was opened the day before. | If the 15-minute background step reading is on, use that background run to schedule the morning notice too; otherwise keep as is and say so in the app's notification setting. |
| MR7-10 | A run marked "needs attention" waits for Try again forever. | On the run page also offer "Keep on phone only" (stops the reminder, keeps the run locally for that account) and show the server's reason in plain words. |

## Verdict
PASS for what is built so far. Remaining for build 10 and its review: 21-11 §7 and §9, 21-12 (emergency button, website app-first), map replay, scenario checks, §10 trainer pack, full regression, and the independent reviewer's retest of IR-01 to IR-08.
