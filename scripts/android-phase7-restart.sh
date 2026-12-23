#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-restart). Owner's walk of 23 Dec 2026 (T-4; message
# 2026-12-23-05): the phone ends RunLime's process during a run (not a force stop), RunLime is swiped away, positions go on
# arriving, RunLime is opened, the phone is locked. Expected: the run card with moving time is back by itself, and the
# Emergency card never stands alone. Then the same with an emergency link and no run. Synthetic data on the runner's own
# database only.
#   $1 = a14 | a16
set -u
M="${1:-a14}"; APP=tt.runlime.app.dev
mkdir -p /tmp/ui && cd /tmp/ui
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $M: $1"; }
fail() { say "FAIL  $M: $1"; status=1; }
check() { if "${@:2}"; then pass "$1"; else fail "$1"; fi; }
screen() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > /tmp/ui/u.xml; }
shot() { adb exec-out screencap -p > "$M-$1.png" || true; screen; echo "--- screen text $M-$1"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sort -u | head -45; }
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml >maestro.log 2>&1 || { tail -12 maestro.log; return 1; }; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-20000}"; }
see_id() { flow "- extendedWaitUntil:" "    visible:" "      id: $1" "    timeout: ${2:-20000}"; }
tap() { flow "- tapOn: \"$1\""; }
notes() { adb shell dumpsys notification --noredact 2>/dev/null | tr -d '\r' | sed -n '/Notification List:/,/^  [^ ]/p' > notes.txt; echo "--- RunLime notifications: $1"; grep -a -E "NotificationRecord\(.*pkg=$APP|android.title=" notes.txt | cut -c1-160; }
shows() { grep -a -q "android.title=.*$1" notes.txt; }
service() { adb shell dumpsys activity services $APP 2>/dev/null | tr -d '\r' | grep -a -A25 'LocationTaskService' | grep -a -q 'isForeground=true'; }
# Notifications are recognised by their title. The Emergency card may only stand beside the card of a run that is being recorded.
alone() { shows '(Emergency)' && ! shows 'RunLime is recording your run' && ! shows 'You are sharing where you are'; }
state() { notes "$1"; say "INFO  $M: $1: process $(adb shell pidof $APP | tr -d '\r' | grep . || echo none), service in front: $(service && echo yes || echo no), emergency card: $(shows '(Emergency)' && echo yes || echo no)"; }
# What HyperOS did: the process ends without a force stop; then the app is swiped away in recent apps.
end_app() {
  adb shell input keyevent KEYCODE_HOME; sleep 2
  local p; p=$(adb shell pidof $APP | tr -d '\r')
  adb shell "su 0 kill -9 $p"; sleep 1
  state "process ended (was $p)"
  adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3; adb shell input swipe 540 1300 540 150 200; sleep 3; adb shell input keyevent KEYCODE_HOME
}
# With a PIN: without one the emulator has no lock screen at all.
locked() { adb shell dumpsys activity activities 2>/dev/null | grep -a -q -i 'KeyguardShowing=true'; }
lock() {
  adb shell input keyevent KEYCODE_HOME; adb shell locksettings set-pin 1234 >/dev/null
  adb shell input keyevent KEYCODE_SLEEP; sleep 12; adb shell input keyevent KEYCODE_WAKEUP; sleep 4
  check "$1: the phone is locked" locked
}
unlock() {
  adb shell wm dismiss-keyguard; sleep 2; adb shell input text 1234; adb shell input keyevent KEYCODE_ENTER; sleep 3
  adb shell locksettings clear --old 1234 >/dev/null
}
km() { grep -a -oE 'text="[0-9.]+ km"' u.xml | head -1 | grep -oE '[0-9.]+'; }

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

if ! maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP"; then fail "sign-in stopped"; shot 70-signin-stopped; fi
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $APP android.permission.$p >/dev/null 2>&1 || true; done

# ---- 1. During a run
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 40000" "- tapOn: \"Start\"" >/dev/null
if see "Recording continues with the screen locked.*" 60000; then
  walk 0 10; state "run recording"
  service && shows 'RunLime is recording your run' && pass "run: the service and its card are there before" || fail "run: no service or card before the process ended"
  end_app
  walk 11 30 # about a minute
  state "run, a minute later"
  alone && fail "run: the Emergency card stands alone while nothing is recorded" || pass "run: the Emergency card does not stand alone"
  adb logcat -d 2>/dev/null | grep -a -E 'LocationTaskConsumer|RunLimeEmergency|RunLimeLock' | tail -15
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 12
  walk 31 36
  # From here positions keep coming, as on a real phone; without them the run counts as stopped after 30 s.
  (while :; do for j in 37 38; do walk $j $j; done; done) & feed=$!
  shot 71-run-reopened; state "run, opened again"
  service && pass "run: the recording service is back by itself" || fail "run: the recording service did not come back"
  shows 'RunLime is recording your run' && pass "run: its card is back by itself" || fail "run: its card did not come back"
  shows '(Emergency)' && pass "run: with the Emergency card beside it" || fail "run: no Emergency card beside it"
  grep -a -q 'You have an unfinished run' u.xml && fail "run: it asks instead of going on" || pass "run: it goes on without a question"
  # Android 14 may go on recording by itself; otherwise the missing minute must be said (about 0.5 km were walked).
  said=no; grep -a -q 'No position for' u.xml && said=yes
  say "INFO  $M: run, opened again: $(km) km, missing time said: $said"
  if [ $said = yes ] || awk -v k="$(km)" 'BEGIN{exit !(k >= 0.35)}'; then pass "run: the minute is recorded, or said to be missing"; else fail "run: a minute is gone without a word"; fi
  grep -a -q 'recording notification is missing' u.xml && fail "run: it says the notification is missing" || pass "run: no missing-notification notice"
  lock run; shot 72-run-locked
  grep -a -qE 'text="[0-9:]+ · [0-9.]+ km' u.xml && pass "run: moving time and distance on the lock screen" || fail "run: no moving time on the lock screen"
  unlock; adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 3; flow "- openLink: runlime://run" >/dev/null
  shot 73-run-unlocked
  tap "Stop" >/dev/null; tap "Stop run" >/dev/null
  check "run: Stop shows the summary" see "Run finished" 20000
  kill $feed 2>/dev/null
  [ $said = no ] || check "run: the summary says how long there was no position" see "No position for .*Distance may be too short.*" 10000
  shot 74-run-summary
  check "run: discarded" discard_run
  sleep 3; state "after Stop"
  shows '(Emergency)' && fail "run: the Emergency card is still there after Stop" || pass "run: the Emergency card goes with Stop"
else fail "the run did not start"; shot 70-run-not-started; fi

# ---- 2. An emergency link without a run
flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: emergency-screen" "    timeout: 30000" >/dev/null
at 10.6560 -61.5170
if flow "- scrollUntilVisible:" "    element:" "      text: \"Start an emergency link\"" "    direction: DOWN" "    timeout: 25000" "    centerElement: true" "- tapOn: \"Start an emergency link\""; then
  sleep 8; adb shell input keyevent KEYCODE_BACK; sleep 2
  for i in 1 2 3 4; do at 10.6561 -61.5170; sleep 3; done
  state "link on"
  service && shows 'You are sharing where you are' && pass "link: the service and its card are there before" || fail "link: no service or card before the process ended"
  end_app
  for i in $(seq 1 15); do at 10.6562 -61.5170; sleep 3; done
  state "link, a minute later"
  alone && fail "link: the Emergency card stands alone while nothing is shared" || pass "link: the Emergency card does not stand alone"
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 12
  for i in $(seq 1 6); do at 10.6564 -61.5170; sleep 3; done
  shot 75-link-reopened; state "link, opened again"
  service && pass "link: its service is back by itself" || fail "link: its service did not come back"
  lock link; shot 76-link-locked
  grep -a -q 'You are sharing where you are' u.xml && pass "link: its card is on the lock screen" || fail "link: its card is not on the lock screen"
  unlock
  flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: stop-link" "    timeout: 30000" "- tapOn:" "    id: stop-link" >/dev/null
  check "link: Stop sharing closes it" see "Your emergency link is closed.*" 20000
  sleep 3; state "link stopped"
  shows 'You are sharing where you are' && fail "link: its card is still there after Stop" || pass "link: its card goes with Stop"
else fail "no button for the emergency link"; shot 75-link-stopped; fi

for f in "$M"-*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
