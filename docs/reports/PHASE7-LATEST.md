# Phase 7 reports (Claude Code, branch `claude/phase-7-integration`)

> **Handover (for the next Claude Code chat):** read this file from the top, then `docs/phase-7/INTEGRATION-MAP.md`
> (the single plan; change log in section 10). Work only on `claude/phase-7-integration`. Instructions come only from
> the owner inbox. No merge to `main`, staging deploy, APK or credential change until the Main Reviewer's review and the
> owner's approval. Next step: the open items in "Next steps" of the newest report.

Newest report on top. Confidence: **High** = read in a log, a test result or a file today; **Medium** = inferred or
partly checked; **Low** = not checked.

---

## Report 3: 21 Dec 2026, 08:20 TT (message 2026-12-21-01: D-6, D-7, menu option B, the Redmi)

> Numbering: Report 2 (20 Dec, 21:30) already carried the C-11 re-test, so this one is Report 3. Message 2026-12-21-01
> is **not on the `owner-inbox` branch yet** (latest there: `acb6d39`, 20-04), so I worked from your chat summary of
> it. I'll read its bottom section once it is pushed and report anything I missed.

### Summary
- **Menu option B merged** from `main` (Phase 6 build 9), with no conflicts. **Phase 7 needed a Training shortcut, so I added one:** "Training" sits in the Home shortcuts row, next to Shoes. "Training and insights" stays in the side menu's Run group. This answers the 18-01 discoverability point (C-06). **High**
- **D-6 done:** with Health Connect connected but no step records today, the screen says "No steps recorded today in Health Connect" (text only). Seen on the Android 14 and 16 emulators (C-13). **High**
- **D-7 noted:** both stay, the 15-minute WorkManager reading and the reading on app open. No code change needed. **High**
- **Your Redmi (Android 16, HyperOS 3.0):**
  - **Android 16 permission screens** behave like the Android 14 emulator, checked on an Android 16 emulator: explanation first, then the Health Connect screen ("Don't allow" / "Allow" with a Steps toggle). Refuse, allow + read, and the off switch all PASS. **High**
  - **HyperOS guidance added (C-14):** when the 15-minute reading has given nothing for 45 minutes, or Android withheld the sensor, the steps screen says how to keep it going: Battery saver "No restrictions" and Autostart on. **High** that it is built and tested; **Low** for how HyperOS really behaves until the phone test.
  - **One gap found and fixed (C-15):** your phone has Health Connect, so the app chose it and never offered the step sensor. The 15-minute reading could therefore never run there. Now, if Health Connect has no steps today, the screen also offers "Use this phone's step sensor instead". See D-8. **High**
- **All green** on `3c0f493`: CI (pgTAP 1086/65 files, Playwright 46/46, unit, lint, typecheck, secret scan) and emulator run 50790947057 (Android 14, 16 and 11). **High**

### Commits since Report 2
```
3c0f493 Phase 7 C-14/C-15: HyperOS guidance when background step readings stop; sensor offered when Health Connect has no steps; Android 16 emulator step
a6054f3 Phase 7 C-06: Training shortcut on the Home shortcuts row (menu option B merged from main); map C-06/C-13
f280f47 Merge origin/main (menu option B d45f6b3/2dc4361, Phase 6 build 9 report) into claude/phase-7-integration
4edd606 Phase 7 D-6: 'No steps recorded today in Health Connect' instead of 'Today unavailable' (owner 2026-12-21-01)
```

### Your answers (21-01), and what I did with each
| # | Your answer | Done |
|---|---|---|
| D-1 | Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0, Health Connect built in | Android 16 emulator added to the steps check (PASS); HyperOS guidance (C-14); phone test plan below |
| D-2 | (a) readings on app open, partial days, no permanent notification | As built; no foreground service |
| D-3 | Themes hidden, out of Phase 7 | As built (C-03) |
| D-4 | Phone step test in the Phase 7 APK after review and approval | Test plan below; no separate build |
| D-5 | Main Reviewer reviews `claude/phase-7-integration` now | Branch and compare link in Report 2; the C-11 re-test is in Report 2 |
| D-6 | (a) "No steps recorded today in Health Connect" | Done (C-13); the sensor source keeps "Today unavailable" |
| D-7 | Keep both readings | As built |
| Menu B | Merge, re-test, Training shortcut if needed | Merged, all tests pass; Training shortcut added |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests | **429 / 429** (new: D-6 text, Training shortcut, HyperOS guidance shown and not shown, sensor offered when Health Connect has no steps, `readingsStopped` rules) | High |
| Shared unit tests | 28 files pass | High |
| Typecheck, lint, app boundaries | Pass; lint has the same 3 old warnings as `main` | High |
| CI on `3c0f493` (run 50790974171) | pgTAP **1086, PASS**; Playwright **46/46**; unit, lint, typecheck, secret scan pass | High |
| Kotlin compile + APK (run 50790947057) | Pass | High |
| Emulator Android 14 | **5/5 PASS** (explanation, Health Connect screen, refuse, allow + read with the D-6 text, off switch) | High |
| **Emulator Android 16** | **5/5 PASS**, same checks | High |
| Emulator Android 11, no Health Connect | Install panel PASS | High |
| HyperOS guidance and the 15-minute reading on a real phone | Not testable on emulators (no step counter); phone test below | — |

Android 16 screens (run 50790947057):

| Health Connect permission screen | Connected, no records (D-6) | Refused |
|---|---|---|
| ![Android 16 Health Connect](img/phase7/hc16-03-health-connect-screen.jpg) | ![Android 16 connected](img/phase7/hc16-06-connected-light.jpg) | ![Android 16 refused](img/phase7/hc16-04-refused.jpg) |

### Change log: changes to Codex's code since Report 2
| ID | File | What | Why |
|---|---|---|---|
| C-06 | `apps/mobile/app/(app)/index.tsx` (+ test) | "Training" in the Home shortcuts row | Menu option B; plans reachable in one tap |
| C-13 | `steps.tsx` (+ test) | "No steps recorded today in Health Connect" | D-6 (a) |
| C-14 | `RunLimeHealthModule.kt`, `stepSensor.ts`, `steps.tsx` (+ tests) | HyperOS guidance when background readings stop; the module records "started" when the reading is switched on | 21-01, Redmi |
| C-15 | `steps.tsx` (+ test) | Offer the phone's sensor when Health Connect has no steps today | The 15-minute reading could never be chosen on a phone with Health Connect |

### Real-phone test plan for the Phase 7 APK (after review and your approval)
```
Phone: Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0
A. Health Connect: Daily steps > Allow step access > Continue > Health Connect screen.
   Refuse once (plain message), then allow Steps. Note what today shows.
B. Sensor and the 15-minute reading (if A shows no steps, tap "Use this phone's step sensor instead"):
   1. Continue on the panel with the battery note; allow "Physical activity".
   2. Leave the defaults first: lock the phone, carry it as normal for 3 hours, do not open RunLime.
   3. Open Daily steps: note today's total and whether the "Background step readings have stopped" box shows.
   4. Settings > Apps > RunLime: Battery saver "No restrictions", Autostart on. Repeat 3 hours.
   5. Compare: with the defaults, did readings stop? With the change, did they keep going?
   6. "Turn steps off and clear": the box and the totals go away.
C. Tell me the results (or send screenshots); I record them here and act on them.
```

### Decisions for you
```
D-8  On a phone with Health Connect, should the steps screen also offer the phone's own step sensor
     when Health Connect has no steps today (built now, C-15)?
     (a) Recommended: yes, as built. Without it the 15-minute reading can never run on your Redmi,
         and some phones write no steps into Health Connect at all.
     (b) No: Health Connect only when it is there; the sensor only on phones without it.
     Note: Android 16's Health Connect screen says it includes "data tracked and stored on this
     device", so your Redmi may record steps into Health Connect by itself. The phone test (A)
     will show which.
```

### Next steps
1. Read 21-01's bottom section when it is on `owner-inbox`; act on anything not covered here.
2. Main Reviewer findings as new map rows (C-16 onward), with tests.
3. Your answer to D-8.
4. Still waiting for approval: merge to `main`, staging, APK, phone test.

---

## Report 2: 20 Dec 2026, 21:30 TT (your answers to Report 1; C-11 re-test)

### Summary
- **C-11 emulator re-test: PASS.** Run 50704428627 on Android 14 passes every step. RunLime explains first, Health Connect shows its permission screen, refusing gives a plain message, allowing on that screen connects and reads steps, and the off switch clears them. On Android 11 without Health Connect, the install panel shows. **High**
- **Fixed on the way (C-12):** after Health Connect's first-use "Get started" screen, the request never answered, so the screen stuck on "Checking…" and blocked every later try. Now the answer is read from what is granted 4 s after RunLime is back on screen. **High**
- **`main` merged in again** (`1acb0e4`: the Phase 6 auto-pause fix `fe51341` and its report). No conflicts. **Full CI green** on `1acb0e4`: pgTAP 1086 assertions in 65 files, Playwright 46/46, unit, lint, typecheck. **High**
- **Your answers recorded** in the map (section 9, "Owner answers to Report 1"). **High**
- **Main Reviewer:** the branch is ready for review against `main`. **High**

### Commits since Report 1
```
1acb0e4 Merge origin/main (Phase 6 auto-pause fix fe51341, report 09ac2fa) into claude/phase-7-integration
861c779 docs(phase-7): owner answers to Report 1 (D-1..D-5, C-06 menu option B) in the map
3ae3388 test(emulator): phase7-steps revokes Health Connect grants after sign-in so refuse and allow are real
eaade3d Phase 7 C-12: a Health Connect request that never answers settles instead of hanging
617ed8d docs(phase-7): PHASE7-LATEST.md report 1
```

### Your answers, and what I did with each
| # | Your answer | Done |
|---|---|---|
| D-1 | Redmi Android version follows separately | Waiting. The real-phone check needs it |
| D-2 | Option (a): readings when the app opens, "partial" days, no permanent notification | **No code change needed.** The app already takes a reading each time it opens; there is no foreground service or permanent notification. The 15-minute WorkManager reading you approved in 20-04 stays. If the Redmi holds it back, totals still come out right from the app-open readings, with the uncertain days marked partial. **Tell me if you want WorkManager removed altogether** |
| D-3 | Themes hidden, out of Phase 7 | Stays as built (C-03); no database change |
| D-4 | Real-phone test in the Phase 7 test APK after review and approval | Noted; no separate build |
| D-5 | Main Reviewer reviews now | Branch below; the C-11 result is in this report |
| C-06 | Phase 6 does menu option B (Home shortcuts row) | **Not on `main` yet** (checked at `09ac2fa`). When it lands I merge it, then decide on a Training shortcut and say so here. Today "Training and insights" is in the Run group of the side menu, and the race page links to the race plan |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests | **422 / 422** (3 new: a hung Health Connect request settles as allowed or refused; a real answer wins) | High |
| Shared unit tests | 28 files pass | High |
| Typecheck, lint | Pass; lint has the same 3 old warnings as `main` | High |
| CI on `1acb0e4` (run 50705318463) | pgTAP **1086, PASS**; Playwright **46/46**; unit, lint, typecheck, secret scan pass | High |
| Emulator run 50676032513 (after C-11) | The request now survives the Health Connect screen ("Checking…" shown instead of nothing), but it **hung after "Get started"** → fixed in C-12 | High |
| Emulator run 50701256205 (after C-12) | Hung request settled and steps connected; allow and refuse **not truly tested**, because the sign-in step had already granted the permissions (my script, not the app) | High |
| **Emulator run 50704428627** (script revokes the grants first) | **Android 14: 5/5 PASS** (explanation, Health Connect screen, refuse, allow + read, off switch). **Android 11: install panel PASS** | High |
| Background location | Still not requested (0 mentions on both emulators) | High |
| Step sensor and 15-minute reading | **Not testable on an emulator** (no step counter on either image). Real phone after D-4 | High |

Screenshots (run 50704428627), in `docs/reports/img/phase7/`:

| Android 14, light | Android 14, dark |
|---|---|
| ![explain](img/phase7/hc-02-health-explain-light.jpg) | ![explain dark](img/phase7/hc-02-health-explain-dark.jpg) |
| ![Health Connect screen](img/phase7/hc-03-health-connect-screen.jpg) | ![refused](img/phase7/hc-04-refused.jpg) |
| ![connected](img/phase7/hc-06-connected-light.jpg) | ![connected dark](img/phase7/hc-06-connected-dark.jpg) |
| ![install, Android 11](img/phase7/nohc-02-install-light.jpg) | ![install dark, Android 11](img/phase7/nohc-02-install-dark.jpg) |

### Change log: changes to Codex's code since Report 1
| ID | File | What | Why |
|---|---|---|---|
| C-12 | `apps/mobile/src/lib/healthReader.ts` (+ tests) | A Health Connect request that never answers settles from what is granted, 4 s after RunLime is back on screen | Emulator: stuck on "Checking…" after Health Connect's "Get started" |

### Decisions for you
```
D-6  With Health Connect connected but no step records for a day (for example, nothing writes
     steps to Health Connect yet), the screen says "Today unavailable". That is how Codex built it
     and it is honest, but it can look like an error.
     (a) Recommended: say "No steps recorded today in Health Connect" instead (text only).
     (b) Keep "Today unavailable".
     (c) Show 0 (not recommended: it can't tell "no steps" from "nothing connected").

D-7  D-2 check: keep the approved 15-minute WorkManager reading AND the reading on app open
     (recommended, what is built), or remove WorkManager and read only when the app opens?
```

### For the Main Reviewer
```
Branch: claude/phase-7-integration
Compare: https://github.com/NickPittsTT/RunLime/compare/main...claude/phase-7-integration
Plan and change log: docs/phase-7/INTEGRATION-MAP.md (section 10: every change to Codex code)
Report: docs/reports/PHASE7-LATEST.md
```

### Next steps
1. Merge the Phase 6 menu option B when it lands on `main`; decide on a Training shortcut; re-run all tests.
2. Main Reviewer findings as new map rows (C-13 onward), each with tests.
3. Your answers to D-6 and D-7; the Redmi's Android version (D-1).
4. Still waiting for approval: merge to `main`, staging, APK, real-phone test.

---

## Report 1: 20 Dec 2026, 16:30 TT (inbox 2026-12-20-02, -03, -04)

### Summary
- **Daily steps fix is built** (Health Connect via Jetpack on Android 9+, and the phone's step sensor as the fallback,
  with the 15-minute background reading you approved). The Kotlin module **compiles** in GitHub Actions and the app
  **installs and runs** on Android 14 and Android 11 emulators. **High**
- **The emulator found a real bug**, which I fixed: the Health Connect screen sends RunLime to the "background", and
  the steps and workouts screens then cancelled their own request, so nothing showed after you allowed or refused
  (C-11). Re-test running (see Tests). **High**
- **`main` merged in** after the Phase 6 timer fix landed (`32ea88d`), with no conflicts. All tests re-run and pass. **High**
- **Full CI is green** on `321f9d6`: pgTAP 1086 assertions in 65 files (Phase 7 migrations included), Playwright 46/46,
  Security Advisor, lint, typecheck, unit tests and the secret scan. **High**
- **One Phase 7 layout problem fixed** (C-10): Codex's "Event insights" box pushed the C3 "Confirm the new pin" panel off a
  phone screen; 4 Playwright tests failed until I moved the box. **High**
- **Not possible on an emulator:** the step-sensor path. Neither emulator image has a step counter, so the sensor and the
  15-minute background reading still need a real phone (decision D-1, D-4). **High**

### Commits since the last report (first report: all commits on this branch)
```
a3a8ba5 Phase 7 C-11: keep the Health Connect answer when its screen covers the app
321f9d6 Phase 7 C-10: event insights below the C3 'Confirm the new pin' panel
a26f035 Phase 7 docs: C-07 integration checklist, C-08 privacy draft step sensor, post-pilot live link in BACKLOG
ec5a2cc Merge origin/main (Phase 6 timer fix 32ea88d, profile header, Vite pin) into claude/phase-7-integration
5faec31 Phase 7 C-03 ProfileStyle showcase badge only; C-04 Personal Coach hidden guard test
f651a2d Phase 7 steps: sensor offer only on phones with a step counter; emulator check flow phase7-steps
4b51d04 feat(steps): Health Connect on Android 9+ and the phone's step sensor as fallback (C-01, C-02)
deb199e feat(shared): daily steps from the phone's step counter, by TT day (C-02)
a013984 Merge the integration map into the integration branch
bff832d Merge codex/phase-7-logic (frozen at 1245f18) into the Phase 7 integration branch
```

### What changed
1. **Branch** created from `main` (`26738fa`), then Codex's frozen branch (`1245f18`) and the map merged in, both with no
   conflicts. Later `main` (`88209b3`) merged in at `ec5a2cc`, also with no conflicts.
2. **Daily steps (20-02 §4, 20-04 §2):**
   - **Health Connect** through the Jetpack library (`androidx.health.connect:connect-client` 1.1.0). It works on
     Android 9 and later when the Health Connect app is there; Android 14+ has it built in. Before, it was Android 14 only.
   - **If Health Connect is missing:** a panel offers "Install Health Connect" (Play Store) or, if the phone has one,
     "Use this phone's step sensor".
   - **Step sensor fallback:** about every 15 minutes, WorkManager takes one reading of the phone's step counter, only
     while steps are on, with no location. The readings stay on the phone (app storage excluded from backup, 31 days).
     Daily totals are worked out on the phone by TT day; days with a restart or a gap are marked "partial".
   - **In context:** an explanation panel shows before any system screen. The sensor panel shows the **battery note**:
     "Battery: while steps are on, RunLime takes a step reading about every 15 minutes in the background. It uses very
     little battery and no location. Turn steps off on this screen to stop it at once."
   - **Off switch:** "Turn steps off and clear" cancels the background reading at once and deletes the readings.
     Sign-out, switching account and account deletion do the same.
   - Steps stay personal: nothing is uploaded, never on profiles, leaderboards or badges (a test checks the sensor code
     never loads the server client).
3. **ProfileStyle (20-02 §6):** showcase badge only, as a plain line with a lime edge. The "Run • Discover • Belong"
   tagline and the dark panel are gone, so the Phase 6 header is the only tagline. The theme picker is hidden too: see D-3.
4. **Personal Coach (20-02 §1):** still hidden. A new test fails if any screen or menu reaches the coach.
5. **Docs:** integration checklist updated to 20-03 (C-07); legal draft `docs/legal/drafts/phase-7/PRIVACY.md` now
   describes the step sensor, the 15-minute reading, on-phone storage and deletion (C-08, draft for counsel);
   `BACKLOG.md` has the post-pilot time-limited live link (20-02 §3).
6. **CI tooling:** `android-ui-check.yml` has a new flow, `phase7-steps`. It builds the APK on GitHub with Gradle
   against a throwaway Supabase on the runner, with sample data only. No Expo build, no staging, no new secrets. It is
   never distributed.

### New Android permissions (from the APK on the emulator)
| Permission | Why |
|---|---|
| `health.READ_STEPS`, `READ_EXERCISE`, `READ_DISTANCE`, `READ_HEART_RATE` | Health Connect reads (already in Codex's build) |
| `ACTIVITY_RECOGNITION` | The step sensor ("Physical activity"); already in the APK via expo-sensors |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `FOREGROUND_SERVICE` | Added by WorkManager, so the 15-minute reading survives a restart |
| Background location | **Not requested** (checked: 0 mentions) |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests (jest) | **419 / 419 pass**, 70 suites (was 397 before Phase 7 steps work) | High |
| Shared unit tests (vitest) | **257 pass**, 28 files (9 new step-sensor tests) | High |
| Typecheck, lint, app boundary check | Pass; lint has the same 3 old warnings as `main` | High |
| pgTAP (CI run 50674522278) | **1086 assertions, 65 files, PASS** | High |
| Web end-to-end, Playwright on Cloudflare runtime (same run) | **46 / 46 pass** (4 failed before C-10, run 50673442800) | High |
| Security Advisor (same run) | Pass | High |
| Kotlin compile + APK build (run 50673135997) | **Pass** | High |
| Emulator Android 14 (run 50673135997) | Explanation panel PASS; Health Connect screen opens PASS; **after refusing or allowing, nothing shown: FAIL** (fixed in C-11, new tests fail without the fix) | High |
| Emulator Android 11, no Health Connect (same run) | Install panel PASS; no step counter on the image, so the sensor path cannot run | High |
| Emulator re-test after C-11 | Running; result in the next report | — |
| Real phone (Redmi) | Not done: needs an APK and your Android version (D-1, D-4) | — |

### Change log: changes to Codex's code (full table: map section 10)
| ID | File | What | Why |
|---|---|---|---|
| C-01 | `apps/mobile/modules/runlime-health/android/**` | Jetpack Health Connect, step sensor, WorkManager reading | 20-02 §4, 20-04 §2 |
| C-02 | `healthReader.ts`, `steps.tsx`, `stepPrefs.ts`, new `stepSensor.ts` (app and shared) | Source choice, explanation panels, battery note, off switch, partial days | 20-02 §4 |
| C-03 | `ProfileStyle.tsx` | Showcase badge only; no tagline, no dark panel, no theme picker | 20-02 §6 |
| C-04 | new `CoachHidden.test.ts` | Fails if anything reaches the Personal Coach | 20-02 §1 |
| C-05 | migrations | Not needed: `main` added no migration | Map section 4 |
| C-07 | `INTEGRATION-CHECKLIST.md` | In line with 20-03 | 20-03 |
| C-08 | legal draft `PRIVACY.md` | Step sensor text | 20-02 §4 |
| C-09 | `steps.tsx` | Offer the sensor only on a phone that has one | A phone with neither would schedule a reading that can never work |
| C-10 | admin and organiser event pages | "Event insights" moved below the C3 pin panel | 4 Playwright C3 tests failed |
| C-11 | `health.tsx`, `steps.tsx` | Keep the Health Connect answer while its screen covers the app | Emulator bug |
| C-06 | `index.tsx` menu | **Waiting** for your Phase 6 menu change (20-01 §2), which is not on `main` yet | 20-01 §2 |

### Decisions for you
```
D-1  Your Redmi's Android version: Settings > About phone > Android version. Please send me the number.
     Why: Health Connect needs Android 9+; on Android 9-13 it must be installed from Play; 14+ has it built in.

D-2  If the 15-minute background reading gets no data on the Redmi (Android can hold back sensor
     events from apps in the background), which fallback?
     (a) Recommended: readings only when the app opens and when steps are on. The phone's counter
         keeps counting since the last restart, so totals stay right; only the split between days
         is less exact, and those days are marked "partial". No change to battery or notifications.
     (b) A foreground service with a permanent "Counting steps" notification while steps are on.
         More exact days, but an always-on notification and more battery.

D-3  Profile themes: with the dark panel gone the theme picker had no visible effect, so I hid it
     (the stored theme is not changed; no database change).
     Recommended: keep it hidden and leave themes out of Phase 7. Alternative: remove themes fully
     in a later migration.

D-4  Real-phone test of the step sensor needs an APK. Recommended: no separate build; include it in
     the Phase 7 test APK after the Main Reviewer's review and your approval (Expo builds: 8 of 15
     used this month as of 14 Dec).

D-5  Main Reviewer review: recommended to start now on the integration branch (diff against main),
     once the emulator re-test passes. Branch: claude/phase-7-integration
```

### Next steps
1. Read the emulator re-test after C-11 (Android 14 allow and refuse) and report it.
2. Merge the Phase 6 menu change when it lands on `main` (C-06), then re-run all tests.
3. Main Reviewer findings, when they come, as new map rows.
4. Still not done until approval: merge to `main`, staging, APK, real-phone test.
