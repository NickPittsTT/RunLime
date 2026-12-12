#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: long-swipe). Owner's walk on d0b6bcf8 (message
# 2026-12-12-03 §2b/§2c, Redmi, auto-pause off): the live timer froze, Stop took very long, and after swiping RunLime
# away it would not reopen. This reproduces the walk on the emulator:
#   1. sign in, start a run, turn auto-pause off, replay about 10 minutes (600 fixes, 2.4 km);
#   2. on the way, turn the screen off for about a minute and back on: the live timer must have kept up with the clock;
#   3. swipe RunLime away from recent apps (no force-stop: the recording service stays alive), replay 1 more minute;
#   4. reopen from the launcher: the app must show the run screen or the unfinished-run prompt within 5 s.
# Results in /tmp/ui/result.txt. Staging only; throwaway account from scripts/ui-check-account.mjs.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
APP=tt.runlime.app.dev
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" > "/tmp/ui/$1.txt" 2>/dev/null || true; }
live_s() { node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" read 2>/dev/null | cut -d' ' -f1; }
fix() { for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$1,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done; }
replay() { # $1 = from fix, $2 = to fix (4 m steps north of the start, about one fix per second)
  local i
  for i in $(seq "$1" "$2"); do fix "$(awk -v i="$i" 'BEGIN { printf "%.6f", 10.6505 + i * 4 / 111195 }')"; sleep 0.8; done
}
env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e CHECKIN_EVENT_ID="$CHECKIN_EVENT_ID")
if ! maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-1.yaml" "${env_args[@]}"; then
  say "FAIL  sign-in / check-in stopped before the run"; exit 1
fi
if ! maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-2.yaml"; then
  say "FAIL  run did not start"; shot 00-run-stopped; exit 1
fi
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do
  adb shell cmd location providers add-test-provider "$p" >/dev/null 2>&1 || true
  adb shell cmd location providers set-test-provider-enabled "$p" true >/dev/null 2>&1 || true
done
say "INFO  auto-pause switch: $(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" tap-switch) before the tap (now off)"

# 1. About 5 minutes of walking, then the screen off for about 60 s while walking, then on again.
replay 1 300
t_before=$(live_s); w_before=$(date +%s)
adb shell input keyevent 26
replay 301 375
adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard >/dev/null 2>&1 || true; sleep 2
t_after=$(live_s); w_after=$(date +%s)
sleep 3; t_after3=$(live_s)
shot 40-after-screen-on
if [ -n "$t_before" ] && [ -n "$t_after" ] && [ "$t_before" != "none" ] && [ "$t_after" != "none" ]; then
  wall=$(( w_after - w_before )); ran=$(( t_after - t_before ))
  if [ $(( wall - ran )) -le 5 ] && [ "${t_after3:-0}" -gt "$t_after" ]; then
    say "PASS  live timer with auto-pause off kept up with the clock across screen off/on: +${ran} s on the screen for ${wall} s of clock time, and still counting (${t_after} → ${t_after3} s)"
  else
    say "FAIL  live timer fell behind or stopped: +${ran} s on the screen for ${wall} s of clock time; 3 s later ${t_after3:-?} s (was ${t_after} s)"; status=1
  fi
else
  say "FAIL  live timer not readable (before ${t_before:-?}, after ${t_after:-?}; see 40-after-screen-on)"; status=1
fi

# Another 5 minutes, so the run is about 10 minutes long before the swipe.
replay 376 600
t_end=$(live_s); say "INFO  live timer before the swipe: ${t_end:-?} s"
adb shell dumpsys gfxinfo "$APP" 2>/dev/null | grep -E "Total frames rendered|Janky frames|90th percentile" | sed 's/^/INFO  frames: /' | tee -a result.txt || true

# 2. Real recents swipe; recording service stays alive (no force-stop).
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3
adb shell input swipe 540 1300 540 150 200; sleep 3
adb shell input keyevent KEYCODE_HOME; sleep 2
pid=$(adb shell pidof -s "$APP" 2>/dev/null | tr -d '\r')
say "INFO  after swipe-away: process ${pid:-not running}"
replay 601 660

# 3. Reopen and time it: the run screen ("Distance") or the prompt ("unfinished run") must show within 5 s.
adb logcat -c || true
t0=$(date +%s%N)
comp=$(adb shell cmd package resolve-activity --brief -c android.intent.category.LAUNCHER "$APP" 2>/dev/null | tail -1 | tr -d '\r')
adb shell am start -W -n "$comp" 2>&1 | grep -E "Status|TotalTime|WaitTime" | sed 's/^/INFO  launch: /' | tee -a result.txt
shown=""
for i in $(seq 1 30); do
  shot 41-reopened
  if grep -qE 'Distance|unfinished run' /tmp/ui/41-reopened.txt; then shown=$(( ($(date +%s%N) - t0) / 1000000 )); break; fi
  sleep 0.5
done
if [ -n "$shown" ] && [ "$shown" -le 5000 ]; then
  say "PASS  reopened after the swipe: the run screen or prompt showed in ${shown} ms (limit 5000 ms)"
elif [ -n "$shown" ]; then
  say "FAIL  reopened after the swipe, but it took ${shown} ms (limit 5000 ms)"; status=1
else
  say "FAIL  the app did not show the run screen or prompt within about 30 s of reopening (see 41-reopened)"; status=1
  head -20 /tmp/ui/41-reopened.txt | sed 's/^/  screen: /'
fi
grep -E 'unfinished run|Distance' /tmp/ui/41-reopened.txt | head -2 | sed 's/^ */INFO  shown: /' | tee -a result.txt
echo "--- ANR / crash / slow-start evidence"
adb logcat -d | grep -E "ANR in|Application Not Responding|FATAL|AndroidRuntime: |Displayed $APP|HeadlessJsTaskSupportModule|ReactNativeJS" | tail -40 || true
adb logcat -d -b crash | tail -20 || true
exit $status
