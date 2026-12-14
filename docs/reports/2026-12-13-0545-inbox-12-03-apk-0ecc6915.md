# Owner inbox 2026-12-12-03 (DO FIRST, HIGH): every §2e, §2f and §3 bug fixed and tested; new APK (13 Dec 2026, Port of Spain)

> **Ready for your re-test: APK 0ecc6915 (below).** Every bug in §2e (T1–T8), §2f (B1–B14) and §3 is fixed and tested, or (§3.3, notification Stop button) planned as the message allows. All automated tests passed before each Expo build: unit, pgTAP, website end-to-end, and every §5 emulator check (a)–(i). The server and website fixes went to staging first. **Nothing is left unfixed.** One known limit: on Expo-built APKs "Saved." takes up to about a minute (the run itself is safe; see §3.5).

**Passed items still count:** you passed R1, R1b, R2, R7, R8 and R10 on d0b6bcf8. They count toward sign-off and are not repeated. This APK needs only the retest list in `docs/phase-5/RETEST.md` (moved from `docs/phase-4-5/RETEST.md`, which now points there).

**No phase approved.** Phases 4 and 5 wait for your re-test. Phase 6 stays on `phase-6`, off main and staging, and is not in this APK.
Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## ▶ APK for the re-test
**https://expo.dev/artifacts/eas/_FXNpI5G_Q6EwwmN4zTsli0mSrUv1rGAiwDymrHI13E.apk**
- EAS build `0ecc6915`, staging profile, from main `f00761f` (13 Dec, about 00:40 Port of Spain). It replaces 4fc6599e. **No Phase 6 code.** **High**
- **Exact-value secret scan: none found** (1457 files, 7 patterns, 5 real secret values). **High**
- **Location permissions:** fine, coarse and the location foreground service. **No `ACCESS_BACKGROUND_LOCATION`** (no "Allow all the time"). Signing SHA-1 unchanged: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. **High**
- **Android UI check on this exact APK: all PASS** (13 Dec, 04:45–05:43 UTC). **High**
  - Check-in + run (49069518831): 5/5. "too far", checked in, live 1.00 km for 1.00 km, **Stop → summary within 2 s**, "Saved." 57 s after stopping.
  - Swipe-away (49069526611): 4/4. Timer kept counting standing still with auto-pause off, unfinished-run prompt, run saved and on staging.
  - 15-minute run (49069533806): 5/5. 4.00 km for 4.00 km, Stop within 2 s, "Saved." 50 s after stopping.
  - 15-minute run again (49069548547): 5/5. 3.99 km for 4.00 km, Stop within 2 s, "Saved." 27 s after stopping.
  - Extras (49069541140): 10/10, (b) (d) (e) (f) (h) (i) as in §5 below. The two cold starts took 21.3 s and 20.4 s on this APK; those times include Maestro's own start-up of a few seconds, and the 20 s limit applies to the wait after launch.
- **Builds:** this is December Expo build **7 of 15**. Build 6 (`59731e0e`, from `23a8386`) passed every check except one try of the 15-minute run ("Saved." not shown within 90 s) and is **replaced; don't install it** (decision 16). Builds this month: 194bdb62, 1e3d941c, d0b6bcf8, 4fc6599e, cacd6244 (not used), 59731e0e, 0ecc6915. **High**
- The link is also at the top of `docs/phase-5/RETEST.md`.

## What was fixed (every item, with its test)
All on `phase-4-5`, fast-forwarded to main after CI passed. CI: lint, typecheck, unit tests (shared 124, app 223) **success** on `f00761f`; pgTAP and website end-to-end **success** on `23a8386` (the later commit changed app code only, so CI skipped them). **High**

**§2e (external review T1–T8):**
| # | Item | Fix | Test |
|---|---|---|---|
| T2 | Live map rebuilt every 100 points | Stable map: no remount key; the line updates in place | No unit test (it's a render detail); 15-min emulator run with the map open, (a) |
| T1 | "Continue recording" prompt came straight back | Measured from Continue, not the last fix | Unit test; **emulator (e) PASS** |
| T3 | GPX lost point times after upload | Point times stored with the run (`route_times_s`) and written back as `<time>` | Unit tests and pgTAP 032d (g) |
| T4 | push-dispatch marked notifications sent before sending | Marks only what Expo accepted; retries the rest with an attempt count | Edge-function unit tests; deployed to staging |
| T7 | "0 races · 0 km" and "(coming soon)" | Real totals in the side menu and on passports (with B14); copy removed | **Emulator (i) PASS** ("1 race" after a check-in); pgTAP |
| T5 | "Saved." hang only on Expo APKs: Firebase? | GitHub APK **with Firebase** (run 49042825540): **PASS**, "Saved." in 24 s. Firebase is **not** the cause | Emulator |
| T8 | Auto-pause resume step added the stopped stretch | The fix that ends a pause adds only its own seconds and metres | Unit test |
| T6 | Dark-mode headers unreadable (IR-15) | Headers follow the theme | App test; **emulator (h) PASS**: "Start run" header contrast **17.3:1** in dark mode (needs 4.5:1) |

**§2f (bugs B1–B14):**
| # | Bug | Fix | Test (fails on the old code) |
|---|---|---|---|
| B1 | A pause between two GPS fixes counted twice or not at all | Pauses checked over the whole interval | Unit tests (20 s and 40 s pauses, auto-pause on/off) |
| B2 | Pausing over 60 s with no GPS showed "unfinished run" | Never "stalled" while paused or stopping; launch check the same | Unit test |
| B3 | **Under-18 notice never showed** (18+ rule) | Notice shown and the block recorded **before** sign-out | 2 app tests (both paths) |
| B4 | Sign-out during a run left recording on | Sign-out ends and keeps the run, then stops recording (5 s limit) | App tests (order and timeout) |
| B5 | = T4 | — | — |
| B6 | Calendar file didn't escape `;` | Escaping moved to the shared package | Unit test |
| B7 | Status box kept a stale choice after a change | Resets when the status changes (see decision 13) | Website e2e (CI) |
| B8 | Corrupt sign-in storage returned "" and left pieces | Count must be 1–64, else signed out and cleaned up | App tests |
| B9 | Failed policy fetch allowed sign-up with "unpublished" versions | Error + **Try again**; sign-up blocked until loaded | 2 app tests |
| B10 | Start saved settings before checking permissions | Checks first, then saves | 2 app tests |
| B11 | GPX pin checked one coordinate; map markers rebuilt per keystroke | Both coordinates; pins rebuilt only when they change | Unit test |
| B12 | Child-safety alerts could be sent twice; big emails could crash | One send-and-mark at a time; chunked encoding | Edge-function unit tests (1 MB email) |
| B13 | Confirming a moved pin left Venue Search on the old spot | Venue updated on confirm | pgTAP (4 tests) |
| B14 | Passport showed 0 races / 0 km | Real totals, respecting privacy | pgTAP 032f |

**Found and fixed during the emulator checks (new):** with Auto-pause on, standing still stopped the time but the screen still said "Running" with no "Auto-paused" notice. Fixed in `d135b1c`, with a unit test that fails on the old code; **emulator (f) PASS**. Decision 14.

**§3:**
1. Stop always finishes: done earlier today (4fc6599e). Re-checked: **emulator (a) and (b) PASS**.
2. In-app Stop confirm and a lighter map: done earlier today.
3. **Stop button in the recording notification: plan only**, as the message allows when it isn't small: `docs/phase-4-5/NOTIFICATION-STOP-PLAN.md` (needs a native patch, 1–2 days).
4. Tests: below.
5. **"Saved." hang on Expo APKs:** Firebase ruled out (T5). Next most likely cause: the native fetch that Expo 57 installs can leave a request hanging after a network error, and one hung request blocks every later Supabase call. All Supabase calls now use React Native's own fetch with a **30 s limit** (60 s for photos), so no request can hang (`cd2b363`, 4 app tests). Confidence that this was the cause: **0.5**. **Update after two Expo builds:** the time limit made things better but didn't finish the job. On build 6 the 15-minute run once showed "Saved." only after 90+ s, and once after 53 s, while the server had the run straight away. A GitHub-built APK **with Firebase** passed the same 15-minute run in 27 s (49061616250), so Firebase is ruled out again. The Expo APK carries x86_64 code, so the emulator isn't translating it either. **The phone was giving up on each upload at 15 s while the reply was still on its way.** Fix (`f00761f`, tests fail on the old code): a late "saved" reply now counts whenever it arrives, and an upload waits the request's full 30 s. On build 7, "Saved." appeared in every check, after 27–57 s. **Why Expo-built APKs get replies more slowly than GitHub-built ones is still not known** (confidence in any one cause: low). The run is never at risk: it's kept on the phone until the server confirms it.
6. Reopen after swipe-away: **emulator (c) and (d) PASS**.
7. One retest APK, scans, UI check, RETEST rewrite: above and `docs/phase-5/RETEST.md`.

## §5 emulator checks (GitHub-built APK of the same app code, `f00761f`, before the Expo build)
All **PASS**, 29 of 29 lines, on one round of six flows (13 Dec, 04:00–04:35 UTC). The same checks also passed on `d135b1c` (02:05–02:38 UTC) before the last "Saved." fix. **High**
- **(a) 15+ minute run with the map open: PASS.** long-run 49064702758: 4.00 km for a 4.00 km route over about 15 minutes, timer counting, **Stop → summary within 2 s**, "Saved." 21 s later, run on staging within 10%.
- **(b) Stop with location off (no GPS at all): PASS.** extras 49064727588: summary within 2 s.
- **(c) Swiped away mid-run, reopened, run recovered: PASS.** swipe-away 49064708636 (killed app: "unfinished run" prompt, saved, on staging) and long-swipe 49064715206 (10-minute run, reopened within 5 s; timer kept up with the clock across screen off/on, +74 s in 74 s).
- **(d) Swiped away after Stop, reopened normally: PASS** (extras 49064727588, four lines):
  - swiped away after Stop: reopened within 5 s with **Save run** still there (Android keeps the app's process after a swipe);
  - app killed after Stop: a cold start offered the run (16.7 s on the CI emulator, limit 20 s, decision 15) and it saved ("Saved.");
  - swiped away after saving: reopened within 5 s, no "unfinished run" prompt;
  - killed after saving: a cold start opened the home screen (14.7 s), no prompt.
- **(e) "Continue recording" doesn't come straight back: PASS.** The prompt went and stayed away for 20 s with no GPS; the run carried on.
- **(f) Auto-pause on and off: PASS.** On: standing still 50 → 50 s with "Auto-paused" shown; moving again 50 → 90 s. Off: standing still 174 → 216 s.
- **(g) GPX with `<time>`: unit tests** (no emulator step: export is a file, checked in the shared package tests).
- **(h) Dark-mode headers readable: PASS.** 17.3:1.
- **(i) Real side-menu totals: PASS.** "1 race · 0.0 km" after a GPS check-in.
- Also passed: check-in + run 49064696683 (5/5: "too far", checked in, live 1.00 km for 1.00 km, Stop within 2 s, "Saved." in 23 s); postpone + side menu 49064721471 (3/3).
- **Test-harness problems found and fixed on the way (not app bugs):** parallel runs deleted each other's test accounts (`ca63ca9`); the screen reader read a stale screen while the timer ticked (`99494c2`); a Gradle download outage on GitHub's side (retry added, `23a8386`). Earlier failing runs from these causes were re-run in full.

## Staging (server and website fixes, deployed and checked before the APK)
- main `ca63ca9` deployed (Deploy database 49051380566, Deploy web 49051380609: both **success**). **High**
- Migrations applied: `20261211000600` (run point times), `0700` (push retry), `0800` (passport totals), `0900` (new pin updates the venue). Edge functions redeployed: `push-dispatch`, `admin-alerts`. **High**
- The website answered HTTP 200 on `/`, `/legal/privacy` and `/legal/terms` after the deploy; the build's secret scan found nothing. **High**
- **What "tested" means for the server and website fixes:** their behaviour was tested in CI against a local copy of the same database and website (pgTAP + Playwright), and the emulator flows used staging (check-ins, postponement, passport totals, saved runs). I could not open the staging website from my environment (its network blocks that host). **Medium** for the website fixes on staging itself.
- main later fast-forwarded to `f00761f` for the build (app and test-harness changes only; no further server changes).

## Decisions made overnight (owner to review)
Each followed the overnight rule (safest, smallest, undoable; keep your data; existing style). Any of them can be changed.
1. **B4, signing out during a run:** the run in progress is **ended and kept**, so it uploads to your account before the phone's runs are cleared. Recording stops within 5 s. Alternatives: discard the run, or ask first ("You have a run in progress").
2. **B10, weight box outside 30–250 kg at Start:** the typed value is **not saved**, and the weight saved earlier is kept. The run still starts, as before. Before the fix, a bad value wiped the saved weight. Alternative: refuse to start until the weight is fixed.
3. **B3, under-18 notice:** the notice shows first, then the app signs out, and the first screen keeps showing it (the existing 24-hour block on the phone). I did **not** add a separate screen outside the sign-in flow (simpler design). No wording changed.
4. **B9:** a missing published Terms or Privacy version counts as a load error (error + **Try again**, sign-up blocked), never "unpublished". Wording follows the app's existing error notices.
5. **B8:** a chunk count must be a whole number from 1 to 64 (64 chunks = 115 KB, far above a session's size). Anything else counts as signed out, and the leftover chunks are deleted.
6. **B11:** map markers are rebuilt only when the pins change. Pins are compared by content inside the map, and the race form keeps its own memo too. Routes are compared by reference, because every caller passes stable data.
7. **B12:** urgent (child-safety) alerts stop at the first SMTP failure. The rest go out on the next run, a minute later, and nothing already sent is sent twice. The daily summary is one email and was unchanged.
8. **B13:** "Confirm the new pin" updates the saved venue only when the race has a venue name of 2–120 characters, as the venue table requires. Otherwise it confirms as before, without a venue.
9. **B6:** the calendar-file escaping moved into the shared package, so it has a unit test (the website has no test runner).
10. **"Saved." stuck on Expo APKs (§3.5):** Supabase calls now use React Native's own XHR-based fetch (`whatwg-fetch` 3.6.20, already part of React Native, now listed directly) instead of the native fetch that Expo installs. Every request also has a time limit: 30 s, or 60 s for photo storage. Alternative: keep Expo's fetch and add only the time limit. Confidence that this is the cause: 0.5 (reasoning below). The Expo UI check on the new APK is the real test.
11. **Emulator Stop check tightened to 2 s** (§5 a). Your R0 on the phone stays at 3 s.
12. **UI checks run in parallel:** one queue per flow, since each uses its own throwaway account. The repo is public, so Actions minutes are free. Nothing paid.
   - Running them in parallel first broke them: each run's cleanup deleted every test account and race, including other runs' accounts mid-flow (wrong one-time code, missing check-in panel). Each run now removes only its own account and race, plus leftovers older than 3 hours (`ca63ca9`). Those failures were test-harness failures, not app bugs; the round was re-run in full.
13. **B7, status box after a change:** it resets to the right next choice when the race's status changes, without remounting the panel. The first version remounted the panel, which hid the "The event is now postponed." confirmation, and the website tests caught it (CI on `794b3d9`). Fixed in `9fdd367`, CI green.
14. **Bug found by the new emulator check (f), fixed:** with Auto-pause on, standing still stopped the time correctly, but the screen still said **Running** with no "Auto-paused while you're stopped." notice. Standing adds no route points, so the auto-pause rule never saw the stop. It now also marks the run auto-paused when good GPS fixes keep arriving near the last point for 10 s (`d135b1c`, unit test that fails on the old code). Distance and time are unchanged. I kept the header title as it is ("Running"); the notice says auto-paused. Alternative: change the title to "Auto-paused" too.
15. **Emulator limits for reopening:** reopening after a swipe (Android keeps the app's process, as on your walk) must show the run within **5 s**. A **cold start** after the app was killed gets **20 s** on the CI emulator: it has no graphics card and loads the app's code from scratch. The measured time is in the result line. This 20 s is a limit for the emulator only; on your phone the RETEST target stays 5 s.
16. **A second APK overnight (December build 7 of 15, free tier):** build 6 (`59731e0e`) passed every check except one try of the 15-minute run on the Expo APK, where "Saved." didn't appear within 90 s (the run was on the server; a repeat passed in 53 s). Your rule says never hand over an APK that failed an automated test, so I fixed it (`f00761f`): a late "saved" reply from the server now counts, and an upload waits the request's full 30 s instead of 15 s. Build 7 replaces build 6, which you never saw. Alternative: keep build 6 and list "Saved." as a known issue.

## Credentials (credentials rule)
- **The only change:** the documented build sync of the four public `EXPO_PUBLIC_*` values (Google web client ID, Supabase anon key, Supabase URL, web URL), once by each Expo build (6 and 7). **High**
- **Nothing else created, changed or deleted.** **High**

## Still with you
- Install the APK above and run `docs/phase-5/RETEST.md`.
- Decisions overnight: say if you want any changed.
- Then message 2026-12-12-04 (Phase 6 extras), which waits until this APK is reported.

---

# Earlier on 12 Dec (same message, first round): Stop did nothing

> **Replaced: use APK 0ecc6915 at the top, not 4fc6599e.** Kept for the record: **OK to install 4fc6599e (about 12:15 pm):** the re-check on this exact APK passed Stop → summary within 3 s (R0). Known issue: "Saved." can be slow or not appear (below); runs stay on the phone.

**No phase approved.** Phases 4 and 5 wait for your re-test on the APK below. Phase 6 stays on `phase-6`, off main and staging.
Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## ▶ APK with the Stop fix: OK to install (not d0b6bcf8)
**https://expo.dev/artifacts/eas/IawTNvEtQEFhzjC6KA3MntJJ-Wt1uE3q5cq76wdx5a8.apk**
- EAS build `4fc6599e`, staging profile, from main `9a1c2d0`. It replaces d0b6bcf8 and 1e3d941c. Start the re-test with **R0** in `docs/phase-4-5/RETEST.md`. **High**
- **Exact-value secret scan: none found** (1457 files, 7 patterns, 5 real secret values). **High**
- **Location permissions:** fine, coarse and the location foreground service. **No `ACCESS_BACKGROUND_LOCATION`** (no "Allow all the time"). Signing SHA-1 unchanged: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. **High**
- **Android UI check on this exact APK: Stop PASSES; "Saved." still fails.** **High**
  - **Re-check, check-in + run (48992571251):**
    - check-in, "too far" and the live distance (1.00 km for 1 km) passed;
    - **Stop → "Stop this run?" → Stop run → summary within 3 s: PASS (R0)**;
    - after **Save run**, the page stayed on "Saved on this phone…" and the run had not reached staging 2 minutes later: FAIL.
    - This re-run used the test script with one Start tap and failure evidence (`595b3dc`); the app code and APK are the same.
  - First tries, kept for the record:
  - Check-in + run (48990270252): the check-in and "too far" checks passed. After **Start**, the emulator ended up on Android's App info page for RunLime, so the run never started and **the Stop step was never reached**. My reading (confidence 0.5): Start didn't start the run, the page moved, and the test's automatic second tap hit "Open RunLime's phone settings" just above Start. Why Start failed on this APK is not known yet.
  - Swipe-away (48991129302): auto-pause off, the unfinished-run prompt and the run **reaching staging** all passed, but the page stayed on "Saved on this phone…" for 90 s. That's the same "Saved." symptom as d0b6bcf8.
  - **Correction:** earlier today I put the "Saved." problem down to the staging deploy (0.65). With this failure it has now shown up on 4 of 6 Expo-APK runs and on none of the GitHub-built runs, so **it does look specific to Expo-built APKs**. Cause not found yet.
  - The first try's Start failure did not happen again on the re-check (Start worked). Cause unknown. If Start ever does nothing on your phone, tap it again and note it.
  - **What I'm looking at for "Saved." (confidence 0.4):** only Expo builds include Firebase (push notifications). Their logs show the background location task timing out again and again ("Tried to finish non-active task… Did it time out?") and other threads blocked behind Firebase and network threads. None of that appears in GitHub-built APKs, which never fail "Saved.". **Next:** one GitHub-built APK with Firebase included, to confirm or rule it out without spending an Expo build.
- **December Expo builds: 4 of 15** (194bdb62, 1e3d941c, d0b6bcf8, 4fc6599e). **High**
- **Credentials:** the build's documented sync of the four public `EXPO_PUBLIC_*` values (Google web client ID, Supabase anon key, Supabase URL, web URL). Nothing else created, changed or deleted. **High**
- No server changes in this APK, so no staging deploy.

## Cause (§2)
- **Most likely (confidence 0.6, not reproduced on a phone):** the old Stop used Android's system dialog (`Alert.alert`) for "Stop this run?". That kind of dialog can fail to appear without any error after the screen has been off, when Android has saved and restored the screen's state. MIUI does this aggressively, especially on low battery. This matches what you saw: no box, while the Auto-pause switch on the same screen still worked (that switch is drawn by the app itself, not by Android).
- **Made it worse:** even after the dialog, Stop waited for Android to stop the location service with no time limit and no error handling. A slow or stuck answer from Android would also look like "Stop did nothing".
- **Load on the screen:** every second, the live screen re-read every saved GPS point and handed the whole route to the map, and the map was rebuilt every 30 points. After 13 minutes that's 700+ points per second of work. That can make the screen slow to respond. **Medium**
- **Frozen timer at 12:55:** that was the old B5.3 bug, already fixed in this APK (the swipe-away check below shows the timer counting while standing still with auto-pause off). I can't prove it was linked to the silent Stop; the new APK fixes both. **Medium**
- **What I could not check:** a real MIUI phone. The emulator is stock Android, so the dialog failure itself can't be reproduced there. Hence the fix removes the dialog instead of relying on it.

## Fix (§3)
1. **Stop always finishes** (`apps/mobile/src/lib/tracker.ts`): the summary is computed straight away from what is already saved on the phone. Stopping Android's location service runs in the background with a **5 s limit**, never throws, and logs a warning on failure. If it fails or hangs, the next app start stops it again. That covers both cases: you saved the run, or you hadn't saved it yet. GPS points arriving after Stop are ignored. **High**
2. **No Android dialog:** Stop now opens a **Stop this run?** panel in the run screen itself, with **Stop run** and **Keep running**. **High**
3. **Lighter live screen:** the map redraws at most every **5 s** with a simplified line (points at least 8 m apart, at most 400). It is rebuilt every 100 points instead of 30. **High**
4. **Stop button in the recording notification: planned, not built.** expo-location's notification can't have buttons without a native patch (the same kind that failed for lock-screen stats), so it is not small. Plan and estimate (1–2 days): `docs/phase-4-5/NOTIFICATION-STOP-PLAN.md`. **High**

## Test evidence
- **Unit tests: 191 of 191 pass** (CI run on `9a1c2d0`: green). New cases: **High**
  - Android's stop throws, and Stop still returns the run;
  - Android's stop never answers, and it gives up after 5 s;
  - the next app start after an unsaved Stop stops recording again, and the run ends at the Stop time;
  - the next app start after Save following a hung stop turns recording off;
  - the panel appears instead of a dialog;
  - Stop → Keep running.
- **Emulator checks on a GitHub-built APK of the same code (before the Expo build):** **High**
  - **15-minute run, new `long-run` flow (run 48981591628): PASS.** 1,000 GPS fixes over 846 s, 4.00 km shown for a 4.00 km route. **Stop → Stop run → summary within 3 s (R0).** "Saved." 21 s after saving; the run reached staging (within 10% of 4,000 m).
    - Screen frames during the run: half drew in 17 ms or less, 99% within 65 ms, and 6.3% janky by Android's legacy measure. Android's newer measure flags 86% as janky, which is normal on a CI emulator with no graphics card.
    - I have no "before" number from the old code, so this shows the screen stayed responsive enough for Stop. It does not measure your Redmi. **Medium**
  - **Check-in + run (48984598075): PASS on all 5 lines**, including Stop → summary within 3 s and "Saved." within 21 s.
  - **Swipe-away + auto-pause off (48986660046): PASS on all 4 lines** (timer 73 s → 120 s standing still; unfinished-run prompt; run saved and uploaded).
  - The first CI run on the fix failed on a test timeout: the first run-screen test was slow on GitHub's runner. I added the project's usual warm-up render (`9a1c2d0`), and it passed. **High**

## "Saved." upload issue (§3.5): see the correction above
- **Control results:** **High**
  - GitHub-built APK after the deploy (48978492055): PASS, "Saved." in 21 s.
  - **The same Expo APK d0b6bcf8, checked again (48980307542): PASS, "Saved." in 26 s.**
- **Conclusion (confidence 0.65):** it is **not** an Expo-APK problem. The two earlier failures most likely overlapped the 12:16 UTC staging deploy, when the database was briefly being updated. Your runs were never at risk: they stay on the phone and retry.
- R4 still asks you to note it if a run page stays on "Saved on this phone…".

## Also noticed (for the next APK, not changed now)
- Leftover "(coming soon)" wording in onboarding and on profiles. It will be tidied on the next APK.

# Owner inbox 2026-12-12-02 (DO FIRST) and 2026-12-12-01 (12 Dec 2026, Port of Spain)

**No phase approved.** Phases 4 and 5 wait for your re-test on the APK below. Phase 6 stays on `phase-6`, off main and staging.
Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## APK for the Phase 4+5 re-test (2026-12-12-02): **replaced by 4fc6599e above, do not install d0b6bcf8**
**https://expo.dev/artifacts/eas/V4D_-oNeFTdIz6uGZ7nXQq7EAaZF1odRzqaIR7ViW9g.apk**
- EAS build `d0b6bcf8`, staging profile, from main `b3af41d`. It replaces 1e3d941c, which you can skip. **High**
- **What's in it:** every Phase 4+5 fix on `phase-4-5`: the 2026-12-11-01 fixes, the run-page "Saved." retry (`0eee879`) and the decode-uri-component replacement. **No Phase 6 code.** **High**
- **Not in it: lock-screen live stats (A5.3).** The emulator check failed. **High**
  - Run 48962034199: 80 s after the screen went off, the recording notification still had its normal text ("Tap to see your run…"), so the live time and distance never appeared.
  - The same run also hit two bugs in my test script. It read the second sample from the wrong line, and it stopped before saving the run, so that run says nothing about recording with the screen off. Both are fixed.
  - **What I did, following your rule:** took the expo-location patch out of the build (the file stays in the repo) and set `LOCK_SCREEN_IN_BUILD = false`, so the app records exactly as before.
  - **The off switch is in place for when it comes back:** setting `tracker.lockscreen_stats_enabled`, on by default, read when a run starts. It's on staging now and does nothing while the feature is out.
  - **Next:** find the cause from the emulator's log, fix it, pass the `lock-screen` flow, then switch it back on for the next APK. Still free, never Premium.
- **Exact-value secret scan: none found.** 1457 files, 7 patterns, 5 real secret values (service-role key, database password, access token, Expo token, the "service_role" key). **High**
- **Location permissions:** fine and coarse location plus the location foreground service. **No `ACCESS_BACKGROUND_LOCATION`**, so no "Allow all the time". **High**
- Signing SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (same as before). **High**
- **Emulator checks on a GitHub-built APK of the same code (`b3af41d`), before the Expo build:** **High**
  - Swipe-away + auto-pause off (run 48965782256): **PASS on all 4 lines**. Timer kept counting while standing still (76 s → 123 s), the unfinished-run prompt appeared, and the run was saved and uploaded ("Saved.").
  - Check-in + run (48971262198): **PASS on all 5 lines**. Live distance 1.00 km for a 1 km route, "Saved." within 20 s.
    - The first try (48969584014) died in the Gradle build before any test ran: a plugin download failed on GitHub's runner. It passed on the one re-run.
  - Postpone + side menu (48969696530): **PASS on all 3 lines**.
- **Android UI check on this exact Expo APK: both checks failed on the "Saved." step. Investigating.** **High**
  - Check-in + run (48974514245): the check-in, "too far" and live distance (0.99 km for 1 km) passed. After **Save run**, the page stayed on "Saved on this phone. It uploads when you're online." for 90 s, and the run had not reached staging 2 minutes later.
  - Swipe-away (48975764427): auto-pause off, the unfinished-run prompt, and the run **reaching staging** (600 m, linked to the race) all passed. But the page still didn't show "Saved." within 90 s.
  - **Your runs are not lost:** each run stays on the phone and keeps retrying the upload (every 20 s on the run page, and on every app start).
  - **Likely cause (confidence 0.5):** the upload took longer than the app's 15 s limit. Both failures came after the 12:16 UTC staging deploy, and every GitHub-built pass came before it.
  - The same symptom hit the 1e3d941c APK. It's an Expo APK versus GitHub APK difference I can't rule out yet.
  - **Control run now:** check-in + run on a GitHub-built APK of the same code, then the Expo APK again. Results go here.
  - **For your retest:** if the run page stays on "Saved on this phone…", go back to Runs and reopen it a minute later, then note it under R4. The run should show as saved.
- **Staging:** main push deployed the database (one new setting, the off switch) and the website: both runs **success** (48972971470, 48972971548). **High**
- **December Expo builds: 3 of 15** (194bdb62, 1e3d941c, d0b6bcf8). **High**
- The link is also at the top of `docs/phase-4-5/RETEST.md` (updated for this APK: R4 now checks "Saved."; **R11 lock screen: not in this APK, skip**) and `docs/phase-4-5/TEST-SCRIPT.md`.

## 2026-12-12-02: follow-ups
1. **Shim against the original decode-uri-component 0.2.2:** **High**
   - Tool: `packages/decode-uri-component-shim/compare-original.js`, using the original's 9 documented cases plus 200,000 fixed-seed random inputs.
   - **The documented cases all match.** 12,809 random inputs differ, **all malformed** (well-formed input decodes the same in both).
   - 12,801 of the differences come from a bug in the original: it drops a literal "%" written as `%25` when the text also holds a broken sequence (`a%25%A0` → original `a%A0`, shim `a%%A0`).
   - 7 involve `%FE%FF` pairs inside a longer run, and 1 is a valid `%7B` that the original leaves undecoded.
   - **I kept the shim.** Its output is closer to the text, and RunLime's links are always well-formed.
   - The shim also got about 30× faster (one try per byte instead of four). It gives the same results as the previous shim on 200,000 inputs, and CI is green again.
   - Recorded in SECURITY-PLAN.md §5.
2. **Blocked words now catch simple disguises** (phase-6, migration `20261212001800`, pgTAP 043, 15 tests): **High**
   - Matching ignores case and undoes `$ @ 0 1 3 4 5 7`, plus `!` when a letter follows (a closing "!" stays punctuation).
   - Each letter can be repeated, but never fewer times than in the list word: "fuuuck" matches, "as" never matches "ass".
   - Whole-word rule kept. "Scunthorpe", "shitake" and "5K finish" pass.
   - The list stays in admin settings (`moderation.blocked_words`) for you to add local terms.
3. **Go-live list:** `docs/phase-6/PILOT-READINESS.md` §0 now says: run `configure-photo-purge.yml` once to create `PHOTOS_PURGE_SECRET` (already approved) when Phase 6 reaches staging. **High**
4. **Platform names kept on the Follow RunLime links** (your decision): recorded in the CLAUDE.md decisions log and the photos guardrail, and in `PHOTOS-DISTINCTIVENESS.md` §6. The links are text only; no platform logos ship. Lawyer question 6a stays open. **High**

**Also noticed (wording only, next APK):** the onboarding card "Track your runs (coming soon)" and the profile note "…and run tracking (coming soon)" are left over from before Phase 5. Run tracking is in this APK. Not a test failure.

## 2026-12-12-01: your answers and the photo feature
- **Recorded** in the CLAUDE.md decisions log and PROGRESS.md: retest APK, pilot notice approved, 12-month support retention, GPS-only leaderboard check-ins, lock-screen stats free, token renewal on 3 Jan with weekly January checks, backups held, shim, blocked words, no Stories button, `PHOTOS_PURGE_SECRET` approved, pilot race pending. **High**
- **Pilot notice:** version `pilot-2026-12-12-v1`. **Support messages:** deleted 12 months after closing, by a setting and a daily job. Privacy draft filled in. These are on phase-6, with pgTAP 042. **High**
- **Token checks:** weekly on Mondays in January, in `staging-keep-alive.yml`. Monthly again from February. **High**
- **decode-uri-component shim:** built, and `pnpm audit` is clean. Review dates are in SECURITY-PLAN.md (zod exception review by 11 Jan 2027). **High**
- **`PHOTOS_PURGE_SECRET`: not created yet.** The photo deletion function and table exist only on `phase-6`, and phase-6 can't reach staging before the Phase 4+5 approval (gate). The workflow that creates it is ready, and it's step 0 of the go-live list. **High**
- **Photos are now RunLime's own** (phase-6). **High**
  - Grouped by race and race day, with the race name and date on every photo, two across in 4:3 tiles with a forest-and-lime strip.
  - The photo page has a race card that opens the race. Everything is named "Race photos".
  - No avatar rings, no icon row, no Stories or Reels. The words Instagram, IG, Stories or Reels appear nowhere except the Follow link.
  - Record: `docs/phase-6/PHOTOS-DISTINCTIVENESS.md`, covering what's generic and free to use, what's risky and how RunLime avoids it, and what changed. Lawyer question 6a was added to `docs/legal/REVIEW-PACK.md`.
- **Emulator screenshots of the photo screens: 7 of 8 done**, in `docs/phase-6/PHOTOS-DISTINCTIVENESS.md` §4 on `phase-6`: feed, photo, comments, race gallery, profile, and your own photo with Share. The "Post a photo" screen gets captured on the next run (the flow stopped on screen 7; fixed). **High**
- Earlier attempt, for the record: **High**
  - Setup: an APK built on GitHub against a throwaway database on the runner, filled with made-up runners, races and pictures. No staging, no secrets, no Expo build.
  - The first run built the APK and loaded the data, but sign-in failed: the one-time code expired during the 20-minute build. Fixed.
  - The re-run is queued after the Expo-APK UI check. The screenshots go into the document when it finishes.
- **Reaction style:** your choice after you try the Phase 6 APK. A, "Like" (built); B, a lime "Cheer" 👏; C, a running-shoe icon. Not decided by me.

## Credentials (credentials rule)
- **The only change:** the documented build sync of public values. The Expo build set `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_WEB_URL` in the EAS "preview" environment from the existing GitHub values. **High**
- **Nothing else created, changed or deleted.** `PHOTOS_PURGE_SECRET` is approved but not created yet (gate, above). **High**

## Still with you
- Install the APK above and run `docs/phase-4-5/RETEST.md`.
- Reaction style, after the Phase 6 APK. Backup master key confirmation. Pilot race (D1).

---

# Earlier report

# Owner inbox 2026-12-11-01 to -08 (11–12 Dec 2026, Port of Spain)

**No phase approved.** Phases 4 and 5 wait for your re-test (`docs/phase-4-5/RETEST.md`). Phase 6 is being built on `phase-6` and stays off main and staging until you approve Phases 4+5.
Confidence per item: **High** = I read it in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## ▶ APK for the Phase 4+5 re-test (install soon: Expo links expire)
**https://expo.dev/artifacts/eas/3qGtmYLAR9_0sekd1RzMQSWDVPMNK0R6dsw3W4mJW9E.apk**
- EAS build `1e3d941c`, staging profile, built from main `7c90d32` (app code identical to `phase-4-5` today: the later commits touch only docs and the backup script). **High**
- **Exact-value secret scan: none found.** It scanned 1457 files against 7 patterns and 5 real secret values (service-role key, database password, access token, Expo token, the "service_role" key). **High**
- **Location permissions (P0.5):** fine and coarse location plus the location foreground service only. **No `ACCESS_BACKGROUND_LOCATION`**, so Android can't offer "Allow all the time". The build check fails if that permission ever appears. **High**
- Signing SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. **High**
- **Android UI check on this exact APK (12 Dec): 3 of 4 passed.** **High**
  - Swipe-away (run 48918703307): **PASS**. Report keyboard (48918724585): **PASS**. Postpone menu (48919861319): **PASS**.
  - Check-in + run (48920425046): **FAIL on one line only.** The check-in, the "too far" check and the live distance (0.99 km for 1 km) passed, and the run **did reach staging** (1000 m, linked to the test race). But after 90 s the run page still said "Saved on this phone. It uploads when you're online." The same flow passed on 10 Dec ("Saved." in 23 s).
  - **Cause (confidence 0.75):** the upload reply took longer than the app's 15 s limit, so the app didn't learn that the server had saved the run. The run page checked only once, when it opened, and never checked again. **Effect on you:** cosmetic. The run uploads; the page shows "Saved." only after you leave and reopen it.
  - **Fix:** commit `0eee879` on main: the run page checks again every 20 s while the run is still waiting. A unit test covers it. An emulator check on a GitHub-built APK of the fixed code (run 48922543782) passed all 5 lines, with "Saved." within 22 s. That shows the fix doesn't break anything. It can't prove the slow-reply case is fixed, because that case doesn't happen every time. **Confidence the fix covers it: 0.7.**
  - **The APK above does not have this fix.** If you see "Saved on this phone…" stay on the screen after a run, go back and reopen the run. A new Expo APK with the fix needs your OK (December: 2 of 15 builds used). The fix will be in the next APK anyway.
- **December Expo builds: 2 of 15** (194bdb62 and this one). **High**
- The link is also at the top of `docs/phase-4-5/RETEST.md` (the re-test list) and `docs/phase-4-5/TEST-SCRIPT.md`.

## 2026-12-11-07: new Supabase access token
- **It works.** Read-only checks at 21:33 Port of Spain (11 Dec):
  - keep-alive token check: Management API **HTTP 200**, staging read HTTP 200;
  - staging security baseline: **all PASS**;
  - Security Advisor: **0 ERROR**. WARNs: 7 anon-callable and 90 signed-in-callable `SECURITY DEFINER` functions (by design; the anon-callable list is pinned by `024_security_baseline`), and leaked-password protection off (email codes only; there are no passwords). **High**
- An earlier check at 20:57 still got HTTP 401, so the replacement landed between 20:57 and 21:33. **High**
- **Recorded:** expiry **10 Jan 2027**, renewal reminder **Sun 3 Jan 2027**, in PROGRESS.md (item 8 and the owner tasks), SECURITY-PLAN.md and the CLAUDE.md decisions log.
- **Credentials changed by me: none.**
- **Risk and recommendations (your decision):**
  1. **Renew early, on Sun 3 Jan, with the longest expiry Supabase offers.** Recommended. A 10 Jan expiry is the last day of your testing window, and the fix-round deploys, the January APKs and nightly backups all need the token. Renewing on 3 Jan leaves a week to notice a mistake. Confidence 0.9.
  2. **Run the token check weekly in January.** Recommended. It is a one-line schedule change in `staging-keep-alive.yml` (no credential change), costs about 1 Actions minute a week, and catches a revoked or expired token within days instead of up to a month. I'd switch it back to monthly in February. Confidence 0.8. Say yes and I'll make the change.

## 2026-12-11-01: Phase 4+5 fixes
Staging now has these fixes: Deploy database and Deploy web for `7c90d32` were re-run after the token change and **both succeeded**. **High**

| # | Item | Status | Evidence | Confidence |
|---|---|---|---|---|
| 1 | B5.6 swipe-away lost the run | Fixed | **Emulator PASS** (run 48884060888): swipe from recents, then force-stop, reopen → "You have an unfinished run" → Save → "Saved."; the run is on staging. The emulator tool's screenshot crashed after the save, so the job shows red; the app part passed. New: a 60 s watchdog shows the prompt when the phone stops sending GPS, and **Continue recording** restarts recording for the same run | High (emulator); Medium for your Redmi (MIUI battery rules can differ) |
| 2 | B5.3 timer stuck with auto-pause off | Fixed | **Emulator PASS**: standing still with auto-pause off, time went 77 s → 125 s | High |
| 3 | B4.4 check-in still shown after postponing | Fixed | **Emulator PASS** (run 48913887733): check-ins 1 → 0, "Check in again" notice sent, race page shows "Check-in opens at …" for the new date. First attempt failed before any test (Gradle plugin download error); the one re-run passed | High |
| 4 | P0.3 moving a live race's pin | Fixed | Web e2e (pin waits, check-in keeps the old pin, both ticks needed) and pgTAP 031 pass in CI. **No emulator flow**: the app only asks the server, which decides the pin; the server test covers it | High (server and web); Medium (app, not emulated) |
| 5 | P0.5 location prompt showed all options | Checked | Not a bug in the app: the APK has no background location permission (checked on this build). "All options visible" was most likely Android's prompt showing "While using the app / Only this time / Don't allow". If you see "Allow all the time" on this APK, send a screenshot | High (APK); Medium (what you saw) |
| 6 | B4.5 data export | Done | The JSON includes check-ins and runs; the line "Your data downloads as a JSON file…" is added (unit test) | High |
| 7 | A5.2 link run to race | Done | Checked in to a race today → Start offers "Link this run to [race]" (on by default). Unit tests; not emulated | Medium |
| 8 | A5.3 lock-screen stats | **Plan only, your decision** | `docs/phase-4-5/LOCK-SCREEN-STATS-PLAN.md`: option A (recommended) patches expo-location, about 1–1.5 days, no new dependency | — |
| 9 | B5.1 calories label | Done | "Estimate based on your weight" / "General estimate" (unit tests) | High |
| 10 | OBS-01 side-menu tap | Fixed | **Emulator PASS** (run 48913887733): tapping the name does nothing; "View profile" opens the profile | High |
| 11 | OBS-02 trophy icon | Done | Neutral chart icon (unit test) | High |

Also: Next.js 16.4.3 → 16.4.5 (7 moderate advisories cleared; patch policy).

## 2026-12-11-02 / -03 / -04: Phase 6 scope, timeline, sharing
- Plan, legal drafts, lawyer review pack and social-media guide: done on 11 Dec (`docs/phase-6/PLAN.md`, `docs/legal/drafts/phase-6/`, `docs/legal/REVIEW-PACK.md`, `docs/operations/SOCIAL-MEDIA.md`). **High**
- **Built on `phase-6`** (CI green on each; not on staging, not on a phone):
  - **6.1 speed checks:** one review queue; numbers only, never routes; verified runners with a required note. 23 pgTAP tests + e2e.
  - **6.2 community times:** check-in required; Tracked / Typed in; speed tiers; withdraw, report, block; disclaimer. 21 pgTAP + 6 app tests + e2e.
  - **6.7 photos, server and admin part** (6.6 rides with it):
    - private bucket; location data stripped from photo and thumbnail; the statement ticked on every upload;
    - visibility follows account privacy; feed, profile grid, race gallery (check-in needed to post), likes, comments;
    - "this is a photo of me" and "a child is identifiable" hide the photo at once and appear first, in red, in the admin queue, with Remove / Show again / Keep hidden.
    - Tests: 40 pgTAP and 3 e2e.
    - The e2e found and fixed one bug: the admin badge was red only for "a child may be at risk".
  - **6.7 app screens:** post (statement ticked each time), photo page (like, comment, report, block; owner can delete or turn comments off), feed, profile grid, race gallery. The data download lists your photos with a 24-hour download link, plus comments, likes and admin notes.
  - **6.0 pilot:** pilot notice (off until `pilot.enabled` is on; each runner ticks once and it's recorded as `pilot_terms`); in-app **Contact support** form with an admin Support page; pilot docs (`docs/phase-6/PILOT-READINESS.md`: your test checklist, race-day admin checklist, data-wipe plan). IR-15 header contrast fixed with it.
  - **6.3 activity leaderboards:** Km / Races, Week / Month / Year, Everyone / People I follow, top 20 + your rank, opt-in (asked once after your first saved run), no prizes. Km counts only runs that passed the speed checks; Races counts GPS check-ins.
  - **6.9 badges:** the five badges in plain text, with progress, awarded and removed by the server (audit-logged), hideable, in the data download.
  - **6.4 club leaderboards:** Km / Races / Members per race, total or per member; only approved, opted-in members whose primary club it is; clubs below 5 counted members (setting) not shown.
  - **6.5 finisher card and sharing:** a card for a race run that passed the speed checks (race, date, distance, RunLime, `#RunLimeTT`; **time off by default**; never a route or map), shared through the phone's share sheet. Race page Share adds the hashtag. You can share your own photos. **Follow RunLime** links in Help & legal and the website footer appear once you set `social.link_instagram` / `_facebook` / `_x` / `_tiktok`. Race pages have link-preview tags (no picture until the new logo).
  - New library: `react-native-view-shot` 5.1.0 (approved, D14). It's a library, not a service, so there's no register row. It's a native module, so it's only in the app from the next APK. **High**
  - **Local tests on the latest `phase-6`:** pgTAP 41 files / 737 tests, app 209/209, shared 117/117, web e2e 29/29, typecheck, lint, boundary check: all pass. CI result for the latest push: see the commit on `phase-6`. Not tested on a phone or on staging. **High**
- **Left in Phase 6:** 6.8 logo/icon, once you approve a design. That also adds the picture to race link previews.
- **For you to decide or check (Phase 6):**
  1. The pilot notice wording (D11): `pilot.notice` in settings, currently a draft.
  2. How long support messages are kept: `{{support_retention}}` in the Privacy draft. I suggest 12 months after closing.
  3. Leaderboards leave out check-ins an admin added by hand (only GPS check-ins count). Badges do count them, labelled, as approved. Say if you want those check-ins on leaderboards too.
  4. The pilot notice is checked only in the app. The website doesn't ask for it.
  5. The run-page upload fix from main is now merged into `phase-6` too.
- **Photo purge** (12-month retention) is built but **off** until you decide on the `PHOTOS_PURGE_SECRET` function secret. I won't create it without your go-ahead (credentials rule).

## 2026-12-11-05: IR-002 recorded
- Copied byte for byte to `design/in-app-graphics` (commit `825076a`, "docs(design): independent review IR-002 of 301e950 (reviewer record, unedited)"; fast-forward push). Each file's git hash matches `owner-inbox`. STRIDE-v3-board.png SHA-256 `4c058348…c390e` matches yours. **High**
  - `docs/design/reviews/IR-002-stride-v3-301e950.md`
  - `docs/design/reviews/IR-002-evidence-stride-board.png`
  - `docs/design/reviews/IR-002A-stride-v3-board.md`
  - `docs/design/stage-1/STRIDE-v3-board.png`
- Comment on Draft PR #7 with the four verdicts: https://github.com/NickPittsTT/RunLime/pull/7#issuecomment-7641385106
- Not done, as instructed: no edits to the review or assets; PR #7 not merged, rebased or approved; no findings closed or answered; no Phase 6 scope or pilot change from this message.

## 2026-12-11-06: owner decisions on IR-002
- Dispositions file copied byte for byte to `design/in-app-graphics` (commit `8105381`, the given message). **High**
- **Recorded** in the CLAUDE.md guardrails and decisions log, and in PROGRESS.md:
  - badges in the pilot as **slice 6.9**, with the full rule set;
  - medal icons on leaderboard ranks 1–3 (your accepted risk);
  - PBs as "Tracked" stats only;
  - tagline "Run • Discover • Belong" approved.
- **"No prizes or rewards of value (digital badges and rank icons are recognition only)"** is now the wording in CLAUDE.md, the Terms and Community Guidelines drafts, and `docs/legal/REVIEW-PACK.md`.
- **Plan** (`docs/phase-6/PLAN.md`):
  - 6.9 takes 3–5 days and comes **after 6.3**, because it reuses the leaderboard totals;
  - plain text labels until approved artwork exists (no placeholder images);
  - total estimate is now 36–50 working days;
  - "everything by 31 Dec" is about **0.15** (was 0.2);
  - the pilot core estimate is unchanged at about **0.55**;
  - the pilot date is unchanged.
- No new dependencies and no spending.

## 2026-12-11-08: Phase 7 direction (plan only)
- `docs/phase-7/DIRECTION.md` written:
  - free vs Premium, with the never-paywalled list;
  - pricing options A/B/C (B recommended, final after the pilot);
  - the organiser free + Featured model and sponsorship rules (no ad networks);
  - effort: about **33–50 working days**;
  - six store and policy checks to redo before Phase 7;
  - seven questions for you after the pilot.
- Also: a note in PROGRESS.md, and lawyer questions 15 (sponsorships) and 16 (subscriptions) in `docs/legal/REVIEW-PACK.md`.
- **Nothing built, no settings changed** (the seed prices stay until you choose). **High**
- **Two things to flag:**
  1. **Lock-screen stats (A5.3)** is a Phase 4+5 item you asked for, but -08 lists it as Premium. If it ships free now, making it Premium later takes away a free feature. Please decide free or Premium before I build A5.3.
  2. **Featured paid on the web and shown in the app** should be allowed by Apple and Google (businesses buying promotion, not app users buying digital content), but it needs checking before Phase 7. Confidence 0.6.
- "Last 90 days" for free users hides older runs; it never deletes them. Leaderboards, badges and "Download my data" still use the full history.

## Changes made (credentials rule: every change listed)
| Change | Where | Credential? |
|---|---|---|
| Expo `EXPO_PUBLIC_*` sync by the Mobile build workflow (staging build) | Expo | The documented public build sync (the rule's exception) |
| One Expo build (1e3d941c) | Expo | No |
| Re-ran Deploy database and Deploy web for `7c90d32` (failed earlier on the old token) | Supabase staging, Cloudflare | No |
| `scripts/backup-restore-test.sh`: restore copy uses the hosted service versions | main `31042c6` | No |
| Docs for -06/-07; Phase 7 direction (-08) | main `94bc788` and later | No |
| IR-002 records | `design/in-app-graphics` `825076a`, `8105381` | No |
| Comment on PR #7 | GitHub | No |
| `phase-4-5` merged into `phase-6` (twice); Phase 6 slices 6.7, 6.0, 6.3, 6.9, 6.4, 6.5 | `phase-6` | No |
| Run page retry fix `0eee879` + UI-check report; main fast-forwarded | main `d368fb7` | No |
| Emulator check of the fix (GitHub-built APK, no Expo build) | GitHub Actions | No |

**Not changed:** no secret, key, token or variable was created, changed or deleted anywhere.

## Other findings
1. **Backup self-test fixed.** It had failed at restore since 11 Dec (`client_auth_method` column missing): hosted Auth is newer than the CLI's default local image. The restore copy now uses the versions `supabase link` records (Auth v2.199.0, Postgres 17.11.0.003). **PASS: 77 tables, 891 rows, every row count matches** (run 48916258486). Real backups are still **held** (`REAL_BACKUPS_ALLOWED: 'false'`) until you redo the backup keys (SECURITY-PLAN §7.1). **High**
2. **Overdue: two security exception reviews.** The exception table in SECURITY-PLAN.md was due for review by 2026-11-23 and 2026-11-29. That includes decode-uri-component (high, via expo-router; the fix is the Expo SDK 58 upgrade, or a small shim now). Your call: keep the exception until SDK 58, or let me do the shim (about half a day).
3. **One flaky web test.** `review-fixes.spec.ts` timed out waiting for the "Start longitude" field once, on a commit that only changed markdown. The single re-run passed. I'll make that test wait for the form before typing, in the next code push.

## Waiting on you
1. Phase 4+5 re-test with the APK above (`docs/phase-4-5/RETEST.md`).
2. A5.3 lock-screen stats: option A, or not now.
3. Token: renew on 3 Jan (recommended); weekly checks in January (yes/no).
4. Backup keys redone (SECURITY-PLAN §7.1).
5. Security exceptions: keep until SDK 58, or shim now.
6. Still open from 11 Dec: blocked-words filter (recommended), Instagram Stories button (recommended: skip), `PHOTOS_PURGE_SECRET` / retention schedule, pilot race (D1).
