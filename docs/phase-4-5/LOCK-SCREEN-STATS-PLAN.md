# Lock-screen stats while recording: plan (owner item A5.3, message 2026-12-11-01)

**Status (13 Dec 2026, message 2026-12-13-06 §1.5): back in the Phase 6 build, free.** The recording notification shows time · distance · average pace ("12:34 · 2.35 km · 5:22 /km", then "· Paused" or "· Auto-paused"), updated at most every 5 s while fixes arrive. The patch is back in `package.json` `pnpm.patchedDependencies` and `LOCK_SCREEN_IN_BUILD = true`. Off switch unchanged: `tracker.lockscreen_stats_enabled` (read at Start). The patch now logs which path ran (tag `RunLimeLock`, no personal data) and the app logs a warning instead of failing silently, because the 12 Dec failure left no evidence. Emulator check: Android UI check flow `phase6-run` (local Supabase with the Phase 6 database, nothing on staging): auto-pause off, 10+ minutes locked with samples every ~2 minutes, 60 s standing still locked (R3), Stop → summary (R0), the same run with the setting off for the battery comparison, and swipe-away/force-stop/reopen (RO). No `ACCESS_BACKGROUND_LOCATION` (checked in the flow). **If the flow fails, the feature is switched off again before any APK and the owner is told first.**

Earlier status (12 Dec): option A built but not in the 12 Dec retest APK. The emulator check (run 48962034199, flow `lock-screen`) failed: 80 s after the screen went off the notification still showed "Tap to see your run…". The cause was not found then (no device log was collected).

## What the owner asked
Show live time and distance in the recording notification (so they are visible on the lock screen), updated about every 5 s.

## Why it is not a small change
The recording notification belongs to expo-location's foreground service (`RunLime is recording your run`). expo-location 57.0.21 sets its text once, at start. It only re-posts the notification when the app is **in the foreground** (`LocationTaskConsumer.kt`: `if (!AppForegroundedSingleton.isForegrounded) return` before `startForeground`). With the screen locked the app is in the background, so calling `startLocationUpdatesAsync` again with new text would restart location updates and still not change the notification. Evidence: read in `node_modules/.pnpm/expo-location@57.0.21…/android/src/main/java/expo/modules/location/taskConsumers/LocationTaskConsumer.kt`, lines 181–235. Confidence: **high**.

## Options

| | How | Result for the runner | Cost and risk |
|---|---|---|---|
| **A. Patch expo-location (recommended)** | A small patch to `LocationTaskConsumer.kt` (pnpm `patchedDependencies`, no new dependency). On each batch of fixes the background task passes "12:34 · 2.35 km". The patch re-posts the **same** service notification with `NotificationManager.notify(id, …)`, at most every 5 s, silent (`setOnlyAlertOnce`). | One notification, live numbers on the lock screen. | About 1–1.5 days, plus an emulator check (read the notification text with `dumpsys notification`). The patch must be re-checked at each Expo SDK upgrade. Rides on the next APK build; no extra Expo build. |
| B. Second notification (expo-notifications, already installed) | The background task posts a separate, silent, ongoing notification with the stats every 5 s. | Two notifications while recording: "RunLime is recording" (required by Android) plus the stats one. | About 0.5–1 day. No native code, but clumsier for the runner. Some phones throttle frequent updates of a normal notification. |
| C. Leave as is | — | The runner unlocks the phone to see time and distance. | None. |

Either A or B updates only when fixes arrive. With the B5.3 change, fixes come about every 2 s even when standing still, so "about every 5 s" holds. If the phone stops delivering fixes (gap rule), the notification shows the last numbers.

**Battery:** a notification update every 5 s is a small cost next to GPS. We would measure it in the next battery test (the owner's last test: 62% before and after).

## Recommendation
**A**, built after the owner approves, in the build after this one (it needs its own emulator check). Not part of the 2026-12-11-01 APK.
