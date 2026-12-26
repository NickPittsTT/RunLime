#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-raceplan). B12-2 (owner, 26 Dec 2026): the training plan is made
# from the race page and follows the race: moved, postponed with no date, no connection, cancelled. The race is a
# made-up one in the runner's own database.   $1 = a14 | a16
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
sql() { docker exec -i "$(docker ps -qf name=supabase_db | head -1)" psql -v ON_ERROR_STOP=1 -U postgres -d postgres -tAq; }
RACE_ID=$(cat /proc/sys/kernel/random/uuid)
new_race() { sql <<SQL
insert into public.events (id, listing_source, slug, name, starts_at, region_id, venue_name, start_lat, start_lng, registration_url, status, published_at)
select '$RACE_ID', 'runlime', 'raceplan-$RACE_ID', 'UI check race', date_trunc('day', now()) + interval '100 days 10 hours', id, 'UI check venue', 10.65, -61.5, 'https://example.org/ui-check', 'published', now()
from public.regions where kind = 'area' order by sort limit 1;
insert into public.event_distances (event_id, distance_km, label) values ('$RACE_ID', 5, '5K'), ('$RACE_ID', 10, '10K');
SQL
}
race() {
  case $1 in
    moved) set -- "status = 'postponed', status_reason = 'UI check: new date', original_starts_at = starts_at, starts_at = starts_at + interval '28 days'";;
    undated) set -- "status = 'postponed', status_reason = 'UI check: no date yet', original_starts_at = null";;
    published) set -- "status = 'published', status_reason = null, original_starts_at = null";;
    cancelled) set -- "status = 'cancelled', status_reason = 'UI check: cancelled'";;
  esac
  echo "update public.events set $1 where id = '$RACE_ID';" | sql
}
away() { adb shell input keyevent KEYCODE_HOME; sleep 2; }
back() { adb shell am start -n $APP/.MainActivity >/dev/null; sleep 6; }
race_page() { flow "- openLink: runlime://race/$RACE_ID" "- extendedWaitUntil:" "    visible: \"UI check race.*\"" "    timeout: 30000"; }
plan_page() { flow "- openLink: runlime://event-plan" "- extendedWaitUntil:" "    visible:" "      id: event-plan-screen" "    timeout: 30000"; }
WORDS="[0-9]{1,2} [A-Z][a-z]+ 20[0-9]{2}"
no_iso() { screen; ! grep -a -oE '(text|content-desc)="[^"]*20[0-9]{2}-[0-9]{2}-[0-9]{2}[^"]*"' u.xml; }

adb install -r /tmp/app.apk >/dev/null; sleep 15
adb shell settings put global hide_error_dialogs 1
say "INFO  $M: Android $(adb shell getprop ro.build.version.release | tr -d '\r')"
night no
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log | tail -5; return "${PIPESTATUS[0]}"; }
sign_in || { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; } || fail "sign-in stopped"
home || fail "Home did not open"

check "a made-up race 100 days from now" new_race
check "the race page opens" race_page
check "Training plan on the race page" find "Training plan"; shot 01-race-page
check "race pace and splits has its own link" find "Race pace and splits"
flow "- tapOn: \"Race pace and splits\""; check "and shows no plan maker" gone "Create.*"; shot 02-race-pace
race_page; tap "Training plan"; check "the Coach safety notice first" see_id coach-caveat-tick
tap_id coach-caveat-tick; tap Continue
check "then Train for an event with this race chosen" see_id event-setup
check "the race and its date in words" see ".*UI check race.* · $WORDS"; shot 03-setup-light
night yes; shot 03-setup-dark; night no
check "two distances: 5 km" find_id event-distance-5k; check "10 km, the person picks" tap_id event-distance-10k
tap_id event-ability-novice; tap_id event-days-4; tap_id event-create
check "the plan is made" see_id event-week 30000; check "its title has the date in words" see ".*10 km · $WORDS"; check "no date like 2027-01-11 on it" no_iso
shot 04-plan-light; night yes; shot 04-plan-dark; night no
race_page; tap "Training plan"; check "Training plan again opens the plan that is there" see_id event-week

away; check "the race moves to a new date" race moved; back
check "back at the front: told, with the new date in words" see "Your race moved to $WORDS.*" 40000; shot 05-moved
check "OK takes the message away" tap_id race-note-ok; gone_id race-note
away; back; check "it is told once" gone "Your race moved to.*"
race_page; check "the page of the postponed race still has Training plan" tap "Training plan"; check "and opens the plan, which goes on" see_id event-week; gone "Your race was postponed.*" || fail "the plan waits although there is a date"

adb shell am force-stop $APP; check "the race is postponed with no date, RunLime closed" race undated; home; plan_page
check "opened again: the plan waits" see "Your race was postponed with no new date yet.*" 40000; shot 06-waits
check "no session can start" gone_id event-start-.*
away; race published; back; check "the date is back: the plan goes on" see "Your race is back on.*|Your race moved to.*" 40000; shot 07-back-on

adb shell cmd connectivity airplane-mode enable; sleep 3
away; check "cancelled while the phone has no connection" race cancelled; back; sleep 8
check "no connection: the plan is still there" see_id event-week; gone "Your race was cancelled.*" || fail "ended without a connection"; shot 08-no-connection
# Small phone, largest text.
adb shell wm size 720x1280; adb shell wm density 320; adb shell settings put system font_scale 2.0; sleep 5
plan_page; shot 09-small-plan; check "small phone, large text: the last button can be reached" find "Change the race or start again"; shot 10-small-plan-end
adb shell settings put system font_scale 1.0; adb shell wm size reset; adb shell wm density reset; sleep 3
away; adb shell cmd connectivity airplane-mode disable; sleep 10; back; plan_page
check "connection back: the plan has ended" see "Your race was cancelled, so your race plan has ended.*" 60000; shot 11-cancelled-light
night yes; shot 11-cancelled-dark; night no
flow "- openLink: runlime://coach"; check "Coach is open, not held back" gone "Your race plan leads.*"; shot 12-coach-after
race_page; check "a cancelled race has no Training plan link" gone "Training plan"

# Part 2: the folded lists.
for x in legal advanced my-races shoes journey; do flow "- openLink: runlime://$x"; sleep 4; shot "20-$x"; done
exit $status
