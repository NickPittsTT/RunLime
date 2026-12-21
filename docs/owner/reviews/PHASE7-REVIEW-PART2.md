# Main Reviewer: Phase 7 review, Part 2 (Claude Code changes C-01 to C-32), 21 Dec 2026

Scope: claude/phase-7-integration at f81105e (Report 4) against Codex 1245f18. Read: the 4 new migrations, live-sharing app code, Coach v1 (rules, planner, store, screen, tests), activity notice, steps and Health Connect readers, carry-overs. Not re-run: CI and emulator (Claude Code reports all green: pgTAP, Playwright, unit, Android 14/16 emulator).

## Verified fixed
| ID | Result |
|---|---|
| MR7-01 live sharing gaps | FIXED. `live_fix` accepts fixes after a gap until `expires_at`; `read_live` returns the last position with `stale`; cron purges only at expiry; owner/recipient/block checks and grants unchanged; app keeps sharing through gaps, notifies "no signal" after 2 min and "back" on resume (local notifications, no position in the text); viewer shows "Last update N min ago". |
| MR7-03 organiser counts | FIXED. Event team sees exact going, maybe and check-in counts from one person; counted race results keep the floor of 5; club/team dashboards unchanged. |

## Good (no action)
- Coach v1 data: encrypted with the phone keystore (SecureStore, chunked), excluded from device backup, cleared on sign-out; tests fail if Coach code imports the network client, Sentry, usage counts, notifications or logs, and if any Coach path calls fetch or Supabase.
- Caveats: full notice with a required tick before Coach opens (versioned), the "Suggested plan, not medical advice" line on every Coach screen, and the activity notice for every account (versioned consent record on the server, no health data; appears in the data export).
- Weight-loss ceiling rises from 150 to 300 minutes after the hold weeks; weekly growth capped at 10%; fast-loss and low-weight checks stop increases.
- Health Connect and steps: read-only, nothing uploaded, prefs in SecureStore.
- Carry-overs: "Choose CSV file" button (48 px) and pace from 0.05 km, with tests.

## Findings
| ID | Severity | Finding | Suggested action |
|---|---|---|---|
| MR7-05 | LOW (safety polish) | The "no signal" warning is checked only when a GPS fix arrives or the run screen is open. If GPS itself stops, or HyperOS pauses RunLime, the runner is never warned (followers still see the stale last position, so the main safety goal holds). | At each accepted fix, schedule a local notification for +2 minutes and cancel/replace it on the next accepted fix. The phone then warns even if fixes stop. Test on the emulator with location turned off mid-share. |
| MR7-06 | LOW (privacy check) | The Health Connect module declares READ_HEART_RATE and READ_EXERCISE as well as steps. | Confirm in the phone test that heart rate is asked for only when the person opens the workout/heart-rate import, never with daily steps; mention heart rate in the privacy draft (read on the phone, shown only to the person, not uploaded). |

## Still to review
- Codex's training plans, workouts, race pace and stats modules: they are reworked by 21-11 §5 and §6, so they are reviewed after that rework (Part 4), with everything built for 21-09, 21-11 and 21-12.
- Codex's Coach content (after it is written).
