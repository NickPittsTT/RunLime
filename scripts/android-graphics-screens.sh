#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: graphics-screens). Signs in as the sample runner on the
# runner-local Supabase and screenshots the slice 6.26 screens in light mode, then dark mode (system night mode).
# Each screenshot is also printed to the log as a small base64 JPEG between markers (artifact downloads are blocked in
# the build environment). Sample data only; nothing secret is on screen. Low-memory emulator: see the workflow.
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
say "emulator memory: $(adb shell cat /proc/meminfo | head -1 | tr -s ' ')"
# Interim logo (message 2026-12-14-02): launcher icon, splash, first screen and sign-in, light and dark.
PKG=tt.runlime.app.dev
for mode in light dark; do
  adb shell cmd uimode night "$([ "$mode" = dark ] && echo yes || echo no)"; sleep 3
  adb shell am force-stop $PKG
  adb shell monkey -p $PKG -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
  sleep 0.6; adb exec-out screencap -p > "/tmp/ui/$mode-00s-splash.png" || true
  sleep 8; adb shell am force-stop $PKG
  # Launcher icon as the system draws it (adaptive icon under the device's mask): the app's info page.
  adb shell am start -a android.settings.APPLICATION_DETAILS_SETTINGS -d package:$PKG >/dev/null 2>&1; sleep 4
  adb exec-out screencap -p > "/tmp/ui/$mode-00i-launcher-icon.png" || true
  adb shell input keyevent KEYCODE_HOME
  if maestro test "$GITHUB_WORKSPACE/.maestro/logo-screens.yaml" -e MODE="$mode"; then
    say "PASS  $mode: logo on the first screen and the sign-in screen"
  else
    say "FAIL  $mode: logo flow stopped"; adb exec-out screencap -p > "/tmp/ui/$mode-96-logo-stopped.png" || true; status=1
  fi
done
adb shell cmd uimode night no
if ! maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP"; then
  say "FAIL  sign-in stopped"; adb exec-out screencap -p > /tmp/ui/00-signin-stopped.png || true; status=1
else
  for mode in light dark; do
    adb shell cmd uimode night "$([ "$mode" = dark ] && echo yes || echo no)"
    sleep 3
    if maestro test "$GITHUB_WORKSPACE/.maestro/graphics-screens.yaml" -e MODE="$mode"; then
      say "PASS  $mode: all graphics screens captured"
    else
      say "FAIL  $mode: flow stopped (screens captured so far are below)"; adb exec-out screencap -p > "/tmp/ui/$mode-99-stopped.png" || true; status=1
    fi
    # Slice 6.27 chat screens (message 2026-12-13-05). Opening a chat marks it read, so the dark list shows no unread.
    if maestro test "$GITHUB_WORKSPACE/.maestro/chat-screens.yaml" -e MODE="$mode"; then
      say "PASS  $mode: all chat screens captured"
    else
      say "FAIL  $mode: chat flow stopped (screens captured so far are below)"; adb exec-out screencap -p > "/tmp/ui/$mode-98-chat-stopped.png" || true; status=1
    fi
    # Slices 6.15 and 6.28 (message 2026-12-13-06): heat guide, Run/Walk and the voice coach on the Start screen.
    if maestro test "$GITHUB_WORKSPACE/.maestro/phase6-new-screens.yaml" -e MODE="$mode"; then
      say "PASS  $mode: heat guide and Start screen captured"
    else
      say "FAIL  $mode: new-screens flow stopped"; adb exec-out screencap -p > "/tmp/ui/$mode-97-new-stopped.png" || true; status=1
    fi
  done
  # Owner message 2026-12-19-01: the Profile plaque on a small phone (360 dp wide, like a 5-inch phone), light and dark.
  adb shell wm size 720x1520; adb shell wm density 320; sleep 3
  for mode in light dark; do
    adb shell cmd uimode night "$([ "$mode" = dark ] && echo yes || echo no)"; sleep 3
    if maestro test "$GITHUB_WORKSPACE/.maestro/profile-header.yaml" -e MODE="$mode"; then say "PASS  $mode: Profile header on a 360 dp wide screen"
    else say "FAIL  $mode: Profile header on a small screen"; status=1; fi
  done
  adb shell wm size reset; adb shell wm density reset; adb shell cmd uimode night no
fi
for f in /tmp/ui/*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "/tmp/ui/$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "/tmp/ui/$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
