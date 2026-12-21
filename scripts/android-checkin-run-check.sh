#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: checkin-run). Phase 4+5 with emulator mock locations:
# check in 2 km from a test race pin (expect "too far"), then next to it (expect "Checked in"); replay a 1 km route
# and check the live distance is within 10%; stop, save, and see it uploaded. Results in /tmp/ui/result.txt.
# UI_LOCK_SCREEN=1 (flow lock-screen, owner A5.3): turns the screen off during the replay and reads the recording
# notification twice: it must show the run's time and distance, and the distance must grow.
# UI_LONG_RUN=1 (flow long-run, owner 2026-12-12-03): a 15-minute replay (1000 fixes, 4 km) to load the JS thread the way
# a real run does, with frame statistics, then Stop → confirm → the summary must appear within 2 seconds (§5 a).
set -euo pipefail
fixes=250
[ "${UI_LONG_RUN:-0}" = "1" ] && fixes=1000
km=$(awk -v n="$fixes" 'BEGIN { printf "%.2f", n * 4 / 1000 }')
mkdir -p /tmp/ui && cd /tmp/ui
adb install -r /tmp/app.apk
# A freshly booted CI emulator sometimes shows "Pixel Launcher isn't responding" over the app (run 6). Let it settle
# and close system dialogs before the flow; the flow also taps "Wait" if one appears.
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" || true; }
logs() {
  echo "--- crash log"; adb logcat -d -b crash | tail -40 || true
  echo "--- app log"; adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|FATAL" | tail -60 || true
}
env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e CHECKIN_EVENT_ID="$CHECKIN_EVENT_ID")
if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-1.yaml" "${env_args[@]}"; then
  echo "PASS  check-in 2 km from the pin: \"too far\" (within 500 m needed)" | tee -a result.txt
  echo "PASS  check-in next to the pin: \"You're checked in\" (server record below)" | tee -a result.txt
else
  echo "FAIL  check-in flow stopped (see screenshot 00-checkin-stopped and the log)" | tee -a result.txt
  shot 00-checkin-stopped; logs; status=1
fi
run_ok=0
if [ $status -eq 0 ]; then
  # Evidence: the emulator's own GPS fix once a second during the replay (time, lat, lng), to tell a replay
  # problem from an app problem.
  ( while true; do echo "$(date +%s) $(adb shell dumpsys location 2>/dev/null | grep -m1 -oE 'Location\[gps [-0-9.]+,[-0-9.]+' | sed 's/Location\[gps //')"; sleep 1; done ) > /tmp/ui/fixes.txt &
  sampler=$!
  if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-2.yaml"; then
    run_ok=1
    # 1 km due north from the start: 250 fixes, 4 m apart, one per second (4 m/s, a 4:10 /km runner), through
    # Android's own test location provider. Earlier attempts: Maestro "travel" (22 m jumps, runs 4-5), adb emu geo fix
    # (did not move the CI emulator, runs 7-8), Maestro setLocation steps (0.18 s apart = 22 m/s, run 9).
    adb shell appops set com.android.shell android:mock_location allow
    for p in gps fused; do
      adb shell cmd location providers add-test-provider "$p" >/dev/null 2>&1 || true
      adb shell cmd location providers set-test-provider-enabled "$p" true >/dev/null 2>&1 || true
    done
    echo "INFO  test provider reply to the first fix: $(adb shell cmd location providers set-test-provider-location gps --location 10.650500,-61.500000 --accuracy 5 2>&1 | tr '\n' ' ')" | tee -a result.txt
    adb shell dumpsys gfxinfo tt.runlime.app.dev reset >/dev/null 2>&1 || true
    t0=$(date +%s)
    for i in $(seq 1 "$fixes"); do
      lat=$(awk -v i="$i" 'BEGIN { printf "%.6f", 10.6505 + i * 4 / 111195 }')
      for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$lat,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done
      if [ "${UI_LOCK_SCREEN:-0}" = "1" ]; then
        [ "$i" -eq 60 ] && adb shell input keyevent 26
        if [ "$i" -eq 140 ] || [ "$i" -eq 235 ]; then
          # One line per sample, even when nothing is found (empty line), so line 1 and line 2 are the two samples.
          sample=$(adb shell dumpsys notification --noredact 2>/dev/null | grep -a -A40 "pkg=tt.runlime.app" | grep -a -m1 -oE "android.text=String \([^)]*\)" | sed 's/android.text=String (//; s/)$//' || true)
          echo "$sample" >> /tmp/ui/lock-text.txt
        fi
      fi
      sleep 0.8
    done
    if [ "${UI_LOCK_SCREEN:-0}" = "1" ]; then
      adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard >/dev/null 2>&1 || true; sleep 3
      first=$(sed -n 1p /tmp/ui/lock-text.txt); second=$(sed -n 2p /tmp/ui/lock-text.txt)
      echo "INFO  recording notification with the screen off: \"$first\", then \"$second\"" | tee -a result.txt
      # "|| true": no match must not stop the script (set -e); the run still has to be stopped and saved below.
      km1=$(echo "$first" | grep -oE '[0-9]+\.[0-9]{2} km' | cut -d' ' -f1 || true); km2=$(echo "$second" | grep -oE '[0-9]+\.[0-9]{2} km' | cut -d' ' -f1 || true)
      if [ -n "$km1" ] && [ -n "$km2" ] && awk -v a="$km1" -v b="$km2" 'BEGIN { exit !(b > a) }'; then
        echo "PASS  lock screen: the recording notification shows time and distance, and the distance grows ($km1 → $km2 km)" | tee -a result.txt
      else
        echo "FAIL  lock screen: the notification did not show growing time and distance" | tee -a result.txt; status=1
      fi
    fi
    echo "INFO  route replay took $(( $(date +%s) - t0 )) s ($fixes fixes, 4 m apart, about one per second)" | tee -a result.txt
    # Frame statistics for the app during the replay (janky frames = the screen was slow to respond).
    adb shell dumpsys gfxinfo tt.runlime.app.dev 2>/dev/null | grep -E "Total frames rendered|Janky frames|50th percentile|90th percentile|99th percentile" | sed 's/^/INFO  frames: /' | tee -a result.txt || true
    shot 21-after-replay
    # A phone at the finish keeps sending fixes. Without them the app rightly shows "Recording stopped" after 30 s
    # (C2), which hid Stop on Expo build 9's first check (21 Dec). Keep fixes coming at the finish (0.3 m wobble)
    # until the run is saved, as the phase6-run check does.
    finish=$(awk -v i="$fixes" 'BEGIN { printf "%.6f", 10.6505 + i * 4 / 111195 }')
    touch /tmp/finish-feed
    ( k=0; while [ -f /tmp/finish-feed ]; do lat=$(awk -v a="$finish" -v k=$k 'BEGIN { printf "%.6f", a + (k % 2) * 0.3 / 111195 }'); for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$lat,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done; k=$((k + 1)); sleep 1; done ) &
    finish_feed=$!
    node "$GITHUB_WORKSPACE/scripts/android-run-distance.mjs" "$km" 0.1 40 | tee -a result.txt || status=1
    shot 24-live-distance
  else
    echo "FAIL  run start or route replay stopped (see screenshot 00-run-stopped and the log)" | tee -a result.txt
    shot 00-run-stopped; logs; status=1
    # Evidence for a failed Start: the app's own warnings and errors (Expo APK run 48990270252).
    app_pid=$(adb shell pidof -s tt.runlime.app.dev 2>/dev/null | tr -d '\r')
    echo "--- app warnings/errors (pid ${app_pid:-none})"
    [ -n "$app_pid" ] && adb logcat -d --pid="$app_pid" '*:W' | grep -vE 'MapLibre|Mbgl|chatty' | tail -80 || true
    echo "--- location permission state"; adb shell dumpsys package tt.runlime.app.dev | grep -E 'LOCATION|ACTIVITY_RECOGNITION|POST_NOTIFICATIONS' | head -10 || true
  fi
  kill $sampler 2>/dev/null || true
  node "$GITHUB_WORKSPACE/scripts/android-fix-summary.mjs" /tmp/ui/fixes.txt | tee -a result.txt || true
fi
# Save the run even when the distance check failed, so the saved run can be inspected on staging.
if [ $run_ok -eq 1 ]; then
  t_save=$(date +%s)
  if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-3.yaml"; then
    echo "PASS  Stop → \"Stop run\" → summary within 2 s (§5 a; R0 allows 3 s); run saved and uploaded (\"Saved.\" within $(( $(date +%s) - t_save )) s of stopping)" | tee -a result.txt
  else
    # Evidence for a slow or failed upload: the app's own warnings and errors (Expo APK runs 17 and 20).
    app_pid=$(adb shell pidof -s tt.runlime.app.dev 2>/dev/null | tr -d '\r')
    echo "--- app warnings/errors (pid ${app_pid:-none})"
    [ -n "$app_pid" ] && adb logcat -d --pid="$app_pid" '*:W' | grep -vE 'MapLibre|Mbgl|chatty' | tail -80 || true
    echo "FAIL  stop/save flow stopped (see screenshot 00-save-stopped and the log)" | tee -a result.txt
    shot 00-save-stopped; logs; status=1
  fi
fi
rm -f /tmp/finish-feed; [ -n "${finish_feed:-}" ] && wait "$finish_feed" 2>/dev/null || true
# Screenshots are in the run's artifact; base64 copies in the log only on request (they are large).
if [ "${UI_PRINT_SCREENSHOTS:-0}" = "1" ]; then
  for f in /tmp/ui/*.png; do
    [ -f "$f" ] || continue
    echo "SCREENSHOT $(basename "$f") BEGIN"; base64 -w 120 "$f"; echo "SCREENSHOT $(basename "$f") END"
  done
fi
exit $status
