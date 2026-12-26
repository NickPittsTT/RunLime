#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-menu) with synthetic data on the runner's own database.
# B12-1 (owner, 26 Dec 2026): every Home button works the same as the same item in the side menu. No plan is made here:
# the Coach group, the safety notice, Milestones, the season and the pain pause all have to work without one. Then the same
# on a small phone (360 x 640 dp) with the largest text.   $1 = a14 | a16
set -u
M="${1:-a14}"; APP=tt.runlime.app.dev
mkdir -p /tmp/ui && cd /tmp/ui
exec > >(tee -a "/tmp/ui/log-$M.txt") 2>&1
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $M: $1"; }
fail() { say "FAIL  $M: $1"; status=1; shot "failed-$((++n))"; }
n=0
check() { if "${@:2}"; then pass "$1"; else fail "$1"; fi; }
screen() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > u.xml; }
shot() { adb exec-out screencap -p > "$M-$1.png" || true; screen; echo "--- screen text $M-$1"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sort -u | head -40; }
night() { adb shell cmd uimode night "$1" >/dev/null; sleep 3; }
flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml > maestro.log 2>&1 || { tail -12 maestro.log; return 1; }; }
see() { flow "- extendedWaitUntil:" "    visible: \"$1\"" "    timeout: ${2:-20000}"; }
see_id() { flow "- extendedWaitUntil:" "    visible:" "      id: $1" "    timeout: ${2:-20000}"; }
gone() { flow "- extendedWaitUntil:" "    notVisible: \"$1\"" "    timeout: 8000"; }
gone_id() { flow "- extendedWaitUntil:" "    notVisible:" "      id: $1" "    timeout: 8000"; }
find() { flow "- scrollUntilVisible:" "    element: \"$1\"" "    direction: ${2:-DOWN}" "    speed: 30" "    timeout: 60000"; }
find_id() { flow "- scrollUntilVisible:" "    element:" "      id: $1" "    direction: ${2:-DOWN}" "    speed: 30" "    timeout: 60000"; }
tap() { find "$1" && flow "- tapOn: \"$1\""; }
tap_id() { find_id "$1" && flow "- tapOn:" "    id: $1"; }
home() { adb shell am force-stop $APP; adb shell am start -n $APP/.MainActivity >/dev/null; see "Open menu" 60000 && sleep 3; }
MILE="Milestones, reviews and this month.s challenge"
ITEMS=("Build my exercise plan" "Workout library" "Plans" "Train for an event" "$MILE")
# In the middle of the screen, clear of the Start run bar. One tap only: a second one, sent when a slow emulator has not drawn the
# menu yet, would land on an item of the group (it did in run 51978370489).
centre() { flow "- scrollUntilVisible:" "    element: \"$1\"" "    direction: ${2:-DOWN}" "    speed: 30" "    timeout: 60000" "    centerElement: true"; }
coach_group() { { centre "Coach" || centre "Coach" UP; } && flow "- tapOn:" "    text: \"Coach\"" "    retryTapIfNoChange: false" && see "Build my exercise plan"; }
all_items() { local i; for i in "${ITEMS[@]}" ".*$SEASON.*"; do find "$i" || return 1; done; }
accept() { tap_id coach-caveat-tick && tap Continue; }

adb install -r /tmp/app.apk >/dev/null; sleep 15
adb shell settings put global hide_error_dialogs 1
say "INFO  $M: Android $(adb shell getprop ro.build.version.release | tr -d '\r')"
night no
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log | tail -5; return "${PIPESTATUS[0]}"; }
sign_in || { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; } || fail "sign-in stopped"
home || fail "Home did not open"
find "Share a race photo"; shot 01-home
SEASON=$(grep -a -oE 'content-desc="Join [^"]+"' u.xml | head -1 | sed 's/.*"Join //; s/"$//')
[ -n "$SEASON" ] && pass "the season button is on Home: Join $SEASON" || { fail "no season button on Home"; SEASON=none; }

check "Coach on Home opens the side menu with the Coach group open" coach_group; shot 02-coach-group-light
check "it is the menu, not the set-up questions" gone "Make my plan"
night yes; shot 02-coach-group-dark; night no
check "all six items are in the group" all_items
check "Milestones without a plan: the safety notice first" flow "- tapOn: \"$MILE\"" "- extendedWaitUntil:" "    visible:" "      id: coach-caveat-tick" "    timeout: 20000"; shot 03-milestones-notice
check "no \"Open Coach first\"" gone "Open Coach first.*"

home; flow "- tapOn: \"Open menu\""; sleep 2; screen
grep -a -q 'Build my exercise plan' u.xml && fail "groups are not closed when the menu is opened normally" || pass "all groups are closed when the menu is opened normally"
flow "- tapOn: \"Races\""; check "New-race alerts is in the Races group" find "New-race alerts"; shot 04-races-group
check "from the menu it opens the choices" flow "- tapOn: \"New-race alerts\"" "- extendedWaitUntil:" "    visible: \"All\"" "    timeout: 20000"
home; check "the Home button opens the same screen" flow "- scrollUntilVisible:" "    element: \"New-race alerts\"" "    direction: DOWN" "- tapOn: \"New-race alerts\"" "- extendedWaitUntil:" "    visible: \"All\"" "    timeout: 20000"

home; check "the season button without a plan: the safety notice first" flow "- scrollUntilVisible:" "    element: \"Join $SEASON\"" "    direction: DOWN" "- tapOn: \"Join $SEASON\"" "- extendedWaitUntil:" "    visible:" "      id: coach-caveat-tick" "    timeout: 20000"
accept; check "then the season itself, no questions" see_id coach-season; shot 05-season-light
tap_id coach-season-join; check "joined: its example weeks can start" find_id coach-season-start-0-0; shot 06-season-joined-light
night yes; shot 06-season-joined-dark; night no
home; coach_group; check "the season is in the Coach group and opens the same screen" flow "- scrollUntilVisible:" "    element: \"$SEASON\"" "    direction: DOWN" "- tapOn: \"$SEASON\"" "- extendedWaitUntil:" "    visible:" "      id: coach-season" "    timeout: 20000"

home; coach_group; tap "$MILE"; check "Milestones opens without a plan" see_id journey; shot 07-milestones-light
for x in "My time with Coach so far|coach-review" "What.s next.*|whats-next"; do
  flow "- openLink: runlime://journey"; see_id journey; check "from Milestones: ${x%%|*}" tap "${x%%|*}"; check "${x##*|} opens without a plan" see_id "${x##*|}"; shot "08-${x##*|}"
done

# "Pain or unwell" after a workout with no plan: the pause has to hold the season. (Cross-training, which is logged, opens after 6 months.)
check "the library opens" flow "- openLink: runlime://library" "- extendedWaitUntil:" "    visible:" "      id: library" "    timeout: 30000"
check "its mobility group" tap_id library-open-mobility
sleep 1; screen; log=$(grep -a -oE 'resource-id="library-start-[^"]+"' u.xml | head -1 | cut -d'"' -f2)
check "a mobility timer opens" tap_id "${log:-library-start-none}"; check "and starts" tap "Start"
check "skipped to its end" flow "- repeat:" "    times: 60" "    while:" "      notVisible:" "        id: timer-finished" "    commands:" "      - tapOn:" "          text: \"Skip.*\"" "          optional: true"
check "pain reported after it" tap "Pain or.*"; sleep 2
home; centre "$SEASON"; flow "- tapOn: \"$SEASON\""
check "paused for pain: the pause is on the season screen" see_id pain-pause; shot 09-season-paused-light
night yes; shot 09-season-paused-dark; night no
find_id coach-season-start-0-0; flow "- tapOn:" "    id: coach-season-start-0-0"; sleep 3
check "no guided session starts" see_id coach-season-start-0-0 5000; shot 10-season-paused-start
home; check "paused: Coach still opens the group" coach_group; check "paused: Milestones still opens" flow "- scrollUntilVisible:" "    element: \"$MILE\"" "    direction: DOWN" "- tapOn: \"$MILE\"" "- extendedWaitUntil:" "    visible:" "      id: journey" "    timeout: 20000"

# Small phone, largest text.
adb shell wm size 720x1280; adb shell wm density 320; adb shell settings put system font_scale 2.0; sleep 5
home; check "small phone, large text: Coach opens the group" coach_group; shot 11-small-coach-group
check "small phone, large text: every item can be reached" all_items; shot 12-small-coach-group-end
flow "- tapOn: \"$SEASON\""; check "small phone, large text: the season with the pause" see_id pain-pause; shot 13-small-season
check "its last button can be reached" find_id coach-season-leave; shot 14-small-season-end
find_id pain-pause UP; find "Resume Coach"; flow "- tapOn: \"Resume Coach\"" "- tapOn: \"(Resume|RESUME)\""
check "Resume Coach ends the pause there" gone_id pain-pause
find_id coach-season-start-0-0; flow "- tapOn:" "    id: coach-season-start-0-0"; sleep 4; screen
grep -a -q 'coach-season' u.xml && fail "no guided session after Resume" || pass "after Resume a guided session opens"; shot 15-small-after-resume
adb shell settings put system font_scale 1.0; adb shell wm size reset; adb shell wm density reset
exit $status
