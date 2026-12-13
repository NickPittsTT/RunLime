#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: extras). Message 2026-12-12-03 §5 emulator checks not
# covered by the other flows, on one emulator, one throwaway staging account:
#   (i) side menu shows real totals (after the GPS check-in from checkin-run-1)
#   (f) auto-pause ON: standing still stops the time and shows "Auto-paused"; moving again restarts it;
#       auto-pause OFF: standing still keeps the time counting
#   (e) "Continue recording" after GPS is lost for over a minute: the prompt goes and does not come straight back
#   (b) Stop with no GPS at all (location off): the summary appears within 2 s
#   (d) swiped away after Stop (summary not saved yet), reopened: the run is offered within 5 s and saves ("Saved.");
#       swiped away again after saving, reopened: the normal home screen within 5 s, no unfinished-run prompt
#   (h) dark mode: the run screen's header title is readable (contrast at least 4.5:1)
# Results in /tmp/ui/result.txt. Staging only.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
APP=tt.runlime.app.dev
W="$GITHUB_WORKSPACE"
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
fail() { say "FAIL  $1"; status=1; }
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$W/scripts/android-screen-text.mjs" | tee "/tmp/ui/$1.txt" >/dev/null || true; }
fix() { for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$1,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done; }
lat_at() { awk -v m="$1" 'BEGIN { printf "%.6f", 10.6505 + m / 111195 }'; }
replay() { local i; for i in $(seq $(( $1 / 4 + 1 )) $(( $2 / 4 ))); do fix "$(lat_at $(( i * 4 )))"; sleep 0.8; done; }
stand() { local i; for i in $(seq 1 "$2"); do fix "$(lat_at "$1")"; sleep 0.8; done; } # $1 metres, $2 fixes
livetime() { node "$W/scripts/android-live-time.mjs" read | cut -d' ' -f1; }
flow() { maestro test "$W/.maestro/$1" "${@:2}"; }

env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e CHECKIN_EVENT_ID="$CHECKIN_EVENT_ID")
if ! flow checkin-run-1.yaml "${env_args[@]}"; then fail "sign-in / check-in stopped (see 00-signin-stopped)"; shot 00-signin-stopped; exit 1; fi

# (i) Side menu totals.
if flow side-menu-totals.yaml; then say "PASS  (i) side menu shows real totals after a GPS check-in (\"1 race\")"; shot 40-menu
else fail "(i) side menu totals not shown (see 40-menu-stopped)"; shot 40-menu-stopped; fi
adb shell input keyevent KEYCODE_BACK; sleep 2

# Start a run (auto-pause is on by default).
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do
  adb shell cmd location providers add-test-provider "$p" >/dev/null 2>&1 || true
  adb shell cmd location providers set-test-provider-enabled "$p" true >/dev/null 2>&1 || true
done
if ! flow checkin-run-2.yaml; then fail "run did not start (see 00-run-stopped)"; shot 00-run-stopped; exit 1; fi
replay 0 200

# (f) Auto-pause ON: standing still 40 s → time stops, "Auto-paused" shows; moving again → time counts again.
stand 200 15
t0=$(livetime); stand 200 35; t1=$(livetime); shot 41-autopaused
replay 200 400; t2=$(livetime)
if grep -q 'Auto-paused' 41-autopaused.txt && [ "$t0" != none ] && [ "$t1" != none ] && [ $(( t1 - t0 )) -le 6 ] && [ $(( t2 - t1 )) -ge 15 ]; then
  say "PASS  (f) auto-pause on: standing still ${t0}→${t1} s with \"Auto-paused\"; moving again ${t1}→${t2} s"
else fail "(f) auto-pause on: standing still ${t0:-?}→${t1:-?} s, moving ${t1:-?}→${t2:-?} s, Auto-paused shown: $(grep -c 'Auto-paused' 41-autopaused.txt)"; fi
# Auto-pause OFF: standing still → time keeps counting.
say "INFO  auto-pause switch: $(node "$W/scripts/android-live-time.mjs" tap-switch) before the tap"; sleep 2
t0=$(livetime); stand 400 40; t1=$(livetime); shot 42-autopause-off
if [ "$t0" != none ] && [ "$t1" != none ] && [ $(( t1 - t0 )) -ge 28 ] && ! grep -q 'Auto-paused' 42-autopause-off.txt; then
  say "PASS  (f) auto-pause off: standing still, time ${t0}→${t1} s"
else fail "(f) auto-pause off: standing still, time ${t0:-?}→${t1:-?} s"; fi

# (e) Continue recording: no fix for 75 s → the prompt; tap Continue recording → it goes and doesn't come straight back.
sleep 75; shot 43-stalled
if grep -q 'Continue recording' 43-stalled.txt; then
  if flow continue-recording.yaml; then
    sleep 20; shot 44-after-continue
    if grep -q 'Continue recording' 44-after-continue.txt; then fail "(e) the prompt came back within 20 s of Continue recording"
    else
      replay 400 500; shot 45-continued
      if grep -q 'Distance' 45-continued.txt; then say "PASS  (e) Continue recording: the prompt went, stayed away for 20 s without GPS, and the run carried on"
      else fail "(e) the run screen did not come back after Continue recording (45-continued)"; fi
    fi
  else fail "(e) Continue recording could not be tapped (see 00-continue-stopped)"; shot 00-continue-stopped; fi
else fail "(e) no prompt after 75 s without GPS (43-stalled)"; fi

# (b) Stop with location off (no GPS at all): summary within 2 s.
adb shell cmd location set-location-enabled false >/dev/null 2>&1 || adb shell settings put secure location_mode 0
sleep 15
if flow stop-summary-2s.yaml; then say "PASS  (b) Stop with location off: summary within 2 s"; shot 46-summary-no-gps
else fail "(b) Stop with location off: no summary within 2 s (see 00-stop-no-gps)"; shot 00-stop-no-gps; fi
adb shell cmd location set-location-enabled true >/dev/null 2>&1 || adb shell settings put secure location_mode 3

# (d) Swiped away after Stop, before Save: reopening offers the run within 5 s; Save → "Saved.".
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3
adb shell input swipe 540 1300 540 150 200; sleep 3
adb shell input keyevent KEYCODE_HOME; sleep 3
if flow reopen-5s.yaml; then
  shot 47-reopened
  if grep -q 'unfinished run' 47-reopened.txt && flow swipe-away-save.yaml; then say "PASS  (d) swiped away after Stop: reopened within 5 s, run offered and saved (\"Saved.\")"; shot 48-saved
  else fail "(d) after reopening, the stopped run was not offered or not saved (47-reopened)"; fi
else fail "(d) reopening after Stop did not show the run within 5 s"; shot 00-reopen-after-stop; fi
# ... and swiped away after saving: the normal home screen within 5 s.
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3
adb shell input swipe 540 1300 540 150 200; sleep 3
adb shell input keyevent KEYCODE_HOME; sleep 3
if flow reopen-home-5s.yaml; then say "PASS  (d) swiped away after saving: reopened to the home screen within 5 s, no unfinished-run prompt"
else fail "(d) reopening after saving: no home screen within 5 s, or an unfinished-run prompt"; shot 00-reopen-home; fi

# (h) Dark mode: the run screen's header title.
adb shell cmd uimode night yes; sleep 2
adb shell am force-stop "$APP"; sleep 2
adb shell am start -a android.intent.action.VIEW -d runlime://run "$APP" >/dev/null 2>&1; sleep 10
shot 49-dark-run
r=$(node "$W/scripts/android-header-contrast.mjs" /tmp/ui/49-dark-run.png "Start run" 2>&1 | tail -1)
ratio=${r%% *}
if [ "$ratio" != none ] && awk -v r="$ratio" 'BEGIN { exit !(r >= 4.5) }'; then say "PASS  (h) dark mode: header title \"Start run\" contrast ${ratio}:1 (background luminance, bounds: ${r#* })"
else fail "(h) dark mode: header title contrast ${r} (need 4.5:1)"; fi
adb shell cmd uimode night no

echo "--- app warnings/errors"; adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|FATAL|NativeResponse" | tail -40 || true
exit $status
