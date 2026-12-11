#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: postpone-menu). Owner tests B4.4 (postponed race voids the
# check-in, runner told, check-in reopens for the new date) and OBS-01 (side menu). Results in /tmp/ui/result.txt.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" | tee "/tmp/ui/$1.txt" || true; }
env_args=(-e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" -e CHECKIN_EVENT_ID="$CHECKIN_EVENT_ID")
# The account was checked in to the test race and the race was then postponed in the account step (the service key
# never reaches this step); its result line is in the job summary.
if ! maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" "${env_args[@]}"; then
  say "FAIL  sign-in stopped (see 00-signin-stopped)"; shot 00-signin-stopped; exit 1
fi
if maestro test "$GITHUB_WORKSPACE/.maestro/postpone-menu.yaml" "${env_args[@]}"; then
  say "PASS  app: the race page shows \"Check-in opens at …\" for the new date (no check-in); the inbox has \"Check in again\""
  say "PASS  side menu: tapping the name does nothing; \"View profile\" opens the profile (screenshots 42, 43)"
else
  say "FAIL  postponed race / side menu flow stopped (see 00-postpone-menu-stopped)"; shot 00-postpone-menu-stopped; status=1
fi
exit $status
