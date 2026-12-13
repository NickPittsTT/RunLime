# Phases 4 and 5: owner sign-off

| | |
|---|---|
| Approved by | Owner, in the Claude Code chat |
| Date | 13 Dec 2026 |
| Based on | Owner retest on a Redmi phone of APK `0ecc6915` (EAS staging build from main `f00761f`) |
| Inbox reference | 2026-12-13-02 (retest results and carry-overs) |

## Passed in the owner retest
- **On 0ecc6915 (13 Dec):** I1, R0 (Stop), AP (auto-pause on), RO (reopen after swipe-away), CR (Continue recording), R4 (stats and calories), SV ("Saved."), TOT (real totals), R5 (postponed date line), R9 (link run to race), DIST.
- **Earlier passes that still count (d0b6bcf8):** R1, R1b, R2, R7, R8, R10.

## Carried into Phase 6 (first Phase 6 test APK)
These are **not** blockers for the Phase 4+5 approval. They are built and tested in Phase 6, on branch `phase-6`.

| # | Item | Required |
|---|---|---|
| C1 | Auto-pause switched during a run: time jumped when toggled off, went back when toggled on | Switching applies from that moment only. Time already counted never changes; each stretch uses the mode active then; mode changes stored with the run. Unit tests (on→off→on) and an emulator step. R3 re-run as written. |
| C2 | "Recording stopped" prompt too slow | Show after 30 s without a GPS fix once the run has fixes (`STALE_AFTER_MS` 30 000). Keep the slower first-fix limit. Never while paused or stopping. |
| C3 | Moved live-race pin: "Confirm the new pin" did not appear (website **bug**) | Website-only fix with priority, deployed to staging without an APK. The pending pin is shown on the map with a dashed line and a notice. Cause reported in `docs/reports/LATEST.md`. |
| C4 | Distance check not meaningful (1-minute walk) | No code change. A side-by-side walk of at least 1.5 km goes into the Phase 6 retest; investigate with both GPX files if RunLime is still more than 5% low. |
| C5 | Header says "Running" while auto-paused | Header says "Auto-paused" (decision 14 changed, 2026-12-13-01 §1), with a test. |

## What the approval does not cover
- Phase 6 is **not** approved. It stays on `phase-6`, off main and staging, until the owner approves it.
- The notification Stop button (`NOTIFICATION-STOP-PLAN.md`) is still a plan only.
