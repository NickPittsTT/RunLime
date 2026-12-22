# Main Reviewer: Phase 7 review, Part 5 (C-93 to C-103, commit f081a73)

Written 21 Dec 2026, about 22:25 TT. **Verdict: PASS.** Nothing major needs the owner.

## Checked

| Check | Result | Confidence |
|---|---|---|
| CI run 50950800060 on f081a73 (lint, types, unit, pgTAP, web e2e) | Passed | High |
| Main Reviewer's own run at f081a73: shared 469/469, mobile 647/647, mobile and web type checks | Passed | High |
| Emergency emulator run 50936284021 (255e845), Android 14 and 16: race and live links, race-day medical tent, hold to open, 811 dialler with no call, both notifications on the lock screen and silent, sheet over a locked phone, map follow and recentre | All app checks passed. Only failure: "second run did not start" (script fault C-103), so reopening after a force stop (S02) is unproven | High |
| Lock-screen pictures (mr7-16-lock-screen.jpg) | Run and Emergency notifications visible; sheet opens with numbers and position | High |
| Steps and Coach emulator run 50936287262 (255e845) | Passed | High |
| App code since 255e845 | Unchanged apart from signing config, website link list and tests | High |
| Signing (C-98, C-99) | New SHA-256 matches the owner's; no profile uses the public key; APK check refuses any other key; website deploy verifies assetlinks and /live/ | High in code; build 10 is the real proof |
| Deploy order (C-100) | Website waits for the database deploy of the same commit and stops if it failed | Medium: first real use is this merge |
| Rehearsal (C-101), run 50945142009 | Restored 101 tables, 2,568 rows; 22 of 22 changes applied; no table lost a row; staging only read | High |
| C-95, C-96 (old position at Start, Pause/Stop in view, drag stops follow) and C-102 (race form kept old pin) | Code read; no blocking problem. No picture for C-96 is on GitHub | Medium |

## Not blocking, for the owner's phone test

- Reopen the app after force-stopping it during a run (S02).
- Pause and Stop visible during a Coach session without scrolling (C-96).
- Emulator run 50950802622 on f081a73 was still running at review time; it covers the same app code.
- Redmi (HyperOS) lock-screen behaviour is not proven by any emulator.

## For Claude Code

Merge the reviewed commit f081a73. 1da80b6 changes only the report. If you merge a later head, CI must have passed on
it (the deploy workflows require that) and it must differ from f081a73 only in docs.
