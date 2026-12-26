#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: old-app) with an earlier Expo build and the live staging server:
# does the app that people have now still work after a deploy? Sign-in, calendar, notices, emergency link.
# Throwaway account only; no race is made and nobody else gets a notice.
set -u
APP=tt.runlime.app.dev
mkdir -p /tmp/ui && cd /tmp/ui
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $1"; }
fail() { say "FAIL  $1"; status=1; shot "00-failed-$((++n))"; }
n=0
screen() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > u.xml; }
shot() { adb exec-out screencap -p > "$1.png" || true; screen; echo "--- screen text $1"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sed -E 's/[0-9a-f]{64}/…/g' | sort -u | head -45; }
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml > maestro.log 2>&1 || { tail -8 maestro.log; return 1; }; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-30000}"; }
# The page as a browser without RunLime gets it (its script reads the server).
web() { google-chrome --headless=new --no-sandbox --disable-gpu --virtual-time-budget=12000 --dump-dom "$1" > page.html 2>/dev/null || true; }
page_text() { echo "--- web page"; sed 's/<script[^>]*>[^<]*//g; s/<[^>]*>/\n/g' page.html | grep -v '^ *$' | grep -A8 -iE 'where|link has ended|near' | head -14; }
# Stop is at the top of the Emergency screen, which stays where it was scrolled to.
up_to_stop() { flow "- openLink: runlime://emergency" "- scrollUntilVisible:" "    element:" "      id: stop-link" "    direction: UP" "    timeout: 30000"; }
check() { if "${@:2}"; then pass "$1"; else fail "$1"; fi; }

adb install -r /tmp/app.apk
sleep 20
adb shell settings put global hide_error_dialogs 1
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do adb shell cmd location providers add-test-provider $p >/dev/null 2>&1; adb shell cmd location providers set-test-provider-enabled $p true >/dev/null 2>&1; done
at() { for p in gps fused; do adb shell cmd location providers set-test-provider-location $p --location "10.6549,-61.5190" --accuracy 5 >/dev/null 2>&1 || true; done; }
(while :; do at; sleep 4; done) & feed=$!

if maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP"; then pass "sign-in with a code, Home opens"; else fail "sign-in stopped"; fi

# Calendar: a race that is on staging anyway.
if [ -n "${UI_RACE_ID:-}" ]; then
  word=$(echo "$UI_RACE_NAME" | sed 's/[^A-Za-z0-9 ]/./g')
  check "calendar: the next race is listed" flow "- scrollUntilVisible:" "    element: \".*$word.*\"" "    direction: DOWN" "    timeout: 60000"
  shot 10-calendar
  flow "- openLink: runlime://race/$UI_RACE_ID" > /dev/null
  check "calendar: its page opens" see ".*$word.*"
  shot 11-race
else
  check "calendar: loads (no race is planned)" see "No upcoming races yet.*"; shot 10-calendar
fi

# Notices: in the inbox, then one made while the app is in the background.
flow "- openLink: runlime://inbox" > /dev/null
check "notices: the inbox shows this account's notice" see ".*Earlier check notice.*"
shot 20-inbox
adb shell input keyevent KEYCODE_HOME; sleep 15
touch /tmp/want-notice
for i in $(seq 1 20); do [ -f /tmp/notice-made ] && break; sleep 3; done
say "INFO  phones registered for this account: $(cat /tmp/notice-made 2>/dev/null || echo 'no answer')"
came=no
for i in $(seq 1 30); do adb shell dumpsys notification --noredact 2>/dev/null | grep -a -q "Second check notice" && { came=yes; break; }; sleep 5; done
adb shell cmd statusbar expand-notifications; sleep 3; shot 21-notice-list; adb shell cmd statusbar collapse
if [ $came = yes ]; then pass "notices: a new notice comes in on the phone by itself"
elif [ "$(cat /tmp/notice-made 2>/dev/null)" = 0 ]; then say "INFO  this emulator could not register for phone notices, so that part was not tested"
else fail "notices: a new notice did not come in within 150 s"; fi
# An inbox that is already open keeps its list; opened again from Home it reads the server.
adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 2; adb shell input keyevent KEYCODE_BACK; sleep 3
flow "- openLink: runlime://inbox" > /dev/null; sleep 3; shot 22-inbox-again
check "notices: the new one is in the inbox too" see ".*Second check notice.*"

# Emergency link: start, open it as anyone would, stop.
flow "- openLink: runlime://emergency" "- extendedWaitUntil:" "    visible:" "      id: emergency-screen" "    timeout: 30000" > /dev/null
sleep 5
if flow "- scrollUntilVisible:" "    element:" "      text: \"Start an emergency link\"" "    direction: DOWN" "    timeout: 25000" "    centerElement: true" "- tapOn: \"Start an emergency link\""; then
  link=""; for i in $(seq 1 10); do sleep 3; screen; link=$(grep -a -oE 'https://[a-z0-9.-]+/where#[0-9a-f]{64}' u.xml | head -1); [ -n "$link" ] && break; done
  shot 30-send-link
  if [ -n "$link" ]; then
    pass "emergency link: made, and the message to send opens with it"
    web "$link"; if grep -q 'data-testid="where-now"' page.html; then pass "emergency link: a browser without RunLime shows where the runner is"; else fail "emergency link: the web page does not show the place"; fi
    page_text
  else fail "emergency link: no message with a link"; fi
  adb shell input keyevent KEYCODE_BACK; sleep 2
  adb shell am start -n "$APP/.MainActivity" >/dev/null 2>&1; sleep 2
  check "emergency link: RunLime says that it is on" up_to_stop
  shot 31-link-on
  flow "- tapOn:" "    id: stop-link" > /dev/null
  check "emergency link: Stop closes it" see "Your emergency link is closed.*" 20000
  if [ -n "$link" ]; then
    sleep 3; web "$link"; if grep -q 'data-testid="link-ended"' page.html; then pass "emergency link: after Stop the web page shows nothing any more"; else fail "emergency link: after Stop the web page still shows something"; fi
    page_text
  fi
  shot 33-link-stopped
else fail "emergency link: no button to start it"; fi
adb logcat -d | grep -E "ReactNativeJS|AndroidRuntime|FATAL" | tail -20
kill $feed 2>/dev/null
exit $status
