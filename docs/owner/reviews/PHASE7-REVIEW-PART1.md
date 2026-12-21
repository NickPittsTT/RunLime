# Main Reviewer: Phase 7 review, Part 1 (database and live sharing), 21 Dec 2026

Scope: the 9 Phase 7 migrations on codex/phase-7-logic at 1245f18 (frozen) and the live-sharing app code as merged on claude/phase-7-integration. Not yet reviewed: training plans, First 5K, workouts, stats, Health Connect and steps (Claude Code is still changing them), Personal Coach, legal drafts, Claude Code's changes (Parts 2 to 4).

## Good (no action)
- Every new table has RLS on with all direct privileges revoked; access is only through SECURITY DEFINER functions with `search_path=''`, execute revoked from public/anon.
- Live sharing: approved followers only (max 5), block checks on open and read, link id rotates on each start, removal or block of a follower revokes access by trigger, cron deletes expired rows every minute, stale or future-dated fixes rejected.
- Smart alerts gate per recipient (CX fix in 20261218000100), not per publisher.
- Club dashboards and organiser stats only show totals when at least 5 different people contribute, in bands of 5.
- Never-paywalled list enforced in SQL (leaderboards, badges, tracker, safety, live location, data download, lock screen, basic alerts, privacy, delete account, basic voice, daily steps, step goal, step history).
- Club announcements: leader only, blocked-words check, length limit, one per 60 minutes.

## Findings
| ID | Severity | Finding | Required action |
|---|---|---|---|
| MR7-01 | HIGH (safety) | Live sharing dies for good after any 45-second gap. `live_fix` refuses once `fresh_until` passes, and the app then calls `stopSharing`. A dead spot in mobile data, phone in a pocket, or HyperOS pausing the app for 45 s ends sharing for the rest of the run. The runner is never told (the only sign is text on the run screen), and the follower then sees nothing at all, not even the last known position, which is exactly what matters if something has happened. | (1) Keep the link open until `expires_at` or the runner stops; a gap only marks the share "stale". (2) `live_fix` accepts new fixes after a gap (still owner-only, still time-checked). (3) `read_live` returns the last known position with its time while the link is open, and the viewer screen shows "Last update N min ago" in a warning style after 45 s. (4) The runner gets a notification if no fix has been accepted for 2 minutes ("Live sharing has no signal"), and again when it resumes. (5) pgTAP and app tests for gap → stale → resume, and for the viewer seeing the last position. Keep "This is not an emergency service". |
| MR7-02 | Owner decision | Featured listings: Codex locked every order to amount 0 and removed the bank-transfer path ("No settings or subscription can activate fees"). The 13-08 scope said Featured by bank transfer. | Recommend ACCEPT for the pilot: taking money needs RunLime Limited and a business account first (Phase 8B). Rebuild paid Featured after the company exists. |
| MR7-03 | Owner decision | Organiser stats (going, maybe, attended, results) are hidden below 5 people and rounded down to bands of 5. In small pilot races organisers will see nothing or wrong-looking numbers. | Recommend: organisers of their OWN event see exact going, maybe and attended counts (counts alone identify no one); keep bands of 5 for club and team dashboards. Medium confidence. |
| MR7-04 | Before public launch | After the pilot, most features default to "premium" (plans, workouts, stats, health import, race pace, themes, smart alerts, club and organiser tools). Pilot is unaffected (premium off). | Owner confirms the free/premium list before launch (Phase 8). No change now. |

## Next parts
- Part 2: training plans, First 5K, workouts, race pace, stats, Health Connect and steps (after the Phase 7 chat finishes its current work).
- Part 3: Personal Coach and the Phase 7 legal drafts.
- Part 4: Claude Code's changes on claude/phase-7-integration (change log C-01 onward).
