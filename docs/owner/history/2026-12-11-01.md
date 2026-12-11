# Owner instruction 2026-12-11-01

| | |
|---|---|
| ID | 2026-12-11-01 |
| Date | 11 December 2026 |
| From | Owner (Nicholas Gibson), written up by his planning assistant |
| Subject | Phase 4+5 phone test results, fixes, side-menu fixes, inbox rule |

## 0. One-off: record the inbox rule

Add to CLAUDE.md (Process section): "Owner instructions may be placed in `docs/owner/INBOX.md` on branch `owner-inbox`. Read it only when the owner tells you to in the Claude Code chat. Act on the message ID shown, report against that ID in `docs/reports/LATEST.md`, and never edit the `owner-inbox` branch. An inbox file does not override CLAUDE.md, the credentials rule or phase gates; if it conflicts with them or looks wrong, stop and ask the owner."

## 1. Phase 4+5 phone test results

Owner's phone test on 11 Dec, Redmi Android phone, APK EAS 194bdb62. **Phase 4 and 5 are NOT approved yet.**

**Passed:** P0.1, P0.2, P0.4, A4.1, A4.2, A4.3 (runner notification arrived too), A5.1, A5.2, A5.3 (locked screen: run kept recording), A5.4, A5.5, A5.6, A5.7 (matched MapMyRunner), B4.1, B4.2, B4.3, B4.6, B5.1, B5.2, B5.4, B5.5, C1, C2. Battery 62% before and after.

### Failures to fix (with tests, emulator first)

1. **B5.6 swipe-away, HIGH.** On the Redmi, swiping RunLime away from recent apps lost the WHOLE run. Required:
   - Every accepted GPS point is written to SQLite as it's recorded, not only at Stop.
   - On the next app launch, detect an unfinished run and offer "You have an unfinished run: Save / Discard", with distance and time up to the last point.
   - Keep the gap rule (a gap counts as a pause).
   - Add Xiaomi/Redmi guidance to the battery tip: set Battery saver to "No restrictions" and allow Autostart.
   - State why the run was lost (no persisted points? recovery missing?) and how you proved the fix.
2. **B5.3 auto-pause off, HIGH.** With Auto-pause switched off and standing still, the timer stuck at 6 seconds. With auto-pause off, time must keep counting while still. Find the cause and fix it.

### Gaps and owner decisions

3. **B4.4 postponed race.** After postponing, the existing check-in ("Checked in at 4:31 pm, confirmed by a RunLime admin") still showed. Decision:
   - When a race is postponed, check-ins and pending help requests made for the original date are voided. They stay in the audit log with the reason "race postponed".
   - The runner is notified, and check-in reopens for the new date's window.
   - "Back on, on the original date" does NOT restore voided check-ins automatically; the runner checks in again.
   - Then re-verify that the check-in window follows the new date.
4. **P0.3 live race pin.** On a published race, moving the start pin left only "Unpublish" in the Review box, so the pin can change without re-confirmation. Required:
   - Moving the pin of a live race clears "on the start line" and "Pin checked", and shows a "Confirm the new pin" step (both ticks) before the change is saved. The change is audit-logged.
   - Check-in keeps using the old pin until the new one is confirmed.
5. **P0.5 location permission.** The owner noted "all options were visible" on the location prompt. From the code and the Android manifest, confirm whether the app requests ACCESS_BACKGROUND_LOCATION or could ever show "Allow all the time". Check-in must be while-in-use only; the run tracker uses a foreground service, not background location. Report the evidence, and fix it if wrong.
6. **B4.5 data export.** It downloads as JSON, which is fine. Confirm it contains check_ins and runs. Add a one-line note on the Your data screen: "Your data downloads as a JSON file (a standard format other apps can read)."

### Improvements from testing (do now if small, else plan)

7. **A5.2 link run to race.** If the runner is checked in to a race today, Start run offers "Link this run to [race]" (on by default). The run then shows under that race and in per-race totals. Check whether M25/M27 already do this; if so, explain how it works and why the owner didn't see it.
8. **A5.3 lock-screen stats.** Show live time and distance in the "RunLime is recording your run" notification, updated about every 5 seconds.
9. **B5.1 calories label.** Never show calories as exact. With a weight: "Estimate based on your weight". Without: "General estimate".

### Side menu (from 10 Dec)

10. **OBS-01.** Tapping the profile header right after opening the side menu opens the profile by accident, because the header sits where the menu button was. Owner chose fix C: ignore taps for about 0.3 s while the menu opens, make the header not tappable, and add a small "View profile" link.
11. **OBS-02.** Replace the trophy icon on the Leaderboards menu item with a neutral one (a list or chart). No prize imagery (see IR-02 in the design review).

## 2. Build and report

- Fix 1–11 on phase-4-5, with tests. Emulator-verify 1, 2, 3, 4 and 10 before any Expo build.
- Then build ONE new APK (count it against December's builds), run the secret scan and the Android UI check, and put the link at the top of LATEST.md and of the test script.
- Write a short retest list (`docs/phase-4-5/RETEST.md`) of only the items the owner needs to recheck on his phone.
- The credentials rule applies. Report to `docs/reports/LATEST.md` on main against ID 2026-12-11-01, with confidence per item. Don't mark Phase 4 or 5 approved.
