#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-emergency) with synthetic data on the runner's own
# database. Owner message 2026-12-21-12 §1: the Emergency button (tap does nothing, hold opens), the numbers open the
# dialler and never call, race-day details, a shared race link, and the emergency sheet over a PIN-locked screen.
# Then the 2026-12-21-11 §7 and §9 screens (What's next, Milestones and challenges, focus programmes), light and dark.
#   $1 = a14 | a16
# No pipefail: `grep -q` stops at the first match, the command before it then ends with an error, and pipefail would call
# a notification that is there missing (run 51372469522).
set -u
M="${1:-a14}"; APP=tt.runlime.app.dev; PIN=1234
mkdir -p /tmp/ui && cd /tmp/ui
exec > >(tee -a "/tmp/ui/log-$M.txt") 2>&1 # also an artifact, readable while the next Android version still runs
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $M: $1"; }
fail() { say "FAIL  $M: $1"; status=1; }
check() { if "${@:2}"; then pass "$1"; else fail "$1"; fi; }
screen() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > /tmp/ui/u.xml; }
shot() { adb exec-out screencap -p > "$M-$1.png" || true; screen; echo "--- screen text $M-$1"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sort -u | head -45; }
both() { night yes; sleep 2; shot "$1-dark"; night no; sleep 2; shot "$1-light"; }
night() { adb shell cmd uimode night "$1" >/dev/null; sleep 2; }
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml >maestro.log 2>&1 || { tail -12 maestro.log; return 1; }; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-20000}"; }
see_id() { flow "- extendedWaitUntil:" "    visible:" "      id: $1" "    timeout: ${2:-20000}"; }
tap() { flow "- tapOn: \"$1\""; }
tap_id() { flow "- scrollUntilVisible:" "    element:" "      id: $1" "    direction: DOWN" "    timeout: 25000" "- tapOn:" "    id: $1"; }
top() { adb shell dumpsys activity activities 2>/dev/null | grep -a -m1 -E 'topResumedActivity|mResumedActivity|ResumedActivity' | tr -d '\r'; }
locked() { adb shell dumpsys activity activities 2>/dev/null | grep -a -q -i 'KeyguardShowing=true'; }
top_is() { local t; t=$(top); echo "    top: $t"; echo "$t" | grep -q -i "$1"; }
# A call in progress would show in the telecom service; RunLime has no permission to place one.
no_call() { ! adb shell dumpsys telecom 2>/dev/null | grep -a -A3 'mCalls:' | grep -a -q 'Call id'; }
# Taps the middle of the first node whose text or description matches (used on the lock screen, outside the app).
tap_text() {
  screen
  local b; b=$(tr '>' '\n' < u.xml | grep -a -E "(text|content-desc)=\"$1\"" | grep -oE 'bounds="\[[0-9]+,[0-9]+\]\[[0-9]+,[0-9]+\]"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ')
  [ -n "$b" ] || return 1
  set -- $b; adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 )); sleep 3
}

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

adb install -r /tmp/app.apk
sleep 15
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do adb shell cmd location providers add-test-provider $p >/dev/null 2>&1; adb shell cmd location providers set-test-provider-enabled $p true >/dev/null 2>&1; done
at() { for p in gps fused; do adb shell cmd location providers set-test-provider-location $p --location "$1,$2" --accuracy 5 >/dev/null 2>&1 || true; done; }
# A short route: about 13 m a step, east and then north-east ($1 = first step, $2 = last step).
walk() { local i; for i in $(seq "$1" "$2"); do at "$(awk -v i="$i" 'BEGIN{printf "%.5f", 10.6549 + (i>7 ? (i-7)*0.0001 : 0)}')" "$(awk -v i="$i" 'BEGIN{printf "%.5f", -61.5190 + i*0.00009}')"; sleep 3; done; }
at 10.6549 -61.5190
say "INFO  $M: Android $(adb shell getprop ro.build.version.release | tr -d '\r')"
say "INFO  $M: may place calls: $(adb shell dumpsys package $APP | grep -a -c 'CALL_PHONE') mentions (must be 0)"

# A race today with race-day emergency details.
API=http://127.0.0.1:54321/rest/v1; K="$LOCAL_SERVICE_ROLE_KEY"
rest() { curl -sS -X "$1" "$API/$2" -H "apikey: $K" -H "authorization: Bearer $K" -H 'content-type: application/json' -H 'prefer: return=representation' ${3:+-d "$3"}; }
area=$(rest GET 'regions?kind=eq.area&select=id&limit=1' | grep -oE '[0-9a-f-]{36}' | head -1)
SLUG="emergency-check-$M-$(date +%s)"
# In an hour. Race-day details go by the race's own calendar day, so late in the evening the sample race gets another time zone:
# the check must not run past its midnight (run 51503071598 did).
ZONE=America/Port_of_Spain; [ "$(TZ=$ZONE date +%H)" -ge 22 ] && ZONE=UTC
RACE_AT=$(date -u -d '+1 hour' +%FT%TZ)
ev=$(rest POST 'events?select=id' "{\"listing_source\":\"runlime\",\"slug\":\"$SLUG\",\"name\":\"Emergency Check 5K\",\"starts_at\":\"$RACE_AT\",\"timezone\":\"$ZONE\",\"region_id\":\"$area\",\"venue_name\":\"Sample venue\",\"start_lat\":10.67,\"start_lng\":-61.51,\"registration_url\":\"https://example.org/register\",\"status\":\"published\",\"published_at\":\"$(date -u +%FT%TZ)\"}" | grep -oE '[0-9a-f-]{36}' | head -1)
rest POST event_emergency "{\"event_id\":\"$ev\",\"medical_tent\":\"Beside the finish arch\",\"contact_name\":\"Race doctor\",\"contact_phone\":\"868 555 0100\"}" | head -c 300; echo

night no
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log; return "${PIPESTATUS[0]}"; }
# Once more only when the emulator itself was not there (run 51439793627: "device offline"), never when the app failed.
if ! sign_in && ! { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; }; then fail "sign-in stopped"; shot 00-signin-stopped; fi
# The Emergency screen shows a race contact without asking only for a race this person is going to (FA-14).
me=$(curl -sS "http://127.0.0.1:54321/auth/v1/admin/users?per_page=200" -H "apikey: $K" -H "authorization: Bearer $K" | jq -r --arg e "$UI_EMAIL" '.users[]|select(.email==$e)|.id')
rest POST rsvps "{\"event_id\":\"$ev\",\"user_id\":\"$me\",\"status\":\"going\"}" | head -c 200; echo
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $APP android.permission.$p >/dev/null 2>&1 || true; done

# ---- 0. A live-position link opens the live screen; an id that isn't shared with this person shows no position (MR7-12)
flow "- openLink: runlime://live/3f2504e0-4f89-41d3-9a0c-0305e82c3301" >/dev/null
check "a live link opens the live screen, without a position for strangers" see "Waiting for a position. This link may have expired.*" 40000
shot 39-live-link

# ---- 1. Shared race link, race page on race day
flow "- openLink: runlime://e/$SLUG" >/dev/null
check "a shared race link opens the race in the app" see "Emergency Check 5K" 40000
check "race day: medical tent on the race page" flow "- scrollUntilVisible:" "    element:" "      id: race-day-emergency" "    direction: DOWN" "    timeout: 30000"
both 40-race-day

# ---- 2. Emergency button on the run screen: one tap opens it, no holding (owner, 23 Dec 2026)
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible:" "      id: emergency-button" "    timeout: 30000" >/dev/null
both 41-run-button
check "one tap opens the Emergency screen" flow "- tapOn:" "    id: emergency-button" "- extendedWaitUntil:" "    visible:" "      id: emergency-screen" "    timeout: 15000"
check "opening it calls nobody" no_call
check "race contact shown first" see_id race-emergency
at 10.6549 -61.5190; sleep 3; at 10.6549 -61.5190 # a new position: after 2 minutes the screen rightly says "Last known place"
check "FA-04: the street, or what to say when there is none, leads" see "(Near .*|.*[Ss]ay the street, junction or landmark you can see.)" 30000
grep -a -qE "[0-9]\.[0-9]{3,}° ?(North|N)|North, " u.xml && fail "FA-04: coordinates are written on the Emergency screen" || pass "FA-04: no coordinates written on the Emergency screen"
both 42-emergency
flow "- tapOn: \"Ambulance, 811\"" >/dev/null; sleep 4
if top_is "dialer\|dialtacts"; then pass "811 opens the phone's dialler"; else fail "811 did not open the dialler"; fi
check "no call was placed" no_call
shot 43-dialler
adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 2

# ---- 3. While recording, phone locked with a PIN
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 30000" "- tapOn: \"Start\"" >/dev/null
if see "Recording continues with the screen locked.*" 60000; then pass "run started"; else fail "run started"; shot 43b-not-started; fi
walk 0 14 # for the replay after the run
shot 44-run-live
# A real phone keeps getting positions while locked; without them the run counts as stopped after 30 s.
(while :; do for j in 15 16; do at 10.6557 "$(awk -v i=$j 'BEGIN{printf "%.5f", -61.5190 + i*0.00009}')"; sleep 4; done; done) & feed=$!
# Owner queue Q1: the dot, follow-me, a drag that stops following, Recentre and the zoom buttons.
flow "- scrollUntilVisible:" "    element:" "      text: \"Zoom out\"" "    direction: DOWN" "    timeout: 15000" "- waitForAnimationToEnd" >/dev/null
sleep 3; shot 44b-map-following
grep -a -q 'Recentre the map and follow' u.xml && fail "the map stopped following by itself" || pass "the map follows the runner"
b=$(tr '>' '\n' < u.xml | grep -a 'content-desc="Zoom out"' | grep -oE 'bounds="[^"]+"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ')
if [ -n "$b" ]; then
  set -- $b; adb shell input swipe $(( $1 - 100 )) $(( $2 + 100 )) $(( $1 - 500 )) $(( $2 + 200 )) 500; sleep 3
  shot 44c-map-dragged; check "a drag stops following and shows Recentre" see "Recentre the map and follow" 5000
  tap "Recentre the map and follow" >/dev/null; sleep 3; shot 44d-map-recentred
  grep -a -q 'Recentre the map and follow' u.xml && fail "Recentre did not follow again" || pass "Recentre follows again"
  tap "Zoom in" >/dev/null; sleep 2; shot 44e-map-zoomed
else fail "no zoom buttons on the run map"; fi
echo "--- notifications"; adb shell dumpsys notification --noredact 2>/dev/null | grep -a -E "NotificationRecord\(|android.title=|actions=|\[[0-9]\] \"" | grep -a -A4 "$APP" | head -30
say "INFO  $M: silent notifications on the lock screen: $(adb shell settings get secure lock_screen_show_silent_notifications | tr -d '\r') (null = the phone's default: hidden)"
adb shell settings put secure lock_screen_show_notifications 1; adb shell settings put secure lock_screen_allow_private_notifications 1
adb shell locksettings set-pin $PIN
adb shell input keyevent KEYCODE_SLEEP; sleep 4; adb shell input keyevent KEYCODE_WAKEUP; sleep 4
check "phone is locked with a PIN" locked
shot 45-lock-screen
# MR7-16: both on the lock screen with the phone's own default settings, and silent.
grep -a -q 'RunLime is recording your run' u.xml && pass "the run notification is on the lock screen" || fail "the run notification is on the lock screen"
grep -a -q 'Tap for 811' u.xml && pass "the Emergency notification is on the lock screen" || fail "the Emergency notification is on the lock screen"
ch=$(adb shell dumpsys notification --noredact 2>/dev/null | tr -d '\r' | grep -a "NotificationChannel{mId='runlime-" | sort -u); echo "$ch"
for id in runlime-recording runlime-emergency; do
  echo "$ch" | grep -a "mId='$id'" | grep -a 'mImportance=3' | grep -a 'mSound=null' | grep -a -q 'mVibrationEnabled=false' && pass "$id: visible, no sound, no vibration" || fail "$id: visible, no sound, no vibration"
done
sleep 12; shot 45b-lock-screen-later
diff <(grep -a -oE 'text="[^"]*(km|/km)[^"]*"' u.xml | head -1) /dev/null >/dev/null && say "INFO  $M: no stats text on the lock screen" || say "INFO  $M: stats on the lock screen: $(grep -a -oE 'text="[^"]*km[^"]*"' u.xml | head -1)"
if tap_text 'Tap for 811.*' || tap_text 'Emergency'; then sleep 2; else fail "no Emergency notification on the lock screen"; fi
shot 46-emergency-over-lock
check "the emergency sheet opens over the lock screen without unlocking" top_is EmergencyActivity
check "the phone is still locked behind it" locked
grep -a -q 'Medical tent: Beside the finish arch' u.xml && pass "race details on the lock-screen sheet" || fail "race details on the lock-screen sheet"
tap_text 'Ambulance  811'; shot 47-number-while-locked
check "a number asks to unlock first and places no call" no_call
check "still locked after tapping a number" locked
adb shell input keyevent KEYCODE_BACK; sleep 2
if tap_text 'Emergency call without unlocking'; then shot 48-phone-keypad; say "INFO  $M: after 'Emergency call without unlocking': $(top)"; adb shell input keyevent KEYCODE_BACK; sleep 2; fi
adb shell input swipe 500 1800 500 400 300; sleep 1; tap_text 'Close' || true
sleep 2; shot 49-after-close
check "closing it leaves the phone locked" locked
# The button on the run notification itself (Android asks to unlock first there).
adb shell input keyevent KEYCODE_SLEEP; sleep 2; adb shell input keyevent KEYCODE_WAKEUP; sleep 3
adb shell cmd statusbar expand-notifications; sleep 3; shot 50-shade-while-locked; adb shell cmd statusbar collapse; sleep 1
# Unlock and take the PIN away.
adb shell wm dismiss-keyguard; sleep 2; adb shell input text $PIN; adb shell input keyevent KEYCODE_ENTER; sleep 3
adb shell locksettings clear --old $PIN
if locked; then fail "could not unlock again"; adb shell input swipe 500 1800 500 400 300; sleep 2; fi
adb shell cmd statusbar expand-notifications; sleep 3; shot 51-shade-unlocked
if tap_text 'Emergency'; then check "unlocked: the notification opens the sheet" top_is EmergencyActivity; tap_text 'Close' || adb shell input keyevent KEYCODE_BACK; else fail "no Emergency entry in the notification shade"; fi
adb shell cmd statusbar collapse; adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 3
flow "- openLink: runlime://run" >/dev/null
tap "Stop" >/dev/null; tap "Stop run" >/dev/null
kill $feed 2>/dev/null
check "Emergency button on the run summary" see "Run finished" 20000
check "Emergency button stays in view there" see_id emergency-button 5000
shot 52-summary
left=$(adb shell dumpsys notification 2>/dev/null | grep -a "NotificationRecord(" | grep -a "$APP" | grep -a -c "id=811 ")
[ "$left" = 0 ] && pass "the Emergency notification goes when recording stops" || fail "the Emergency notification is still there after stopping"
# Route replay and the map view switch (message 2026-12-21-07).
if tap_id route-replay-open >/dev/null && see_id route-replay 10000; then
  pass "route replay opens from the run summary"; sleep 4; shot 57-replay-1; sleep 4; shot 57-replay-2
  tap "Skip" >/dev/null; sleep 3; shot 57-replay-end
  check "Skip shows the whole route" see "Play again"
  # The screen must really go: in run 51476181414 (Android 16) one tap did not close it, unseen, and it covered the six checks after it.
  # Each tap's own output is shown, and the number of taps is reported.
  closed=no; for n in 1 2 3; do tap "Close"; flow "- extendedWaitUntil:" "    notVisible:" "      id: route-replay" "    timeout: 8000" && { closed=yes; break; }; done
  say "INFO  $M: taps on Close until the replay closed: $n (closed: $closed)"
  [ $closed = yes ] && pass "Close leaves the route replay" || { fail "Close does not leave the route replay"; shot 57-replay-not-closed; }
else fail "route replay did not open"; shot 57-replay-stopped; fi
for v in Light Dark Outdoors; do
  flow "- scrollUntilVisible:" "    element:" "      text: \"$v\"" "    direction: DOWN" "    timeout: 15000" "- tapOn: \"$v\"" >/dev/null && sleep 5 && shot "58-map-$v" || fail "map view $v"
done
check "the finished run is discarded" discard_run

# ---- 3b. Scenario S02 (message 2026-12-21-15): force stop while recording, then reopen
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 30000" "- tapOn: \"Start\"" >/dev/null
if see "Recording continues with the screen locked.*" 60000; then
  walk 0 10
  adb shell am force-stop $APP; sleep 3
  # T-4: within the hour the run goes on by itself, without a question.
  adb shell pidof $APP >/dev/null && say "INFO  $M: Android restarted the app after the force stop"
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 6
  flow "- openLink: runlime://run" >/dev/null
  check "after a force stop the run goes on by itself" see "Recording continues with the screen locked.*" 40000
  adb shell rm -f /sdcard/u.xml; shot 59-after-force-stop
  # Positions keep coming, as on a phone: 30 s without one and the screen rightly offers Save, Continue or Discard (C2).
  (while :; do walk 11 12; done) & feed=$!
  tap "Stop" >/dev/null; tap "Stop run" >/dev/null
  check "and Stop shows the summary" see "Run finished" 20000
  kill $feed 2>/dev/null; sleep 4
  check "that run is discarded" discard_run
else fail "second run did not start"; shot 59-second-run-stopped; fi

# ---- 3c. The emergency link (build 11, item 9): without a run, with the app away and the phone locked, through a run, Stop
link_row() { rest GET 'emergency_links?select=lat,fixed_at,street'; }
fixed() { link_row | grep -oE '"fixed_at":"[^"]+"' | head -1; }
notes() { adb shell dumpsys notification --noredact 2>/dev/null | tr -d '\r' | sed -n '/Notification List:/,/^  [^ ]/p' > notes.txt; echo "--- RunLime notifications: $1"; grep -a -E "NotificationRecord\(.*pkg=$APP|android.title=" notes.txt | cut -c1-160; }
shows() { grep -a -q "android.title=.*$1" notes.txt; }
flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: emergency-screen" "    timeout: 30000" >/dev/null
at 10.6560 -61.5170
if flow "- scrollUntilVisible:" "    element:" "      text: \"Start an emergency link\"" "    direction: DOWN" "    timeout: 25000" "    centerElement: true" "- tapOn: \"Start an emergency link\""; then
  sleep 8; shot 61-link-share-window
  adb shell input keyevent KEYCODE_BACK; sleep 2
  for i in 1 2 3 4 5 6; do at 10.6561 -61.5170; sleep 3; done
  # The notice with Stop sharing is at the top of the screen; the button just used is further down.
  check "the link is on without a run" flow "- scrollUntilVisible:" "    element:" "      id: stop-link" "    direction: UP" "    timeout: 25000"
  both 62-link-on
  a=$(fixed); [ -n "$a" ] && pass "a position reached the server" || fail "no position reached the server: $(link_row)"
  notes 'link on'
  shows 'You are sharing where you are' && pass "the phone shows that you are sharing" || fail "no notification that you are sharing"
  adb shell input keyevent KEYCODE_HOME; adb shell input keyevent KEYCODE_SLEEP
  for i in $(seq 1 14); do at "$(awk -v i="$i" 'BEGIN{printf "%.5f", 10.6561 + i*0.00005}')" -61.5170; sleep 3; done
  b=$(fixed); [ -n "$b" ] && [ "$a" != "$b" ] && pass "positions go on with the app away and the screen off" || fail "positions stopped with the app away ($a, $b)"
  adb shell input keyevent KEYCODE_WAKEUP; adb shell wm dismiss-keyguard; sleep 2
  flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 30000" "- tapOn: \"Start\"" >/dev/null
  if see "Recording continues with the screen locked.*" 60000; then
    walk 0 8; notes 'link on during a run'
    shows 'RunLime is recording your run' && shows 'You are sharing where you are' && pass "during a run both are shown" || fail "during a run one of the two notifications is missing"
    tap "Stop" >/dev/null; tap "Stop run" >/dev/null; see "Run finished" 20000 >/dev/null
    c=$(fixed); for i in 1 2 3 4 5 6 7 8; do at 10.6570 -61.5165; sleep 3; done; d=$(fixed)
    [ -n "$d" ] && [ "$c" != "$d" ] && pass "the link goes on after the run ends" || fail "the link stopped with the run ($c, $d)"
    notes 'after the run'
    shows 'You are sharing where you are' && pass "and the phone still shows it" || fail "the sharing notification went with the run"
    discard_run || fail "the run was not discarded"
  else fail "the run with a link did not start"; shot 63-link-run-stopped; fi
  flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: stop-link" "    timeout: 30000" "- tapOn:" "    id: stop-link" >/dev/null
  check "Stop sharing says the link is closed" see "Your emergency link is closed.*" 20000
  shot 64-link-closed
  [ "$(link_row | tr -d ' \r\n')" = "[]" ] && pass "nothing about the link is left on the server" || fail "the link is still on the server: $(link_row)"
  sleep 3; notes 'after Stop'; [ -s notes.txt ] || fail "the notifications could not be read"
  shows 'You are sharing where you are' && fail "the sharing notification is still there after Stop" || pass "the sharing notification goes with Stop"
  tap "OK" >/dev/null # "Your emergency link is closed" stays on top of every screen until OK
else fail "no button for the emergency link"; shot 61-link-stopped; fi

# ---- 4. Coach after six months and gamification (2026-12-21-11 §7, §9)
if flow "- openLink: runlime://coach" "- extendedWaitUntil:" "    visible: \"Before you use Coach\"" "    timeout: 30000"; then
  flow "- tapOn:" "    id: coach-caveat-tick" "- tapOn: Continue" "- extendedWaitUntil:" "    visible: \"Your Coach plan\"" "    timeout: 20000" "- tapOn: \"Start running\"" "- tapOn: \"I can run for 1 minute\"" >/dev/null
  for q in heart faint limit pregnant joint medication; do tap_id "coach-ready-$q-no" >/dev/null; done
  flow "- scrollUntilVisible:" "    element:" "      text: \"Make my plan\"" "    direction: DOWN" "    timeout: 20000" "- tapOn: \"Make my plan\"" >/dev/null
  check "Coach plan made" see_id coach-plan 25000
  for s in whats-next:53 journey:54; do
    id=${s%%:*}
    if flow "- openLink: runlime://$id" "- extendedWaitUntil:" "    visible:" "      id: $id" "    timeout: 20000"; then pass "$id opens"; both "${s##*:}-$id"; else fail "$id did not open"; shot "${s##*:}-stopped"; fi
  done
  check "monthly challenge joined" tap_id challenge-join; sleep 2
  tap_id milestones-on >/dev/null; sleep 2; shot 55-challenge-joined
  # Focus programmes open after 6 months on Coach (Journey.test.tsx covers the open state); a new runner sees the lock.
  if flow "- openLink: runlime://library" "- extendedWaitUntil:" "    visible: \".*more sessions unlock after 6 months on Coach.*\"" "    timeout: 30000"; then pass "long-term sessions are locked for a new runner"; both 56-library; else fail "no 6-month lock in the library"; shot 56-stopped; fi
  # Scenario S05: spoken cues ask other audio to lower its volume (never to stop) and give the audio back afterwards.
  if flow "- openLink: runlime://library" "- scrollUntilVisible:" "    element:" "      id: library-open-strength" "    direction: DOWN" "    timeout: 60000" "- tapOn:" "    id: library-open-strength" "- scrollUntilVisible:" "    element:" "      id: library-start-whole-body" "    direction: DOWN" "    speed: 80" "    timeout: 120000" "- tapOn:" "    id: library-start-whole-body" "- extendedWaitUntil:" "    visible:" "      id: timer-start" "    timeout: 20000" "- tapOn:" "    id: timer-start"; then
    sleep 15
    adb shell dumpsys audio 2>/dev/null | grep -a -i "$APP" | grep -a -i focus | tail -12 > focus.txt; echo "--- audio focus"; cat focus.txt
    adb logcat -d -s RunLimeVoice:* 2>/dev/null | tail -8
    grep -a -q 'requestAudioFocus.*req=3' focus.txt && pass "a spoken cue only lowers other audio (may duck)" || fail "no 'may duck' audio focus request seen"
    flow "- tapOn:" "    id: timer-stop" "- tapOn: \"Stop\"" >/dev/null; sleep 6
    # Who holds the audio now (Android 14 does not log the hand-back, so the log cannot be used).
    adb shell dumpsys audio 2>/dev/null | tr -d '\r' | sed -n '/Audio Focus stack entries/,/^ *$/p' > stack.txt; echo "--- focus holders"; head -12 stack.txt
    [ -s stack.txt ] && ! grep -a -q "$APP" stack.txt && pass "the audio goes back to music afterwards" || fail "audio focus was not given back"
  else fail "circuit timer did not start"; shot 60-timer-stopped; fi
else
  fail "Coach did not open"; shot 53-coach-stopped
fi

echo "--- RunLimeEmergency log"; adb logcat -d 2>/dev/null | grep -a -E 'RunLimeEmergency|AndroidRuntime|EmergencyActivity' | tail -30 || true
for f in "$M"-*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
