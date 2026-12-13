# Phase 6 retest list (started 13 Dec 2026)

Carry-overs from the Phase 4+5 sign-off (`docs/phase-4-5/SIGN-OFF.md`, owner message 2026-12-13-02). They are checked
on the **first Phase 6 test APK**, which waits until the redrawn shoe graphics are passed and swapped in (2026-12-13-03).
Slice-by-slice checks for 6.0–6.26 are added here as each slice lands.

| # | What to check | How | Pass when |
|---|---|---|---|
| C1 | Auto-pause switched during a run | Start a run with Auto-pause **on**. Walk 2 minutes, stand still 1 minute (header says "Auto-paused"), switch Auto-pause **off**, stand 1 minute, switch it back **on**, walk 2 minutes, stop | The moving time never jumps back or forward when you switch; standing with Auto-pause off counts as moving time; the saved run shows the same time as the screen did |
| R3 | Auto-pause off from the start (re-run as written) | Auto-pause **off** before starting. Stand 1 minute, lock the phone 1 minute, unlock | The time keeps counting the whole 2 minutes |
| C2 | "Recording stopped" prompt | During a run (after GPS has found you), cover the phone or go indoors | The prompt appears after about 30 seconds without GPS; never while paused or while stopping |
| C3 | Moving a live race's pin (website, **already on staging** since 13 Dec) | On the website, open a published or postponed race, move the start pin, save | An amber "New pin (waiting for confirmation)" marker with a dashed line, a notice at the top, and the "Confirm the new pin" panel at the top of the page; admin confirms → the pin moves |
| C4 | Distance accuracy (no code change) | Walk **at least 1.5 km** with RunLime and another running app side by side on the same phone or two phones together; export both GPX files | RunLime is within 5% of the other app. If it's still more than 5% low, send both GPX files and I'll investigate |
| C5 | "Auto-paused" header | Auto-pause on, stand still | The header says "Auto-paused", and "Running" again once you move |

## Emulator steps already run (Claude Code)
- C1: unit tests for on → off → on (`packages/shared/test/runs.test.ts`), tracker test (`StopRun.test.ts`). The emulator
  step runs with the first Phase 6 test APK build check (same GitHub-built APK flow as the Phase 4+5 checks).
- C3: website end-to-end tests (published and postponed, admin and organiser, phone width) pass in CI.
