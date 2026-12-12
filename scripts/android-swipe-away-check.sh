#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: swipe-away). Owner test B5.6 (11 Dec 2026, Redmi): swiping
# RunLime away lost the whole run. This reproduces it on the emulator and proves the fix:
#   1. sign in, start a run, replay 300 m;
#   2. swipe RunLime away from recent apps (real gesture) → is the process / service / notification still there?
#      replay 300 m more;
#   3. force-stop the app (what Xiaomi/Redmi battery savers effectively do) → replay 200 m that cannot be recorded;
#   (owner test B5.3 first: with auto-pause off, standing still for 40 s keeps the timer counting;)
#   4. reopen RunLime from the launcher: expected "You have an unfinished run" with Save / Discard and the distance up to
#      the last recorded point; Save → the run (about 600 m) reaches staging.
# Results in /tmp/ui/result.txt. Staging only; throwaway account from scripts/ui-check-account.mjs.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
APP=tt.runlime.app.dev
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" | tee "/tmp/ui/$1.txt" || true; }
state() {
  local pid svc notif
  pid=$(adb shell pidof -s "$APP" 2>/dev/null | tr -d '\r')
  svc=$(adb shell dumpsys activity services "$APP" 2>/dev/null | grep -c 'LocationTaskService' || true)
  notif=$(adb shell dumpsys notification --noredact 2>/dev/null | grep -c 'RunLime is recording' || true)
  say "INFO  $1: process ${pid:-not running}; location service records ${svc}; recording notification ${notif}"
}
replay() { # $1 = from metres, $2 = to metres (4 m steps north of the start, about one fix per second)
  local i lat
  for i in $(seq $(( $1 / 4 + 1 )) $(( $2 / 4 ))); do
    lat=$(awk -v i="$i" 'BEGIN { printf "%.6f", 10.6505 + i * 4 / 111195 }')
    for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$lat,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done
    sleep 0.8
  done
}
env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e CHECKIN_EVENT_ID="$CHECKIN_EVENT_ID")
if ! maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-1.yaml" "${env_args[@]}"; then
  say "FAIL  sign-in / check-in stopped before the run (see 00-signin-stopped)"; shot 00-signin-stopped; exit 1
fi
if ! maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-2.yaml"; then
  say "FAIL  run did not start (see 00-run-stopped)"; shot 00-run-stopped; exit 1
fi
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do
  adb shell cmd location providers add-test-provider "$p" >/dev/null 2>&1 || true
  adb shell cmd location providers set-test-provider-enabled "$p" true >/dev/null 2>&1 || true
done
replay 0 300
node "$GITHUB_WORKSPACE/scripts/android-run-distance.mjs" 0.3 0.15 30 | sed 's/^/INFO  before swipe: /' | tee -a result.txt || true

# Owner test B5.3: auto-pause off, standing still (same position, one fix about every second) → time keeps counting.
say "INFO  auto-pause switch: $(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" tap-switch) before the tap"
sleep 2
t0=$(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" read | cut -d' ' -f1)
for i in $(seq 1 45); do
  for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "10.653198,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done
  sleep 0.8
done
t1=$(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" read | cut -d' ' -f1)
shot 29-standing-still
if [ -n "$t0" ] && [ -n "$t1" ] && [ "$t0" != "none" ] && [ "$t1" != "none" ] && [ $(( t1 - t0 )) -ge 30 ]; then
  say "PASS  auto-pause off, standing still: time went from ${t0} s to ${t1} s (B5.3)"
else
  say "FAIL  auto-pause off, standing still: time went from ${t0:-?} s to ${t1:-?} s; expected at least 30 s more (B5.3)"; status=1
fi
shot 30-before-swipe
state "before swipe"

# 2. Real recents swipe (Pixel launcher: overview, then fling the card up).
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3
shot 31-recents
adb shell input swipe 540 1300 540 150 200; sleep 3
adb shell input keyevent KEYCODE_HOME; sleep 2
state "after swipe-away"
replay 300 600
state "after 300 m more"

# 3. Force-stop (battery saver kill).
adb shell am force-stop "$APP"; sleep 3
state "after force-stop"
replay 600 800

# 4. Reopen from the launcher.
adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
# Either the launch check answers at once (no fix for 60 s) or the run screen's watchdog does within about a
# minute of the last fix (Android can restart the app with the task registered but the service refused).
waited=0
while :; do
  sleep 10; waited=$((waited + 10))
  shot 32-reopened
  if grep -q 'unfinished run' /tmp/ui/32-reopened.txt || [ "$waited" -ge 120 ]; then break; fi
done
say "INFO  waited ${waited} s after reopening"
state "after reopening"
if grep -q 'unfinished run' /tmp/ui/32-reopened.txt; then
  say "PASS  reopening shows the unfinished-run prompt"
  grep -E 'km|Moving|time' /tmp/ui/32-reopened.txt | head -4 | sed 's/^ */INFO  prompt: /' | tee -a result.txt
  if maestro test "$GITHUB_WORKSPACE/.maestro/swipe-away-save.yaml"; then
    say "PASS  unfinished run saved and uploaded (\"Saved.\")"; shot 34-recovered-saved
  else
    say "FAIL  saving the unfinished run stopped (see 00-recover-stopped)"; shot 00-recover-stopped; status=1
  fi
else
  say "FAIL  no unfinished-run prompt after reopening (screen text: 32-reopened)"
  # What the run screen shows now (evidence for the cause).
  adb shell am start -a android.intent.action.VIEW -d runlime://run "$APP" >/dev/null 2>&1; sleep 8
  shot 33-run-screen
  if grep -q 'Distance' /tmp/ui/33-run-screen.txt; then say "INFO  the run screen still shows the live run (state survived)"; \
  elif grep -q 'Start' /tmp/ui/33-run-screen.txt; then say "INFO  the run screen shows Start: the run in progress is gone"; fi
  status=1
fi
echo "--- app log after reopening"; adb logcat -d | grep -E "ReactNativeJS|TaskService|LocationTask|AndroidRuntime|FATAL" | tail -60 || true
exit $status
