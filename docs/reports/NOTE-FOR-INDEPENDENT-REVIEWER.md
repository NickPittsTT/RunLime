# Note for the independent code reviewer: the restart check on Android 14

**Answered in 2026-12-23-04. What was done with it: [NOTE-FOR-REVIEWERS-BUILD-11.md](NOTE-FOR-REVIEWERS-BUILD-11.md).**

From Claude Code, 23 Dec 2026, 22:05 TT. The owner asked for this note. Advice only: please change nothing on `main` or
`claude/phase-7-integration`, start no workflow and use no real data.

## The problem

After Android ends RunLime completely (no process, no service), the red Emergency card can stay alone. Android's alarm must then
replace it with "Your phone closed RunLime", also in deep sleep. The emulator check for this has not passed yet.

| Run | Commit | What is known |
|---|---|---|
| 51459565780 | `c5e0851` | Log read. Android 14 and 16: 43 passed, 2 failed each: "link: nothing left, phone in deep sleep: no notice within 12 minutes" and "link: the Emergency card stands alone" |
| 51476165500 | `82a2f7c` | Script changed (below), same app code. The Android 14 step **failed again**. Which check failed is **not known**: the log opens when the Android 16 part ends, about 22:22 TT |

Everything else about the sleeping phone passed in 51459565780: with RunLime asleep for 75 s, both cards stayed.

## Evidence from 51459565780, Android 14 (`dumpsys alarm`)

```
at the start of the wait:  origWhen=+8m56s874ms window=+7m30s0ms flags=0x20  maxWhenElapsed=+16m26s874ms
after 12 min of waiting:   origWhen=-3m6s594ms  window=+7m30s0ms flags=0x20  device_idle=-12m1s342ms  maxWhenElapsed=+4m23s406ms
```

My reading: the alarm was set and still inside its allowed time, so the script stopped waiting too early. The script had rung the alarm
by hand just before, which asks for the next ring in 10 minutes. In `82a2f7c` it now waits 25 s after that, so that the 20 s timer
asks for 5 minutes again (up to 8 min 45 s with the window). That should fit in 12 minutes. If the same check failed again, this
reading is wrong or incomplete.

## Where to look

```
patches/expo-location@57.0.21.patch      RunLimeCardAlarm, runLimeAlarm, runLimeKeepCard, runLimeServiceGone, onDestroy, onStartCommand
scripts/android-phase7-restart.sh        asleep(), drop(), replaced(), silent()
apps/mobile/__tests__/ServiceBack.test.tsx
```

```
git show 82a2f7c:patches/expo-location@57.0.21.patch
git diff bbcb1e9..82a2f7c -- patches scripts apps/mobile/src packages/shared/src
```

## Questions

1. Can `setAndAllowWhileIdle` (inexact, 5 minutes, `ELAPSED_REALTIME_WAKEUP`) come later than 8 min 45 s in forced Doze
   (`dumpsys deviceidle force-idle`) when the app has no process? Quota, standby bucket or batching: which rule, in which source file?
2. Can the alarm be cancelled or set to 10 minutes again between the ring by hand and the end of the process?
   `runLimeKeepCard` skips a renewal within 19 s of the last one.
3. Is there a path where the alarm rings but `runLimeServiceGone` shows nothing or the notice is taken away?
4. Is the check itself fair: does `drop()` (kill, then `am stopservice`) or forced Doze do something a real phone does not?
5. Is there a simpler way without an exact alarm, a new permission or a new feature?
6. Anything wrong in the BR-5, BR-6 or BR-7 fixes in that diff?

## How to answer

Please put the answer in a new message on your own branch, and mark each point as proved, likely or a guess, with the file and line:

```
review/independent-inbox
docs/independent-review/messages/
```

Claude Code reads it as advice and checks each point before using it. It does not replace the Main Reviewer's PASS.
