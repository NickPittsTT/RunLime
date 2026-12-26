#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-offline). B12-3 (owner, 26 Dec 2026): someone who is signed in and
# has finished setting up can always open RunLime. In airplane mode: opened from closed, a walk started, RunLime closed, opened,
# saved, the connection back, uploaded. Then an expired sign-in, and a phone with no kept profile. Sample person, own database.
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
service() { [ -n "$(adb shell pidof $APP | tr -d '\r')" ] && adb shell dumpsys activity services $APP 2>/dev/null | tr -d '\r' | grep -a -A25 'LocationTaskService' | grep -a -q 'isForeground=true'; }
pid() { adb shell pidof $APP | tr -d '\r'; }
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


sql() { docker exec -i "$(docker ps -qf name=supabase_db | head -1)" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -tAq; }
WHO="(select id from auth.users where email = '$UI_EMAIL')"
walks() { echo "select count(*) from public.runs where user_id = $WHO and activity_type = 'walk'" | sql; }
plane() { adb shell cmd connectivity airplane-mode "$1"; sleep 4; }
reopen() { adb shell am start -n $APP/.MainActivity >/dev/null 2>&1; }
closed() { adb shell am force-stop $APP; sleep 2; reopen; }
no_setup() { ! grep -a -q -i -E 'date of birth|Finish setting up|Sign in|Email me a code' u.xml; }
night() { adb shell cmd uimode night "$1" >/dev/null; sleep 3; }

adb shell am force-stop $APP; reopen; check "Home with a connection" see "Open menu" 60000; sleep 8
say "INFO  $M: walks on the server before: $(walks)"

# ---- 1. No connection, opened from closed
plane enable; closed
check "no connection, opened from closed: Home" see "Open menu" 15000; shot 01-home-offline; check "no setup question and no sign-in screen" no_setup
flow "- openLink: runlime://emergency"; check "Emergency opens" see_id emergency-screen; check "with 811" see ".*811.*"; shot 02-emergency-offline
adb shell am force-stop $APP; reopen; see "Open menu" 15000
flow "- openLink: runlime://coach"; sleep 4; shot 03-coach-offline; check "Coach opens" see "Coach"; check "and nothing asks for a connection first" no_setup

# ---- 2. A walk, closed while it records, opened again, saved
flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 40000" "- tapOn: \"Walk\"" "- tapOn: \"Start\""
check "the walk starts" see "Recording continues with the screen locked.*" 60000; walk 0 8; shot 04-walk
adb shell input keyevent KEYCODE_HOME; sleep 2; p=$(pid); adb shell "su 0 kill -9 $p"; sleep 1
adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3; adb shell input swipe 540 1300 540 150 200; sleep 3; adb shell input keyevent KEYCODE_HOME
walk 9 16; reopen
check "closed and opened: the walk is there and still recording" see "Recording continues with the screen locked.*" 40000; walk 17 20; shot 05-walk-reopened
screen; check "no setup question and no sign-in screen" no_setup
edge_tap Stop; edge_tap "Stop walk"; sleep 4; shot 06-walk-stopped; check "stopped" grep -a -q "Save walk" u.xml # below the map, so read from the page
edge_tap "Save walk"; check "saved on this phone" see "Saved on this phone.*" 30000; shot 07-walk-saved
[ "$(walks)" = 0 ] && pass "nothing is on the server yet" || fail "a walk is on the server already: $(walks)"

# ---- 3. The connection comes back, RunLime stays open
echo "update public.profiles set display_name = 'Ana New (sample)' where id = $WHO" | sql
plane disable; n=0; while [ $n -lt 180 ] && [ "$(walks)" != 1 ]; do sleep 5; n=$((n + 5)); done
[ "$(walks)" = 1 ] && pass "the connection is back: the walk is on the server after about $n s, once" || fail "the walk is not on the server ($(walks)) after $n s"
say "INFO  $M: metres on the server: $(echo "select distance_m from public.runs where user_id = $WHO and activity_type = 'walk'" | sql)"
sleep 30; flow "- openLink: runlime://profile"; check "the newest profile came by itself" see ".*Ana New.*" 20000; shot 08-profile-new

# ---- 4. The sign-in expired while there is no connection
plane enable; adb shell am force-stop $APP; adb shell settings put global auto_time 0
adb shell "su 0 date @$(( $(adb shell date +%s | tr -d '\r') + 18000 ))" >/dev/null; closed
check "5 hours later, sign-in expired, no connection: Home" see "Open menu" 20000; sleep 45; shot 09-expired; check "still no setup question and no sign-in screen" no_setup
check "Home is still there" see "Open menu"
adb shell settings put global auto_time 1; adb shell "su 0 date @$(date +%s)" >/dev/null
plane disable; closed; check "with a connection again: Home" see "Open menu" 60000

# ---- 5. Nothing kept on the phone yet: the first opening after the update from build 12
plane enable; adb shell am force-stop $APP; F=/data/data/$APP/shared_prefs/SecureStore.xml
say "INFO  $M: kept profile entries: $(adb shell "su 0 grep -c runlime.profile $F" | tr -d '\r'); a readable name in the store: $(adb shell "su 0 grep -c 'Ana New' $F" | tr -d '\r')"
adb shell "su 0 sh -c 'grep -v runlime.profile $F > /data/local/tmp/s.xml; cat /data/local/tmp/s.xml > $F; rm /data/local/tmp/s.xml'"; reopen
check "nothing kept: RunLime can't be reached" see "RunLime can.t be reached" 40000; shot 10-unreachable-light; check "not the date of birth" no_setup
for x in "Ambulance.*" "Police.*" "Fire.*"; do check "$x is there" see "$x"; done
night yes; shot 10-unreachable-dark; night no
adb shell settings put system font_scale 2.0; see "RunLime can.t be reached" 30000; shot 10-unreachable-large
check "large text: the last number can be reached" flow "- scrollUntilVisible:" "    element: \"Fire.*\"" "    direction: DOWN" "    timeout: 30000"; adb shell settings put system font_scale 1.0; sleep 4
plane disable; check "the connection is back: Home by itself" see "Open menu" 90000; shot 11-home-again
exit $status
