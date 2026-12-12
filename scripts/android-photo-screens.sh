#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: photo-screens). Signs in as the synthetic sample runner on
# the runner-local Supabase and screenshots each photo screen (owner message 2026-12-12-01 §2). Artifact downloads are
# blocked in the build environment, so each screenshot is also printed to the log as a small base64 JPEG between
# markers. Synthetic data only; nothing secret is on screen.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e PHOTO_ID="$PHOTO_ID" -e ANA_PHOTO_ID="$ANA_PHOTO_ID" -e RACE_ID="$RACE_ID" -e BEN_ID="$BEN_ID")
if ! maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" "${env_args[@]}"; then
  say "FAIL  sign-in stopped"; adb exec-out screencap -p > /tmp/ui/00-signin-stopped.png || true; status=1
elif maestro test "$GITHUB_WORKSPACE/.maestro/photo-screens.yaml" "${env_args[@]}"; then
  say "PASS  all photo screens captured"
else
  say "FAIL  photo-screens flow stopped (screens captured so far are below)"; adb exec-out screencap -p > /tmp/ui/99-stopped.png || true; status=1
fi
for f in /tmp/ui/*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "/tmp/ui/$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "/tmp/ui/$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
