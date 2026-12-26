#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-folds). Build 13, Part 2 (owner, 26 Dec 2026): every folded
# list closed and open, and once more on a small phone with the largest text. Sample data in the runner's own database.
#   $1 = a14 | a16   $2 = phase7-folds | phase7-folds-dark | phase7-folds-large | phase7-folds-filters (runs side by side)
set -u
M="${1:-a14}"; PART="${2:-phase7-folds}"; APP=tt.runlime.app.dev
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
UP=$(cat /proc/sys/kernel/random/uuid)
sample() { docker exec -i "$(docker ps -qf name=supabase_db | head -1)" psql -v ON_ERROR_STOP=1 -U supabase_admin -d postgres -tAq <<SQL
insert into public.events (id, listing_source, slug, name, starts_at, region_id, venue_name, start_lat, start_lng, registration_url, status, published_at)
select '$UP', 'runlime', 'folds-$UP', 'UI check race', now() + interval '40 days', id, 'UI check venue', 10.65, -61.5, 'https://example.org/ui-check', 'published', now()
from public.regions where kind = 'area' order by sort limit 1;
insert into public.event_distances (event_id, distance_km, label) values ('$UP', 5, '5K');
set session_replication_role = replica; -- sample rows only: this listing would refuse photos and sponsors
insert into public.event_media (event_id, kind, storage_path, alt_text, sort) select '$UP', 'gallery', 'folds/$UP/' || n || '.jpg', 'Sample photo ' || n, n from generate_series(1, 4) n;
insert into public.event_sponsors (event_id, name, sort) values ('$UP', 'Sample Sponsor One', 1), ('$UP', 'Sample Sponsor Two', 2);
insert into public.rsvps (user_id, event_id, status) select u.id, e.id, 'going' from auth.users u, public.events e where u.email = '$UI_EMAIL' and (e.id = '$UP' or e.starts_at < now()) on conflict do nothing;
insert into public.shoes (user_id, name, reminder_km, retired_at) select u.id, x.name, 600, x.gone from auth.users u, (values ('Sample daily pair', null::timestamptz), ('Sample old pair', now()), ('Sample older pair', now())) x (name, gone) where u.email = '$UI_EMAIL';
update public.club_members set role = 'leader' where user_id = (select id from auth.users where email = '$UI_EMAIL');
insert into public.club_members (club_id, user_id, status, is_primary) select m.club_id, p.id, 'pending', false from public.club_members m join auth.users u on u.id = m.user_id, public.profiles p where u.email = '$UI_EMAIL' and p.display_name like 'Fay%' limit 1 on conflict do nothing;
SQL
}
CLUB() { echo "select club_id from public.club_members where user_id = (select id from auth.users where email = '$UI_EMAIL') limit 1" | sql; }
at() { flow "- openLink: runlime://$1"; sleep 5; }
# fold <screen> <picture name> <fold id> <words inside>
fold() {
  at "$1"; check "$2: the $3 heading can be reached" find_id "$3"; check "$2: it is closed" gone "$4"; shot "$2-$3-closed"
  flow "- tapOn:" "    id: $3"; sleep 1; check "$2: it opens" find "$4"; shot "$2-$3-open"
}
all() {
  fold my-races "$1my-races" past-races "Sample (Savannah|Coast|Hills).*"
  fold shoes "$1shoes" retired-shoes "Sample old pair.*"
  fold "race/$UP" "$1race" race-more-photos "Sample photo 3"
  fold "race/$UP" "$1race" race-sponsors "Sample Sponsor Two.*"
  fold legal "$1legal" policies "Privacy Policy.*"
  fold advanced "$1stats" stats-recent "Recent months.*"
  fold advanced "$1stats" stats-years "20[0-9]{2} · .*runs.*"
  fold settings "$1settings" fold-account "Your areas and distances"
  fold settings "$1settings" fold-your-data "Share usage counts"
  fold settings "$1settings" fold-help "Send feedback"
  fold "club/$CLUB_ID" "$1club" fold-members "Ben .sample..*"
}

adb install -r /tmp/app.apk >/dev/null; sleep 15
adb shell settings put global hide_error_dialogs 1
say "INFO  $M: Android $(adb shell getprop ro.build.version.release | tr -d '\r')"
night no
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log | tail -5; return "${PIPESTATUS[0]}"; }
sign_in || { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; } || fail "sign-in stopped"
home || fail "Home did not open"


check "sample races, photos, sponsors, shoes and club" sample
CLUB_ID=$(CLUB)
if [ "$PART" = phase7-folds ]; then
all ""
at settings
for x in "Notification settings" "Emergency contacts" "Report a safety concern" "Delete account"; do check "Settings, all groups closed: $x" find "$x"; done
at "club/$CLUB_ID"; check "Requests to join stay on the screen" find "Requests to join .*"; check "and can be answered" find "Approve"
at profile; check "Profile: Settings" find "Settings"; shot profile; check "Followers and following" find "Followers.*" UP; check "Sign out" find "Sign out"
check "Profile: no second Delete account" gone "Delete account"; find "Settings" UP; flow "- tapOn: \"Settings\""; check "it opens Settings" see "Notification settings"
at journey; shot milestones
fi

if [ "$PART" = phase7-folds-dark ]; then night yes; all dark-; night no; fi

# Small phone, largest text.
if [ "$PART" = phase7-folds-large ]; then
adb shell wm size 720x1280; adb shell wm density 320; adb shell settings put system font_scale 2.0; sleep 5; home
all large-
adb shell settings put system font_scale 1.0; adb shell wm size reset; adb shell wm density reset
fi
# Race filters. Exactly one finger tap each (adb, not Maestro: it may tap again when a slow phone redraws late, and a second tap
# takes the choice back), and only on a button that is wholly clear of what floats over the page ($2: Start run, or the bar with Show races). The page has several Clear all buttons; the last one clears everything.
box() { tr '>' '\n' < u.xml | grep -a -E "content-desc=\"$1\"" | grep -oE 'bounds="[^"]+"' | tail -1 | grep -oE '[0-9]+' | tr '\n' ' '; }
once() {
  local i b top x1 y1 x2 y2 h; h=$(adb shell wm size | tr -d '\r' | tail -1 | grep -oE '[0-9]+$')
  for i in $(seq 1 14); do
    screen; b=$(box "$1"); top=$(box "$2" | cut -d' ' -f2); read -r x1 y1 x2 y2 <<< "$b"
    if [ -n "$b" ] && [ "$y2" -le "${top:-$h}" ] && [ $((y2 - y1)) -ge 60 ]; then
      echo "    one tap on $1 at $b(floating from ${top:-none})"; adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2)); sleep 5; screen; return 0
    fi
    if [ "${3:-down}" = up ]; then adb shell input swipe 12 $((h * 35 / 100)) 12 $((h * 60 / 100)) 500; else adb shell input swipe 12 $((h * 60 / 100)) 12 $((h * 35 / 100)) 500; fi; sleep 2
  done
  return 1
}
says() { echo "    now: $(grep -a -oE 'content-desc="(Areas,[^"]*|Filters[^"]*)"' u.xml | tr '\n' ' ')"; grep -a -q -E "content-desc=\"$1\"" u.xml; }
top() { adb shell input swipe 12 500 12 1100 200; adb shell input swipe 12 500 12 1100 200; sleep 2; screen; }
POS="Port of Spain [^\"]*"
filters() {
  home; check "$1Filters opens" once "Filters[^\"]*" "Start run"; check "$1Clear all" once "Clear all" none
  check "$1Areas is closed, with its count" says "Areas, 0 chosen"; if says "$POS"; then fail "$1an area shows"; fi; shot "$1filters-closed"
  check "$1Areas opens" once "Areas,[^\"]*" "Show races"; shot "$1filters-open"
  check "$1one tap on an area" once "$POS" "Show races"; top; check "$1it says 1 chosen" says "Areas, 1 chosen"
  check "$1a second tap" once "$POS" "Show races"; top; check "$1one more tap takes it back" says "Areas, 0 chosen"
  check "$1a third tap" once "$POS" "Show races"; top; check "$1chosen again" says "Areas, 1 chosen"
  check "$1Areas closes" once "Areas,[^\"]*" "Show races" up; check "$1closed it still says 1 chosen" says "Areas, 1 chosen"; if says "$POS"; then fail "$1an area shows"; fi; shot "$1filters-chosen"
  once "Areas,[^\"]*" "Show races"; shot "$1filters-again"; check "$1opened again it says 1 chosen" says "Areas, 1 chosen"
  check "$1Show races" once "Show races" none; check "$1Home says one filter is on" says "Filters .1."
}
if [ "$PART" = phase7-folds-filters ]; then
filters ""; night yes; filters dark-; night no
adb shell wm size 720x1280; adb shell wm density 320; adb shell settings put system font_scale 2.0; sleep 5; filters large-
adb shell settings put system font_scale 1.0; adb shell wm size reset; adb shell wm density reset
fi
exit $status
