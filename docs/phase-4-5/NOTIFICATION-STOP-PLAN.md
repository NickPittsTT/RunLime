# Stop from the recording notification: plan only (message 2026-12-12-03 §3.3)

**Status: planned, not built.** The owner asked for it only if it is a small change; it is not.

## Why it isn't small
- The recording notification belongs to expo-location's foreground service. In SDK 57, expo-location lets the app
  set the notification's title, text and colour (`foregroundService` options) and nothing else: **no action buttons**.
- To add a "Stop" button we would have to patch expo-location's Android code (add a `PendingIntent` action to the
  notification and a receiver that reaches the app). That is the same kind of native patch as the lock-screen stats,
  which failed its emulator check and is out of the 12 Dec APK.
- A Stop pressed from the notification can't show the summary (no screen is open). It would have to stop recording,
  keep the run on the phone as "unfinished", and let the app offer Save / Discard when it is opened. The unfinished-run
  prompt from the swipe-away fix (B5.6) already does that part.

## Proposed approach (when the owner approves)
1. One small expo-location patch: a "Stop" action on the recording notification. Tapping it stops location updates
   and marks the run as stopped (`stopRequestedAt`, already added for the Stop fix).
2. Opening the app shows the existing "You have an unfinished run" prompt (Save / Continue recording / Discard).
3. The same patch is the base for the lock-screen stats fix, so both get one emulator check (`lock-screen` flow + a
   new "Stop from the notification" step) on a GitHub-built APK before any Expo build.
4. If the emulator check fails, it stays out of the APK like the lock-screen stats.

**Estimate:** 1–2 days including the emulator check. Not started. It would ride on a later APK, not the Stop-fix APK.

## Already in the Stop-fix APK instead
- Stop always finishes: the summary appears at once, and stopping the location service runs in the background
  with a 5-second limit.
- The confirmation is part of the run screen ("Stop this run?" panel), not an Android dialog.
- If stopping the service fails, the next app start stops it again.
