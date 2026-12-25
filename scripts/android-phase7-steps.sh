#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-steps), against the runner-local Supabase with
# synthetic sample data (nothing touches staging). Owner messages 2026-12-20-02 §4 and 2026-12-20-04 §2: daily steps
# from Health Connect (Jetpack), the phone's step sensor as the fallback, the explanation before any system prompt, the
# battery note, and the off switch that stops the 15-minute background reading at once.
#   $1 = hc    Android 14 image (Health Connect built in): explanation → Health Connect screen → refuse → allow → read.
#   $1 = nohc  older image without Health Connect: the install panel, and the sensor path if the image has a step
#              counter (WorkManager job scheduled while on, gone after the off switch).
# Results are appended to /tmp/ui/result.txt; screenshots are printed as base64 JPEG between markers.
set -uo pipefail
MODE_RUN="${1:-hc}"
# hc = Android 14 emulator; hc16 = Android 16 (the owner's Redmi runs Android 16, message 2026-12-21-01): same checks.
case "$MODE_RUN" in hc*) HC=yes;; *) HC=no;; esac
mkdir -p /tmp/ui && cd /tmp/ui
APP=tt.runlime.app.dev
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
shot() { adb exec-out screencap -p > "/tmp/ui/$MODE_RUN-$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" > "/tmp/ui/$MODE_RUN-$1.txt" 2>/dev/null || true; echo "--- screen text $MODE_RUN-$1"; cat "/tmp/ui/$MODE_RUN-$1.txt" 2>/dev/null | head -40; }
# One small Maestro flow per action, written here so each step can be checked on its own.
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > /tmp/ui/step.yaml; maestro test /tmp/ui/step.yaml >/tmp/ui/maestro.log 2>&1; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-20000}" || { echo "--- maestro (see '$1')"; tail -15 /tmp/ui/maestro.log; return 1; }; }
see_id() { flow "- extendedWaitUntil:" "    visible:" "      id: $1" "    timeout: ${2:-20000}" || { echo "--- maestro (see id $1)"; tail -15 /tmp/ui/maestro.log; return 1; }; }
tap() { flow "- tapOn: \"$1\""; }
# Scrolls with a finger beside the map (a drag on the map moves the map, not the page), then taps the text.
edge_tap() {
  local i b bar
  for i in 1 2 3 4 5 6; do
    adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > /tmp/ui/u.xml
    b=$(tr '>' '\n' < /tmp/ui/u.xml | grep -a -E "(text|content-desc)=\"$1\"" | grep -oE 'bounds="[^"]+"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ')
    # Only when the whole button is above the fixed Emergency bar. Android lists a half-hidden button with just its
    # visible sliver, so the height counts too.
    bar=$(tr '>' '\n' < /tmp/ui/u.xml | grep -a -E 'content-desc="Emergency"' | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | sed -n 2p)
    if [ -n "$b" ] && echo "$b" | awk -v bar="${bar:-99999}" '{exit !($4 <= bar && $4 - $2 >= 90)}'; then echo "    tap $1 at $b(bar ${bar:-none})"; set -- $b; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); sleep 3; return 0; fi
    adb shell input swipe 22 1500 22 900 400; sleep 2
  done
  return 1
}
# Discards the run on screen and proves it: the question must open and then be answered.
discard_run() {
  local i
  for i in 1 2 3; do
    edge_tap Discard || continue
    if flow "- extendedWaitUntil:" "    visible: \"Discard this run.*\"" "    timeout: 8000" && edge_tap "(Discard|DISCARD)" \
      && flow "- extendedWaitUntil:" "    notVisible: \"Discard this run.*\"" "    timeout: 8000"; then return 0; fi
  done
  return 1
}
open_steps() { flow "- openLink: runlime://steps" "- extendedWaitUntil:" "    visible: \"Daily steps\"" "    timeout: 30000" "- waitForAnimationToEnd"; }
jobs() { adb shell dumpsys jobscheduler 2>/dev/null | grep -a -c "$APP/androidx.work.impl.background.systemjob.SystemJobService" || true; }
# Maestro's sign-in (launchApp permissions: all: allow) grants every runtime permission, Health Connect's included, so
# the refuse and allow paths could not be tested (run 50701256205). Take them back first.
revoke_health() {
  for k in STEPS EXERCISE DISTANCE HEART_RATE; do adb shell pm revoke $APP android.permission.health.READ_$k >/dev/null 2>&1 || true; done
  say "INFO  $MODE_RUN: Health Connect read permissions still granted after revoke: $(adb shell dumpsys package $APP | grep -a -E 'android.permission.health.READ_[A-Z_]+: granted=true' | wc -l | tr -d ' ') (must be 0)"
  return 0
}
night() { adb shell cmd uimode night "$1" >/dev/null; sleep 3; }

say "INFO  $MODE_RUN: Android $(adb shell getprop ro.build.version.release | tr -d '\r') (API $(adb shell getprop ro.build.version.sdk | tr -d '\r'))"
say "INFO  $MODE_RUN: Health Connect package: $(adb shell pm list packages 2>/dev/null | grep -a -c 'com.google.android.apps.healthdata\|com.android.healthconnect' || true) found"
counter=$(adb shell dumpsys sensorservice 2>/dev/null | grep -a -i -c 'step counter' || true)
say "INFO  $MODE_RUN: step counter sensors listed: $counter"
say "INFO  $MODE_RUN: manifest permissions: $(adb shell dumpsys package $APP | grep -a -oE 'android.permission.(health.READ_[A-Z_]+|ACTIVITY_RECOGNITION|RECEIVE_BOOT_COMPLETED|FOREGROUND_SERVICE|WAKE_LOCK)' | sort -u | tr '\n' ' ')"
say "INFO  $MODE_RUN: background location requested: $(adb shell dumpsys package $APP | grep -a -c 'ACCESS_BACKGROUND_LOCATION' || true) mentions (must be 0)"

night no
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log; return "${PIPESTATUS[0]}"; }
# Once more only when the emulator itself was not there (run 51439793627: "device offline"), never when the app failed.
if ! sign_in && ! { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; }; then
  say "FAIL  $MODE_RUN: sign-in stopped"; shot 00-signin-stopped; status=1
elif ! { [ "$HC" != yes ] || revoke_health; } || ! open_steps; then
  say "FAIL  $MODE_RUN: Daily steps screen did not open"; shot 00-open-stopped; status=1
else
  for m in yes no; do night "$m"; open_steps; shot "01-steps-off-$([ $m = yes ] && echo dark || echo light)"; done
  tap "Allow step access"
  if [ "$HC" = yes ]; then
    # ---- Health Connect built in (Android 14)
    if see "RunLime reads your daily step totals.*"; then say "PASS  $MODE_RUN: explanation shown before any system prompt"; else say "FAIL  $MODE_RUN: no explanation panel"; status=1; fi
    shot 02-health-explain-light
    night yes; shot 02-health-explain-dark; night no
    tap "Continue"; sleep 6
    # First use: Health Connect shows its own "Get started" introduction before the permission screen.
    if flow "- extendedWaitUntil:" "    visible: \"Get started\"" "    timeout: 4000"; then
      shot 03a-health-connect-intro; tap "Get started"; sleep 4
      # Run 50676032513: after "Get started" Health Connect went back to RunLime without answering. The app now settles
      # the request from what is granted 4 s after it is back on screen (C-12); then ask again for the real screen.
      if grep -a -q 'Daily steps' <(node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" 2>/dev/null); then
        shot 03b-back-after-intro
        if see "Step access denied.*" 15000; then say "PASS  $MODE_RUN: a request Health Connect never answered settles (not stuck on Checking)"; else say "FAIL  $MODE_RUN: still waiting after the Health Connect introduction"; status=1; fi
        tap "Allow step access"; see "RunLime reads your daily step totals.*" >/dev/null; tap "Continue"; sleep 6
      fi
    fi
    shot 03-health-connect-screen
    if [ -s /tmp/ui/$MODE_RUN-03-health-connect-screen.txt ] && ! grep -a -q 'Daily steps' /tmp/ui/$MODE_RUN-03-health-connect-screen.txt; then say "PASS  $MODE_RUN: Health Connect permission screen opened"; else say "FAIL  $MODE_RUN: Health Connect screen not seen"; status=1; fi
    # Refuse: "Don't allow" or "Cancel" if shown, otherwise Back.
    flow "- runFlow:" "    when:" "      visible: \"Don.t allow\"" "    commands:" "      - tapOn: \"Don.t allow\"" || true
    if grep -a -q 'Daily steps' <(node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" 2>/dev/null); then :; else adb shell input keyevent KEYCODE_BACK; fi
    sleep 4
    if see "Step access denied.*"; then say "PASS  $MODE_RUN: refusing leaves steps off with a plain message"; else say "FAIL  $MODE_RUN: no refusal message"; status=1; fi
    shot 04-refused
    if grep -a -q 'step sensor instead' "/tmp/ui/$MODE_RUN-04-refused.txt" 2>/dev/null; then say "INFO  $MODE_RUN: sensor fallback offered after refusal"; else say "INFO  $MODE_RUN: no sensor fallback offered (expected when the image has no step counter: $counter)"; fi
    # Allow: "Allow all", then "Allow" on the Health Connect screen.
    tap "Allow step access"; see "RunLime reads your daily step totals.*" >/dev/null; tap "Continue"; sleep 5
    flow "- runFlow:" "    when:" "      visible: \"Get started\"" "    commands:" "      - tapOn: \"Get started\"" || true
    sleep 3; shot 05-health-connect-allow
    flow "- runFlow:" "    when:" "      visible: \"Allow all\"" "    commands:" "      - tapOn: \"Allow all\"" || true
    flow "- runFlow:" "    when:" "      visible: \"Allow\"" "    commands:" "      - tapOn: \"Allow\"" || true
    sleep 5
    if ! grep -a -q 'Daily steps' <(node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" 2>/dev/null); then
      shot 05b-still-health-connect
      adb shell input keyevent KEYCODE_BACK; sleep 3
      say "INFO  $MODE_RUN: Allow not reached on screen; adb grant READ_STEPS: $(adb shell pm grant $APP android.permission.health.READ_STEPS 2>&1 | tr -d '\r' | head -1)"
      open_steps; tap "Allow step access"; see "RunLime reads your daily step totals.*" >/dev/null; tap "Continue"; sleep 5
    fi
    if see ".*steps today|No steps recorded today.*|Today unavailable" 30000; then say "PASS  $MODE_RUN: steps read from Health Connect (sample phone has no step records, so 0 is expected)"; else say "FAIL  $MODE_RUN: no step total after allowing"; status=1; fi
    shot 06-connected-light
    night yes; open_steps; sleep 3; shot 06-connected-dark; night no; open_steps
    say "INFO  $MODE_RUN: WorkManager jobs while on Health Connect: $(jobs) (expected 0: the 15-minute reading is for the sensor only)"
  else
    # ---- no Health Connect (older image)
    if see ".*free Google app that keeps your step totals.*"; then say "PASS  nohc: install panel shown"; else say "FAIL  nohc: no install panel"; status=1; fi
    shot 02-install-light
    night yes; shot 02-install-dark; night no
    if [ "$counter" -gt 0 ] && tap "Use this phone’s step sensor"; then
      if see ".*about every 15 minutes in the background.*"; then say "PASS  nohc: battery note shown before the Physical activity prompt"; else say "FAIL  nohc: no battery note"; status=1; fi
      shot 03-sensor-explain
      before=$(jobs)
      tap "Continue"; sleep 4
      flow "- runFlow:" "    when:" "      visible: \"Allow\"" "    commands:" "      - tapOn: \"Allow\"" || true
      sleep 4; shot 04-sensor-on
      after=$(jobs)
      if [ "$after" -gt "$before" ]; then say "PASS  nohc: 15-minute WorkManager reading scheduled while steps are on ($before → $after)"; else say "FAIL  nohc: no WorkManager job after turning steps on ($before → $after)"; status=1; fi
      jid=$(adb shell dumpsys jobscheduler 2>/dev/null | grep -a -oE "JOB #u0a[0-9]+/[0-9]+: [0-9a-f]+ $APP/androidx.work" | head -1 | sed -E 's#.*/([0-9]+):.*#\1#')
      [ -n "$jid" ] && adb shell cmd jobscheduler run -f "$APP" "$jid" >/dev/null 2>&1 && sleep 15
      open_steps; sleep 3; shot 05-sensor-after-reading
      tap "Turn steps off and clear"; sleep 3; shot 06-off
      left=$(jobs)
      if [ "$left" -lt "$after" ]; then say "PASS  nohc: off switch cancelled the background reading ($after → $left)"; else say "FAIL  nohc: background job still scheduled after off ($left)"; status=1; fi
    else
      say "INFO  nohc: image has no step counter, so the sensor path cannot run here (unit tests only; needs a real phone)"
    fi
  fi
  if [ "$HC" = yes ]; then
    tap "Turn steps off and clear"; sleep 3
    if see "Steps are off and cleared.*"; then say "PASS  $MODE_RUN: off switch clears steps from this phone"; else say "FAIL  $MODE_RUN: off switch message missing"; status=1; fi
    shot 07-off
  fi
fi
# ---- Personal Coach v1 (owner message 2026-12-21-06 §7): first-open notice, set-up, plan, "How did that feel?" and the
# pain pause, light and dark. The activity notice after sign-in was ticked by .maestro/activity-notice.yaml.
[ -e /tmp/ui/activity-notice.png ] && mv /tmp/ui/activity-notice.png "/tmp/ui/$MODE_RUN-10-activity-notice.png" && say "PASS  $MODE_RUN: activity notice shown once after sign-in and ticked"
if [ "$HC" = yes ]; then
  night no
  scroll_tap() { flow "- scrollUntilVisible:" "    element:" "      text: \"$1\"" "    direction: DOWN" "    timeout: 20000" "- tapOn:" "    text: \"$1\"" "    index: 0"; }
  if flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible: \"Before you use Coach\"" "    timeout: 30000"; then
    say "PASS  $MODE_RUN: Coach opens with the first-use notice"
    shot 11-coach-notice-light; night yes; shot 11-coach-notice-dark; night no
    flow "- tapOn:" "    id: coach-caveat-tick" "- tapOn: Continue"
    if see "Your Coach plan"; then say "PASS  $MODE_RUN: notice accepted, set-up shown"; else say "FAIL  $MODE_RUN: no set-up after the notice"; status=1; fi
    shot 12-coach-setup-light; night yes; shot 12-coach-setup-dark; night no
    # A walk-run plan (message 2026-12-21-09 §5: screenshots of a guided walk-run session).
    tap "Start running"; tap "I can run for 1 minute"
    flow "- scrollUntilVisible:" "    element:" "      id: coach-weight" "    direction: DOWN" "- tapOn:" "    id: coach-weight" "- inputText: \"96\"" "- hideKeyboard"
    # One "No" per health question, by id (tapping the text "No" six times hit the first question each time).
    for q in heart faint limit pregnant joint medication; do
      flow "- scrollUntilVisible:" "    element:" "      id: coach-ready-$q-no" "    direction: DOWN" "    timeout: 20000" "- tapOn:" "    id: coach-ready-$q-no"
    done
    scroll_tap "Make my plan"
    if see_id coach-plan 20000; then say "PASS  $MODE_RUN: plan shown"; else say "FAIL  $MODE_RUN: no plan after set-up"; status=1; fi
    shot 13-coach-plan-light; night yes; shot 13-coach-plan-dark; night no
    # 21-09 §1: start Monday's session from the plan → run screen with the guided workout → Start → live cues.
    flow "- scrollUntilVisible:" "    element:" "      id: coach-start-0" "    direction: DOWN" "    timeout: 20000" "- tapOn:" "    id: coach-start-0"
    if see "Coach · .*" 20000; then say "PASS  $MODE_RUN: Start this session opens the run screen with the session loaded"; else say "FAIL  $MODE_RUN: session not loaded on the run screen"; status=1; fi
    shot 16-coach-session-ready
    # Location is granted here so the guided run starts; the location-prompt check below revokes it again first.
    for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $APP android.permission.$p >/dev/null 2>&1 || true; done
    adb emu geo fix -61.5190 10.6549 >/dev/null 2>&1 || true
    tap "Start"
    flow "- runFlow:" "    when:" "      visible: \"While using the app\"" "    commands:" "      - tapOn: \"While using the app\"" || true
    if see_id guided-progress 30000; then say "PASS  $MODE_RUN: guided session running (Now / Next shown)"; else say "FAIL  $MODE_RUN: no guided progress"; status=1; fi
    sleep 8; shot 17-coach-session-live-light; night yes; shot 17-coach-session-live-dark; night no
    tap "Stop"; tap "Stop run"
    if see_id coach-summary-feel 20000; then say "PASS  $MODE_RUN: after the coached outing the summary asks how it felt"; else say "FAIL  $MODE_RUN: no feel prompt on the summary"; status=1; fi
    shot 14-coach-feel
    flow "- tapOn:" "    text: \"Pain or unwell\""
    if see "Stop and seek medical advice.*811 .or 990..*"; then say "PASS  $MODE_RUN: pain answer shows the stop message with 811 (or 990)"; else say "FAIL  $MODE_RUN: no stop message on the summary"; status=1; fi
    shot 18-coach-summary-pain
    edge_tap "Save (run|walk)"
    sleep 4
    flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible:" "      id: coach-plan" "    timeout: 30000"
    if see "Coach is paused.*"; then say "PASS  $MODE_RUN: the saved coached outing is linked and pain pauses Coach"; else say "FAIL  $MODE_RUN: Coach not paused after the linked outing"; status=1; fi
    shot 15-coach-paused-light; night yes; shot 15-coach-paused-dark; night no
  else
    say "FAIL  $MODE_RUN: Coach did not open"; shot 11-coach-stopped; status=1
  fi
fi
# ---- Owner message 2026-12-21-13 §1: the Profile banner. Dark title bar, a full-width dark band edge to edge with the
# borderless logo and the grey tagline, the same in light and dark mode, at 360 dp, the emulator's own width and a wide
# 600 dp screen. The band's bounds must run from x=0 to the screen's full width.
banner_check() {  # $1 = label
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml > /tmp/ui/u.xml 2>/dev/null
  local width; width=$(adb shell wm size | awk -F'[ x]' '/Override/{w=$3} /Physical/{if(!w)w=$3} END{print w}' | tr -d '\r')
  local b; b=$(grep -a -o 'resource-id="profile-header"[^>]*bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' /tmp/ui/u.xml | grep -o 'bounds="[^"]*"' | head -1)
  [ -z "$b" ] && b=$(grep -a -o 'content-desc="RunLime, Run, Discover, Belong"[^>]*bounds="[^"]*"' /tmp/ui/u.xml | grep -o 'bounds="[^"]*"' | head -1)
  say "INFO  $MODE_RUN: banner $1: screen width ${width}px, banner $b"
  if echo "$b" | grep -q "^bounds=\"\[0,[0-9]*\]\[${width},"; then say "PASS  $MODE_RUN: banner $1 runs edge to edge"; else say "FAIL  $MODE_RUN: banner $1 is not full width"; status=1; fi
}
# Owner message 2026-12-21-16 §1: on the dark Profile banner the clock and status icons must be light (white), in both
# light and dark mode. Checked on the screenshot: the status bar strip (24 dp) must hold near-white icon pixels.
statusbar_check() {  # $1 = label, $2 = screenshot png
  local dens; dens=$(adb shell wm density | awk '/Override/{d=$3} /Physical/{if(!d)d=$3} END{print d}' | tr -d '\r')
  local h=$(( 24 * dens / 160 ))
  local bright; bright=$(convert "$2" -crop "x${h}+0+0" +repage -colorspace Gray -threshold 85% -format '%[fx:mean*100]' info: 2>/dev/null || echo 0)
  local dark; dark=$(convert "$2" -crop "x${h}+0+0" +repage -colorspace Gray -negate -threshold 85% -format '%[fx:mean*100]' info: 2>/dev/null || echo 0)
  say "INFO  $MODE_RUN: status bar $1: ${h}px strip, near-white ${bright}%, near-black ${dark}%"
  if awk -v b="$bright" 'BEGIN{exit !(b > 0.3)}'; then say "PASS  $MODE_RUN: status bar $1 shows light content on the dark banner"; else say "FAIL  $MODE_RUN: status bar $1 content is not light"; status=1; fi
}
open_profile() { flow "- openLink: runlime://profile" "- extendedWaitUntil:" "    visible: \"Run • Discover • Belong\"" "    timeout: 30000" "- waitForAnimationToEnd"; }
for size in "720x1520 320 360dp" "default default device" "1200x1920 320 600dp"; do
  set -- $size
  if [ "$1" = default ]; then adb shell wm size reset; adb shell wm density reset; else adb shell wm size "$1"; adb shell wm density "$2"; fi
  sleep 3
  if open_profile; then
    banner_check "$3 light"; shot "30-profile-banner-$3-light"; statusbar_check "$3 light" "/tmp/ui/$MODE_RUN-30-profile-banner-$3-light.png"
    night yes; open_profile; banner_check "$3 dark"; shot "30-profile-banner-$3-dark"; statusbar_check "$3 dark" "/tmp/ui/$MODE_RUN-30-profile-banner-$3-dark.png"; night no
    if grep -a -q 'RunLime, Run, Discover, Belong' /tmp/ui/u.xml; then say "PASS  $MODE_RUN: banner $3 has the accessibility label"; else say "FAIL  $MODE_RUN: banner $3 accessibility label missing"; status=1; fi
  else
    say "FAIL  $MODE_RUN: Profile did not open at $3"; shot "30-profile-stopped-$3"; status=1
  fi
done
adb shell wm size reset; adb shell wm density reset; night no
open_library() { flow "- openLink: runlime://library" "- extendedWaitUntil:" "    visible:" "      id: library" "    timeout: 30000"; }
# Q14: the groups are closed when the library opens; open_group taps a heading (walk, run, strength, ...).
open_group() { scroll_id "library-open-$1" 60; }
scroll_id() { flow "- scrollUntilVisible:" "    element:" "      id: $1" "    direction: DOWN" "    speed: ${2:-40}" "    timeout: 120000" "- tapOn:" "    id: $1"; }
# ---- Message 2026-12-21-11 §5, §6, §8 and §4: an event plan, the plan catalogue, the current season (joined) and the
# 30-day view of a weight goal. Screens only; every rule behind them is in the unit tests.
if [ "$HC" = yes ]; then
  race_day=$(date -u -d "+100 days" +%F)
  if flow "- openLink: runlime://event-plan" "- extendedWaitUntil:" "    visible:" "      id: event-setup" "    timeout: 30000"; then
    flow "- tapOn:" "    id: event-date" "- inputText: \"$race_day\"" "- hideKeyboard"
    scroll_id event-distance-10k; scroll_id event-ability-novice; scroll_id event-days-4
    flow "- scrollUntilVisible:" "    element:" "      id: event-goal" "    direction: DOWN" "- tapOn:" "    id: event-goal" "- inputText: \"1:05:00\"" "- hideKeyboard"
    scroll_id event-create
    if see "About .* minutes this week.*" 20000; then say "PASS  $MODE_RUN: event plan made for a 10 km on $race_day (week, phase and sessions shown)"; else say "FAIL  $MODE_RUN: no event plan after set-up"; status=1; fi
    shot 33-event-plan-light; night yes; shot 33-event-plan-dark; night no
  else
    say "FAIL  $MODE_RUN: Train for an event did not open"; shot 33-event-stopped; status=1
  fi
  if flow "- openLink: runlime://plans" "- extendedWaitUntil:" "    visible:" "      id: plans" "    timeout: 30000"; then
    say "PASS  $MODE_RUN: plan catalogue opens"; shot 35-plans-goals
    flow "- tapOn:" "    id: plans-group-half"; sleep 2; shot 35-plans-half
  else
    say "FAIL  $MODE_RUN: plan catalogue did not open"; status=1
  fi
  if flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible:" "      id: coach-season" "    timeout: 30000"; then
    flow "- tapOn:" "    id: coach-season-join"
    if see "You joined .*"; then say "PASS  $MODE_RUN: current season joined from Coach"; else say "FAIL  $MODE_RUN: season not joined"; status=1; fi
    shot 34-season-light; night yes; shot 34-season-dark; night no
  else
    say "FAIL  $MODE_RUN: no season card on Coach"; shot 34-season-stopped; status=1
  fi
  # Screens keep their scroll position, so the notice is looked for further down, then further up.
  pause_shown() {
    local d
    see_id pain-pause 8000 >/dev/null && return 0
    for d in DOWN UP; do flow "- scrollUntilVisible:" "    element:" "      id: pain-pause" "    direction: $d" "    timeout: 30000" && return 0; done
    return 1
  }
  # EM-1: the pain answer above must have paused every plan and the library before anything resumes them.
  for s in event-plan coach library; do
    if flow "- openLink: runlime://$s" "- waitForAnimationToEnd" && sleep 3 && pause_shown; then say "PASS  $MODE_RUN: $s is paused after pain"; else say "FAIL  $MODE_RUN: $s is not paused after pain"; shot "36-$s-not-paused"; status=1; fi
  done
  # The pain answer above paused Coach, and only Resume ends that (FA-01: answering again does not).
  flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible:" "      id: coach-plan" "    timeout: 30000" \
    "- scrollUntilVisible:" "    element:" "      text: \"Resume Coach\"" "    direction: DOWN" "    timeout: 20000" "- tapOn: \"Resume Coach\"" "- tapOn: \"(Resume|RESUME)\"" \
    && say "PASS  $MODE_RUN: Resume ends the pain pause" || { say "FAIL  $MODE_RUN: Coach could not be resumed"; status=1; }
  # Weight goal: change the Coach answers to "Lose weight through activity" (other answers kept) for the 30-day view.
  if flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible:" "      id: coach-plan" "    timeout: 30000" \
     "- scrollUntilVisible:" "    element:" "      text: \"Change my answers\"" "    direction: DOWN" "    timeout: 30000" "- tapOn: \"Change my answers\""; then
    tap "Lose weight through activity"
    for q in heart faint limit pregnant joint medication; do
      flow "- scrollUntilVisible:" "    element:" "      id: coach-ready-$q-no" "    direction: DOWN" "    timeout: 20000" "- tapOn:" "    id: coach-ready-$q-no" || true
    done
    scroll_tap "Make my plan"
    if flow "- scrollUntilVisible:" "    element:" "      id: coach-30-days" "    direction: DOWN" "    timeout: 30000"; then
      say "PASS  $MODE_RUN: 30-day view shown for a weight goal (planned, actual and the activity-only range)"
      shot 36-thirty-days-light; night yes; shot 36-thirty-days-dark; night no
    else
      say "FAIL  $MODE_RUN: no 30-day view"; shot 36-thirty-days-stopped; status=1
    fi
  else
    say "FAIL  $MODE_RUN: could not change the Coach answers"; status=1
  fi
  # Owner messages 2026-12-21-16 §2 / 21-17: the Rainy days card (treadmill question, usual time, morning message switch).
  if flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible:" "      id: coach-plan" "    timeout: 30000" \
     "- scrollUntilVisible:" "    element:" "      id: coach-rainy-days" "    direction: DOWN" "    timeout: 30000"; then
    flow "- tapOn:" "    id: coach-treadmill-yes" || true
    flow "- tapOn:" "    id: coach-train-time-evening" || true
    say "PASS  $MODE_RUN: Rainy days card shown on Coach"; shot 37-rainy-days-light; night yes; shot 37-rainy-days-dark; night no
  else
    say "FAIL  $MODE_RUN: no Rainy days card"; shot 37-rainy-days-stopped; status=1
  fi
fi
# ---- Message 2026-12-21-11 §3: the workout library. A circuit on the timer with spoken cues (transcript, skip, stop)
# and a guided interval session from the library on the run screen (location is still granted from the Coach part).
# Runs after Resume: until then the pain pause holds the library too (BR-1).
# The library keeps its scroll position, so the checks go in page order: runs first, then circuits.
# Q17 (build 12): someone who has not accepted the Coach safety notice meets it in the library first (no Coach part without Health Connect).
if [ "$HC" != yes ]; then
  if flow "- openLink: runlime://library" "- extendedWaitUntil:" "    visible:" "      id: coach-caveat-tick" "    timeout: 30000" "- tapOn:" "    id: coach-caveat-tick" "- tapOn: Continue"; then say "PASS  $MODE_RUN: the library asks for the Coach safety notice first"; else say "FAIL  $MODE_RUN: no Coach safety notice before the library"; status=1; fi
fi
if open_library && open_group run && scroll_id library-start-timed-intervals 60 && see "Timed intervals.*|.*intervals.*level 1" 20000; then
  tap "Start"
  flow "- runFlow:" "    when:" "      visible: \"While using the app\"" "    commands:" "      - tapOn: \"While using the app\"" || true
  if see_id guided-step-label 30000; then say "PASS  $MODE_RUN: library interval session guided on the run screen (instruction shown)"; else say "FAIL  $MODE_RUN: library session not guided"; status=1; fi
  sleep 8; shot 32-guided-intervals-light; night yes; shot 32-guided-intervals-dark; night no
  tap "Stop"; tap "Stop run"; sleep 3
  discard_run || { say "FAIL  $MODE_RUN: the run was not discarded"; status=1; }
else
  say "FAIL  $MODE_RUN: library interval session did not open"; shot 32-library-stopped; status=1
fi
if open_library && open_group strength && scroll_id library-start-whole-body 60 && see_id timer-start; then
  say "PASS  $MODE_RUN: library circuit opens the timer (nothing plays before Start)"; shot 31-circuit-ready
  flow "- tapOn:" "    id: timer-start"; sleep 12
  if see_id timer-transcript; then say "PASS  $MODE_RUN: timer running, spoken cues written in the transcript"; else say "FAIL  $MODE_RUN: no transcript on the timer"; status=1; fi
  shot 31-circuit-timer-light; night yes; shot 31-circuit-timer-dark; night no
  flow "- tapOn:" "    id: timer-skip"; sleep 2; shot 31-circuit-skipped
  flow "- tapOn:" "    id: timer-stop"; flow "- tapOn: \"Stop\""
else
  say "FAIL  $MODE_RUN: library circuit did not open the timer"; shot 31-library-stopped; status=1
fi
# ---- Owner message 2026-12-21-01 (bottom): the run tracker's location prompt on Android 16 against Android 14. RunLime
# never asks for "all the time" (ACCESS_BACKGROUND_LOCATION is blocked; a started run uses a foreground service).
if [ "$HC" = yes ]; then
  for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm revoke $APP android.permission.$p >/dev/null 2>&1 || true; done
  if flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 30000"; then
    tap "Start"; sleep 5; shot 20-location-prompt
    if grep -a -q -i 'while using the app' "/tmp/ui/$MODE_RUN-20-location-prompt.txt" 2>/dev/null; then say "PASS  $MODE_RUN: system location prompt shown on Start (while using the app)"; else say "FAIL  $MODE_RUN: no system location prompt"; status=1; fi
    if grep -a -q -i 'all the time' "/tmp/ui/$MODE_RUN-20-location-prompt.txt" 2>/dev/null; then say "FAIL  $MODE_RUN: prompt offers 'all the time'"; status=1; else say "PASS  $MODE_RUN: no 'all the time' option"; fi
    flow "- tapOn: \"Don.t allow\""
    if see "Run tracking needs your location.*"; then say "PASS  $MODE_RUN: refusing location shows a plain message and starts nothing"; else say "FAIL  $MODE_RUN: no message after refusing location"; status=1; fi
    shot 21-location-refused
  else
    say "FAIL  $MODE_RUN: run screen did not open"; status=1
  fi
fi
echo "--- RunLimeHealth log"; adb logcat -d 2>/dev/null | grep -a -E 'RunLimeHealth|StepSampleWorker|AndroidRuntime' | tail -30 || true
for f in /tmp/ui/$MODE_RUN-*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "/tmp/ui/$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "/tmp/ui/$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
