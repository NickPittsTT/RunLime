#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-restart). Owner's walk of 23 Dec 2026 (T-4; message
# 2026-12-23-05): the phone ends RunLime's process during a run (not a force stop), RunLime is swiped away, positions go on
# arriving, RunLime is opened, the phone is locked. Expected: the run card with moving time is back by itself, and the
# Emergency card does not stay alone. Then the same with an emergency link and no run. Synthetic data on the runner's own
# database only.
#   $1 = a14 | a16
set -u
M="${1:-a14}"; APP=tt.runlime.app.dev
mkdir -p /tmp/ui && cd /tmp/ui
exec > >(tee -a "/tmp/ui/log-$M.txt") 2>&1 # also an artifact, readable while the next Android version still runs
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $M: $1"; }
fail() { say "FAIL  $M: $1"; status=1; }
check() { if "${@:2}"; then pass "$1"; else fail "$1"; fi; }
# The text on the screen. uiautomator refuses while the screen keeps moving (a map that follows new positions), so: never a
# screen from before, several tries, and an empty one is said (run 51400668869 judged an empty screen).
screen() {
  local i
  for i in 1 2 3 4; do
    adb shell rm -f /sdcard/u.xml; adb shell uiautomator dump /sdcard/u.xml > dump.log 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > /tmp/ui/u.xml
    grep -a -q '<node' u.xml && return 0
    sleep 2
  done
  say "INFO  $M: the screen could not be read: $(tr -d '\r' < dump.log | tail -1)"; : > u.xml; return 1
}
shot() { adb exec-out screencap -p > "$M-$1.png" || true; screen; echo "--- screen text $M-$1"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sort -u | head -45; }
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml >maestro.log 2>&1 || { tail -12 maestro.log; return 1; }; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-20000}"; }
see_id() { flow "- extendedWaitUntil:" "    visible:" "      id: $1" "    timeout: ${2:-20000}"; }
tap() { flow "- tapOn: \"$1\""; }
notes() { adb shell dumpsys notification --noredact 2>/dev/null | tr -d '\r' | sed -n '/Notification List:/,/^  [^ ]/p' > notes.txt; echo "--- RunLime notifications: $1"; grep -a -E "NotificationRecord\(.*pkg=$APP|android.title=" notes.txt | cut -c1-160; }
shows() { grep -a -q "android.title=.*$1" notes.txt; }
# A process must be there too: Android lists a service it still means to restart as if it were in front.
service() { [ -n "$(adb shell pidof $APP | tr -d '\r')" ] && adb shell dumpsys activity services $APP 2>/dev/null | tr -d '\r' | grep -a -A25 'LocationTaskService' | grep -a -q 'isForeground=true'; }
# Notifications are recognised by their title. The Emergency card may only stand beside the card of a run that is being recorded.
alone() { shows '(Emergency)' && ! shows 'RunLime is recording your run' && ! shows 'You are sharing where you are'; }
state() { notes "$1"; say "INFO  $M: $1: process $(adb shell pidof $APP | tr -d '\r' | grep . || echo none), service in front: $(service && echo yes || echo no), emergency card: $(shows '(Emergency)' && echo yes || echo no)"; }
# By package and number, both read from the same list: 811 = Emergency card, 812 = "Your phone closed RunLime".
has() { grep -a -q -E "NotificationRecord\(.*pkg=$APP .*id=$1 " notes.txt; }
swapped() { shows 'Your phone closed RunLime' && has 812 && ! has 811; }
# The alarm that is set now, not the cancelled ones Android also lists. "1m2s3ms" becomes seconds.
alarm() { adb shell dumpsys alarm | tr -d '\r' | grep -a -A3 -E '^ *tag=.*RunLimeCardAlarm' | head -4; }
secs() { alarm | grep -oE "(^| )$1=[^ ]+" | head -1 | cut -d= -f2 | awk '{n=/^-/?-1:1; s=$0; gsub(/[+-]/,"",s); t=0; while (match(s,/^[0-9]+(ms|h|m|s|d)/)) {p=substr(s,1,RLENGTH); s=substr(s,RLENGTH+1); v=p+0; u=p; gsub(/[0-9]/,"",u); t+=v*(u=="d"?86400:u=="h"?3600:u=="m"?60:u=="s"?1:0)} print n*t}'; }
pid() { adb shell pidof $APP | tr -d '\r'; }
# Processes Android calls bad (ended after errors too often) get no alarm until the app is opened again.
bad() { adb shell dumpsys activity processes | tr -d '\r' | grep -a -i -A6 'bad processes' | grep -a -q "$APP"; }
# RunLime open again and all well: a process that lasts, the service in front, both cards, and the alarm of an awake phone (5 minutes).
# The 75 s of asleep() are only half a sleep: the rest of the emulator stays awake, takes RunLime for hung and asks "RunLime isn't
# responding: Close app / Wait". Home on that box means Close app (runs 51476165500, 51489920945 and 51503054251: ended in the second
# Home was pressed; twice on Android 14, which then held back the alarm). A phone that really sleeps asks nothing. So: tap Wait, and
# press Home only when the box is gone. A crash of RunLime itself is a fault.
hung() { adb shell dumpsys window windows 2>/dev/null | tr -d '\r' | grep -a -q "Application Not Responding: $APP"; }
tap_wait() { # $1 = run | link
  local i b
  for i in 1 2 3; do
    hung || return 0
    adb shell uiautomator dump /sdcard/w.xml >/dev/null 2>&1
    b=$(adb shell cat /sdcard/w.xml 2>/dev/null | tr '>' '\n' | grep -a -E 'resource-id="android:id/aerr_wait"|text="Wait"' | grep -oE 'bounds="[^"]+"' | head -1 | grep -oE '[0-9]+' | tr '\n' ' ')
    say "INFO  $M: $1: Android asks whether to close RunLime after the 75 s; tapping Wait at ${b:-an unknown place}"
    if [ -n "$b" ]; then set -- "$1" $b; adb shell input tap $(( ($2 + $4) / 2 )) $(( ($3 + $5) / 2 )); else flow '- tapOn: "Wait"' >/dev/null; fi
    sleep 3
  done
  ! hung
}
ready() { # $1 = run | link, $2 = title of its card
  local i w p ok=no; p=$(pid); adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1
  for i in $(seq 1 6); do sleep 5; tap_wait "$1"; [ "$(pid)" = "$p" ] || break; done
  if [ "$(pid)" != "$p" ]; then
    adb shell dumpsys activity exit-info $APP | tr -d '\r' | grep -a -m1 'reason=' > exit.txt
    say "INFO  $M: $1: Android ended the process after the 75 s: $(grep -oE 'reason=[0-9]+ \([^)]*\)( subreason=[0-9]+ \([^)]*\))?' exit.txt)"
    grep -q 'CRASH' exit.txt && fail "$1: RunLime crashed after the sleep"
    sleep 5; adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1
  fi
  sleep 10; tap_wait "$1" || fail "$1: the box \"RunLime isn't responding\" does not close"
  adb shell input keyevent KEYCODE_HOME
  for i in $(seq 1 12); do
    p=$(pid); sleep 5; notes "$1, ready?" >/dev/null; w=$(secs whenElapsed)
    [ -n "$p" ] && service && has 811 && shows "$2" && [ -n "$w" ] && [ "$w" -gt 0 ] && [ "$w" -le 300 ] && ! bad && sleep 10 && [ "$(pid)" = "$p" ] && { ok=yes; break; }
  done
  state "$1, before the process ends"; echo "    alarm in ${w:-none} s, held back by Android: $(bad && echo yes || echo no)"
  [ $ok = yes ] && pass "$1: all well before the process ends, the alarm within 5 minutes" || fail "$1: not all well before the process ends, so the next checks mean little"
}
# What HyperOS did: the process ends without a force stop; then the app is swiped away in recent apps.
end_app() {
  adb shell input keyevent KEYCODE_HOME; sleep 2
  local p; p=$(adb shell pidof $APP | tr -d '\r')
  [ -n "$p" ] || fail "no process was there to end"
  adb shell "su 0 kill -9 $p"; sleep 1
  state "process ended (was $p)"
  adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3; adb shell input swipe 540 1300 540 150 200; sleep 3; adb shell input keyevent KEYCODE_HOME
}
# BR-5: in deep sleep an app's own timers stand still while Android's clock goes on. An emulator never sleeps, so the process is
# stopped for 75 s: the same for its timers. The recording is fine, so both cards must still be there.
asleep() { # $1 = run | link, $2 = title of its card
  local p; adb shell input keyevent KEYCODE_HOME; sleep 2; p=$(adb shell pidof $APP | tr -d '\r')
  adb shell "su 0 kill -STOP $p"; sleep 75; state "$1, 75 s asleep"; adb shell "su 0 kill -CONT $p"; sleep 2
  [ "$(adb shell pidof $APP | tr -d '\r')" = "$p" ] || say "INFO  $M: $1: the process did not live through the sleep"
  shows '(Emergency)' && shows "$2" && pass "$1: both cards stay while the phone sleeps" || fail "$1: a card left while the phone slept"
  # The alarm that keeps the card in sleep, rung by hand while the recording is fine: it renews the card and says nothing.
  adb logcat -c; adb shell "su 0 am broadcast -n $APP/expo.modules.location.services.RunLimeCardAlarm" >/dev/null 2>&1; sleep 3; notes "$1, alarm"
  adb logcat -d 2>/dev/null | grep -a -q 'RunLimeEmergency.*kept by the alarm' && shows '(Emergency)' && shows "$2" && ! shows 'Your phone closed RunLime' \
    && pass "$1: the alarm keeps the Emergency card" || fail "$1: the alarm does not keep the Emergency card"
  # In sleep nothing else renews it, so a ring asks for the next one in 10 minutes (Android may take up to 17.5).
  local w; w=$(secs whenElapsed); [ -n "$w" ] && [ "$w" -gt 0 ] && [ "$w" -le 600 ] && pass "$1: and the alarm is set again ($w s)" || fail "$1: no alarm after the ring (${w:-none})"
}
# T-4 with BR-5: nothing runs any more, Android does not start it again, no position comes and nobody opens RunLime. The
# Emergency card may stay some minutes; then the notice must take its place, also with the phone in deep sleep (Doze).
drop() { # ends the process and drops the service Android would start again
  local i p
  for i in 1 2 3 4 5; do
    p=$(adb shell pidof $APP | tr -d '\r'); [ -z "$p" ] && [ $i -gt 1 ] && break
    adb shell "su 0 kill -9 $p; su 0 am stopservice -n $APP/expo.modules.location.services.LocationTaskService" >/dev/null 2>&1; sleep 3
  done
}
replaced() { # $1 = run | link
  local t0 now left ok=no late=no; adb shell input keyevent KEYCODE_HOME; sleep 2; drop; state "$1, nothing left"
  echo "    alarm set:"; alarm; left=$(secs maxWhenElapsed)
  if swapped; then say "INFO  $M: $1: the notice was there before the wait, so the alarm is not what brought it"
  elif has 811 && [ -n "$left" ] && [ "$left" -gt 0 ] && [ "$left" -le 530 ]; then pass "$1: only the Emergency card is left, and Android must ring within $left s"
  else fail "$1: the case was not reached (Emergency card $(has 811 && echo yes || echo no), alarm at most ${left:-none} s away)"; fi
  bad && fail "$1: Android holds back RunLime's alarm after errors, so this check means nothing"
  adb shell dumpsys battery unplug; adb shell input keyevent KEYCODE_SLEEP; sleep 2
  echo "    deep sleep: $(adb shell dumpsys deviceidle force-idle | tr -d '\r')"
  t0=$(date +%s)
  while now=$(( $(date +%s) - t0 )); [ $now -lt 720 ]; do sleep 10; notes "$1, waiting" >/dev/null; swapped && { ok=yes; break; }; done
  now=$(( $(date +%s) - t0 ))
  if [ $ok = no ]; then # a miss stays a miss; go on looking only to learn why
    echo "    after $now s:"; alarm; left=$(secs maxWhenElapsed); left=$(( ${left:-0} > 0 ? left + 90 : 0 )); [ $left -gt 600 ] && left=600
    while [ $(( $(date +%s) - t0 )) -lt $(( now + left )) ]; do sleep 10; notes "$1, late" >/dev/null; swapped && { late=yes; break; }; done
    say "INFO  $M: $1: looked for $(( $(date +%s) - t0 )) s in all; notice at last: $late"
  fi
  echo "    still: $(adb shell dumpsys deviceidle get deep | tr -d '\r')"
  adb logcat -d 2>/dev/null | grep -a -E "RunLimeEmergency|LocationTaskConsumer|ActivityManager.*$APP" | tail -15
  [ $ok = yes ] && pass "$1: nothing left, phone in deep sleep: the notice took the card's place after about $now s" || fail "$1: nothing left, phone in deep sleep: no notice within 12 minutes"
  sleep 20; notes "$1, 20 s later"; swapped && pass "$1: and stays" || fail "$1: the notice does not stay, or the Emergency card is back"
  adb shell dumpsys deviceidle unforce >/dev/null; adb shell dumpsys battery reset; adb shell input keyevent KEYCODE_WAKEUP; sleep 3
  notes "$1, awake"; swapped && pass "$1: also when the phone is awake again" || fail "$1: gone or changed when the phone woke"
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

sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log; return "${PIPESTATUS[0]}"; }
# Once more only when the emulator itself was not there (run 51439793627: "device offline"), never when the app failed.
if ! sign_in && ! { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; }; then fail "sign-in stopped"; shot 70-signin-stopped; fi
for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION POST_NOTIFICATIONS; do adb shell pm grant $APP android.permission.$p >/dev/null 2>&1 || true; done

# ---- 1. During a run
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 40000" "- tapOn: \"Start\"" >/dev/null
if see "Recording continues with the screen locked.*" 60000; then
  walk 0 10; state "run recording"
  service && shows 'RunLime is recording your run' && pass "run: the service and its card are there before" || fail "run: no service or card before the process ended"
  asleep run 'RunLime is recording your run'
  ready run 'RunLime is recording your run'
  end_app
  walk 11 30 # about a minute
  state "run, a minute later"
  adb logcat -d 2>/dev/null | grep -a -E 'LocationTaskConsumer|RunLimeEmergency|RunLimeLock' | tail -15
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 12
  walk 31 36
  shot 71-run-reopened
  grep -a -q 'text="Distance"' u.xml && pass "run: the run screen was read" || fail "run: the run screen could not be read, so the checks on it mean nothing"
  # From here positions keep coming, as on a real phone; without them the run counts as stopped after 30 s.
  (while :; do for j in 37 38; do walk $j $j; done; done) & feed=$!
  state "run, opened again"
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
  adb exec-out screencap -p > "$M-73-run-unlocked.png" || true
  tap "Stop" >/dev/null; tap "Stop run" >/dev/null
  check "run: Stop shows the summary" see "Run finished" 20000
  kill $feed 2>/dev/null
  [ $said = no ] || check "run: the summary says how long there was no position" see "No position for .*Distance may be too short.*" 10000
  shot 74-run-summary
  check "run: discarded" discard_run
  sleep 3; state "after Stop"
  shows '(Emergency)' && fail "run: the Emergency card is still there after Stop" || pass "run: the Emergency card goes with Stop"
else fail "the run did not start"; shot 70-run-not-started; fi

# ---- 1b. The owner's phone (message 2026-12-23-06, item 5): positions still arrive, Android starts RunLime's process again for
# them but not its service, and nobody opens RunLime. The emulator does not do this by itself, so the script does the phone's part:
# it ends the process, drops the service Android would restart, and sends positions through the door Android uses for them.
position() {
  local key; key=$(adb shell "su 0 cat /data/data/$APP/shared_prefs/TaskManagerModule.xml" 2>/dev/null | tr -d '\r' | grep -a 'runlime-run-tracker' | grep -oE 'name="[^"]+"' | head -1 | cut -d'"' -f2)
  adb shell "su 0 am broadcast -a expo.modules.taskManager.TaskBroadcastReceiver -n $APP/expo.modules.taskManager.TaskBroadcastReceiver -d '?appId=$key&taskName=runlime-run-tracker'" 2>&1 | tail -1
}
silent() { # $1 = run | link, $2 = first screenshot number, $3 = title of its card
  local i
  adb shell input keyevent KEYCODE_HOME; sleep 2
  drop; state "$1, service dropped"; adb logcat -c
  for i in 1 2 3 4; do position; sleep 4; done
  # Longer than the Emergency card's old time limit of 60 s: it must not take the notice along (run 51426116903, Android 14).
  sleep 45
  state "$1, positions without the service"
  adb logcat -d 2>/dev/null | grep -a -E 'TaskService|LocationTaskConsumer|RunLimeEmergency' | tail -8
  adb logcat -d 2>/dev/null | grep -a -q "Handling intent with task name 'runlime-run-tracker'" && [ -n "$(adb shell pidof $APP | tr -d '\r')" ] && ! service \
    && pass "$1, silent: positions started RunLime again, without its service" || fail "$1, silent: the phone's case was not reached"
  shows 'Your phone closed RunLime' && pass "$1, silent: it says that the phone closed RunLime" || fail "$1, silent: nothing says that the phone closed RunLime"
  has 811 && fail "$1, silent: the Emergency card is still there" || pass "$1, silent: no Emergency card alone"
  lock "$1, silent"; shot "$2-$1-silent-locked"
  grep -a -q 'Your phone closed RunLime' u.xml && pass "$1, silent: and on the lock screen" || fail "$1, silent: not on the lock screen"
  unlock; adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 14
  state "$1, silent, opened"
  service && shows "$3" && shows '(Emergency)' && pass "$1, silent: opening RunLime brings the service and both cards back" || fail "$1, silent: service or card not back after opening"
  shows 'Your phone closed RunLime' && fail "$1, silent: the notice is still there" || pass "$1, silent: and the notice goes"
}
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 40000" "- tapOn: \"Start\"" >/dev/null
if see "Recording continues with the screen locked.*" 60000; then
  walk 0 6; silent run 77 'RunLime is recording your run'
  # No new positions here on purpose: the notice about the gap is on, and Stop must still be in reach.
  flow "- openLink: runlime://run" >/dev/null; sleep 3; shot 79-run-silent-reopened
  check "run, silent: Stop is in reach under the notice" tap "Stop"
  shot 79-run-silent-asked; check "run, silent: and Stop run too" tap "Stop run"
  check "run, silent: Stop shows the summary" see "Run finished" 20000
  check "run, silent: discarded" discard_run
else fail "the second run did not start"; shot 77-run-not-started; fi

# ---- 2. An emergency link without a run
flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: emergency-screen" "    timeout: 30000" >/dev/null
at 10.6560 -61.5170
if flow "- scrollUntilVisible:" "    element:" "      text: \"Start an emergency link\"" "    direction: DOWN" "    timeout: 25000" "    centerElement: true" "- tapOn: \"Start an emergency link\""; then
  sleep 8; adb shell input keyevent KEYCODE_BACK; sleep 2
  for i in 1 2 3 4; do at 10.6561 -61.5170; sleep 3; done
  state "link on"
  service && shows 'You are sharing where you are' && pass "link: the service and its card are there before" || fail "link: no service or card before the process ended"
  asleep link 'You are sharing where you are'
  ready link 'You are sharing where you are'
  end_app
  for i in $(seq 1 15); do at 10.6562 -61.5170; sleep 3; done
  state "link, a minute later"
  # Android 14 starts the service again by itself, also with the words of the run before it (seen in run 51435612868).
  shows 'RunLime is recording your run' && fail "link: the card speaks of a run while only the link is on" || pass "link: the card does not speak of a run"
  replaced link
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 12
  for i in $(seq 1 6); do at 10.6564 -61.5170; sleep 3; done
  shot 75-link-reopened; state "link, opened again"
  service && pass "link: its service is back by itself" || fail "link: its service did not come back"
  lock link; shot 76-link-locked
  grep -a -q 'You are sharing where you are' u.xml && pass "link: its card is on the lock screen" || fail "link: its card is not on the lock screen"
  unlock
  silent link 78 'You are sharing where you are'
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
