# Phase 7 reports (Claude Code, branch `claude/phase-7-integration`)

> **Handover (for the next Claude Code chat):** read this file from the top, then `docs/phase-7/INTEGRATION-MAP.md`
> (the single plan; change log in section 10). Work only on `claude/phase-7-integration`. Instructions come only from
> the owner inbox. No merge to `main`, staging deploy, APK or credential change until the Main Reviewer's review and the
> owner's approval. Next step: the open items in "Next steps" of the newest report.

Newest report on top. Confidence: **High** = read in a log, a test result or a file today; **Medium** = inferred or
partly checked; **Low** = not checked.

---

## Report 1: 20 Dec 2026, 16:40 TT (inbox 2026-12-20-02, -03, -04)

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
