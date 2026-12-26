#!/usr/bin/env bash
# Runs inside an emulator step of "Android UI check" (flow: phase7-lockscreen). Owner, 25 Dec 2026, Part C item 10: race and
# chat notices do not show on a locked phone. Plain Android with a PIN: a notice is handed to RunLime the way Google Play
# services does it (the same broadcast, sent as root), and the lock screen is read. Nothing is sent over the internet.
#   $1 = a14 | a16
set -u
M="${1:-a14}"; APP=tt.runlime.app.dev; PIN=1234
mkdir -p /tmp/ui && cd /tmp/ui
exec > >(tee -a "/tmp/ui/log-$M.txt") 2>&1
status=0
say() { echo "$1" | tee -a result.txt; }
pass() { say "PASS  $M: $1"; }
fail() { say "FAIL  $M: $1"; status=1; }
screen() {
  local i
  for i in 1 2 3 4; do
    adb shell rm -f /sdcard/u.xml; adb shell uiautomator dump /sdcard/u.xml > dump.log 2>&1; adb shell cat /sdcard/u.xml 2>/dev/null > u.xml
    grep -a -q '<node' u.xml && return 0
    sleep 2
  done
  say "INFO  $M: the screen could not be read: $(tr -d '\r' < dump.log | tail -1)"; : > u.xml
}
sh_root() { adb shell "su 0 sh -c '$1'"; }
awake() { adb shell dumpsys power | tr -d '\r' | grep -a -q 'mWakefulness=Awake'; }
locked() { adb shell dumpsys window policy 2>/dev/null | tr -d '\r' | grep -a -qiE '(isStatusBarKeyguard|mIsShowing|showing)=true'; }
lock() { awake && adb shell input keyevent KEYCODE_SLEEP; sleep 4; }
unlock() { adb shell input keyevent KEYCODE_WAKEUP; sleep 1; adb shell wm dismiss-keyguard; sleep 2; locked && { adb shell input text $PIN; adb shell input keyevent KEYCODE_ENTER; sleep 3; }; locked && say "INFO  $M: still locked"; true; }
# Takes RunLime's notices away (a force-stop does) and leaves it in the background, able to receive again.
clear_notes() { unlock; adb shell am force-stop $APP; adb shell am start -n $APP/.MainActivity >/dev/null; sleep ${1:-10}; adb shell input keyevent KEYCODE_HOME; sleep 2; }
# As Google Play services hands over a race notice sent through Expo: title and body for Android to show, on the channel "race-alerts".
# RunLime's own data travels in "body", as Expo sends it.
notice() { # $1 = a word that only this notice has, $2 = channel, $3 = kind of notice
  sh_root "am broadcast -n $APP/com.google.firebase.iid.FirebaseInstanceIdReceiver -a com.google.android.c2dm.intent.RECEIVE --es google.message_id t-$1-$RANDOM --es gcm.n.e 1 --es gcm.n.title $1 --es gcm.n.body body-$1 --es gcm.n.android_channel_id $2 --es body \"{\\\"kind\\\":\\\"${3:-race_postponed}\\\"}\" --es from 1" | tail -1
}
record() { adb shell dumpsys notification --noredact 2>/dev/null | tr -d '\r' > n.txt; grep -a -A60 "NotificationRecord(.*pkg=$APP" n.txt | grep -a -E "NotificationRecord|android.title=|vis=|visibility|mLockscreenVisibility|importance=" | cut -c1-230 | head -14; }
# The lock screen with the notice $1: is its text there?
look() { # $1 = word, $2 = name of the case, $3 = shown | hidden
  sleep 6; record
  grep -a -q "android.title=.*$1" n.txt || { fail "$2: the notice did not arrive"; return; }
  awake || adb shell input keyevent KEYCODE_WAKEUP; sleep 3
  locked || say "INFO  $M: $2: the phone is not locked"
  adb exec-out screencap -p > "$M-$2.png"; screen
  echo "--- lock screen, $2"; grep -a -oE '(text|content-desc)="[^"]+"' u.xml | sort -u | head -40
  local got=hidden; grep -a -q "$1" u.xml && got=shown # the title is $1, the text (such as the admin's reason) body-$1
  # "hidden" counts only when a locked screen was really read.
  [ $got = hidden ] && { locked && grep -a -q '<node' u.xml || { fail "$2: the lock screen could not be read"; return; }; }
  [ $got = "$3" ] && pass "$2: text $got on the lock screen" || fail "$2: text $got on the lock screen (expected $3)"
}

say "INFO  $M: Android $(adb shell getprop ro.build.version.release | tr -d '\r'), $(adb shell getprop ro.product.manufacturer | tr -d '\r')"
adb install -r /tmp/app.apk >/dev/null && adb shell pm grant $APP android.permission.POST_NOTIFICATIONS 2>/dev/null
sign_in() { maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP" 2>&1 | tee signin.log | tail -5; return "${PIPESTATUS[0]}"; }
# A busy emulator says that its own home screen is not responding, on top of RunLime (run 51788218371): no such windows here.
adb shell settings put global hide_error_dialogs 1
# Once more only when the emulator itself was not there, never when the app failed.
sleep 15; sign_in || { grep -q "device offline" signin.log && adb wait-for-device && sleep 20 && sign_in; } || fail "sign-in stopped"
adb shell pm grant $APP android.permission.POST_NOTIFICATIONS 2>/dev/null
adb shell svc power stayon false; adb shell settings put system screen_off_timeout 600000
adb shell locksettings set-pin $PIN
adb shell settings put secure lock_screen_show_notifications 1; adb shell settings put secure lock_screen_allow_private_notifications 1
adb shell am start -n $APP/.MainActivity >/dev/null; sleep 10
CH=race-alerts
# A phone gets notices only after sign-in, and by then RunLime has made its "Race updates" channel: the check uses that one.
adb shell dumpsys notification | tr -d '\r' | grep -a "mId='$CH'" | cut -c1-260 | sort -u | head -2 | tee ch.txt
[ -s ch.txt ] && pass "the channel Race updates is there after sign-in" || fail "no channel Race updates after sign-in"
# The page that "Lock screen, banner and sound" in Notification settings asks Android for (Push.test.ts checks that it asks for this one).
adb shell am start -a android.settings.CHANNEL_NOTIFICATION_SETTINGS --es android.provider.extra.APP_PACKAGE $APP --es android.provider.extra.CHANNEL_ID $CH >/dev/null; sleep 5; screen
adb exec-out screencap -p > "$M-channel-page.png"; grep -a -oE 'text="[^"]+"' u.xml | sort -u | head -30
# Its name is in the title bar, which this Android does not list as text; its description is on the page.
grep -a -q 'Race changes, reminders, organiser updates' u.xml && pass "Android's own page for Race updates opens" || fail "Android's page for Race updates did not open"

# NI-1 (flow phase7-icon): every notice carries the icon "notification_icon", not the app's icon.
if [ "${FLOW:-}" = phase7-icon ]; then
  id=$("$(ls -d "$ANDROID_HOME"/build-tools/*/aapt2 | sort -V | tail -1)" dump resources /tmp/app.apk | grep -a -oE '0x[0-9a-f]+ drawable/notification_icon$' | cut -d' ' -f1)
  [ -n "$id" ] && pass "the app has the notice icon ($id)" || { fail "the app has no notice icon"; id=none; }
  snap() { adb exec-out screencap -p > "$M-$1.png"; }
  # Each notice of RunLime on the phone now: its title and its icon.
  icons() { # $1 = case, $2 = words that must be among the titles
    adb shell dumpsys notification --noredact | tr -d '\r' > n.txt
    awk -v app="$APP" '/NotificationRecord\(/{on=index($0,"pkg=" app)>0; ic=""} on && /^ *icon=/ && ic==""{ic=$0} on && /android.title=/{sub(/.*android.title=/,""); print $0 " |" ic}' n.txt | sort -u > icons.txt
    cat icons.txt
    grep -a -q "$2" icons.txt || { fail "$1: the notice did not arrive"; return; }
    grep -a -v "id=$id" icons.txt | grep -q . && fail "$1: a notice without the RL icon" || pass "$1: the RL icon on $(grep -c . icons.txt) notice(s)"
  }
  shade() { unlock; adb shell cmd statusbar expand-notifications; sleep 4; snap "$1"; adb shell cmd statusbar collapse; sleep 2; }
  bar() { unlock; adb shell input keyevent KEYCODE_HOME; sleep 3; snap "$1"; }
  see_lock() { adb shell input keyevent KEYCODE_WAKEUP; sleep 3; locked || say "INFO  $M: $1: the phone is not locked"; snap "$1"; }
  flow() { { echo "appId: $APP"; echo "---"; printf '%s\n' "$@"; } > step.yaml; maestro test step.yaml > maestro.log 2>&1 || { tail -12 maestro.log; return 1; }; }
  # The words as they are in the app: a race, a reminder, a chat. RunLime in the background: Google's library draws them.
  for c in "Newrace smart_race" "Reminder race_reminder" "Chat chat_message"; do
    set -- $c; clear_notes 6; lock; notice "$1" $CH "$2"; sleep 6; see_lock "icon-$1-1-lock"; icons "$1" "$1"; bar "icon-$1-2-top-bar"; shade "icon-$1-3-list"
  done
  # RunLime open: it draws the notice itself.
  clear_notes; adb shell am start -n $APP/.MainActivity >/dev/null; sleep 6; notice Openrace $CH smart_race; sleep 6; icons "RunLime open" Openrace; snap icon-Openrace-banner
  # A run being recorded, with its Emergency card, then an emergency link without a run.
  for p in ACCESS_FINE_LOCATION ACCESS_COARSE_LOCATION; do adb shell pm grant $APP android.permission.$p; done
  adb shell appops set com.android.shell android:mock_location allow
  for p in gps fused; do adb shell cmd location providers add-test-provider $p >/dev/null 2>&1; adb shell cmd location providers set-test-provider-enabled $p true >/dev/null 2>&1; done
  (while :; do for y in 90 91; do for p in gps fused; do adb shell cmd location providers set-test-provider-location $p --location "10.6549,-61.51$y" --accuracy 5 >/dev/null 2>&1; done; sleep 4; done; done) & feed=$!
  clear_notes 6
  flow "- openLink: runlime://run" "- extendedWaitUntil:" "    visible: \"Start\"" "    timeout: 40000" "- tapOn: \"Start\"" "- extendedWaitUntil:" "    visible: \"Recording continues with the screen locked.*\"" "    timeout: 60000" || fail "the run did not start"
  sleep 8; lock; see_lock icon-run-1-lock; icons "run being recorded" "RunLime is recording your run"
  grep -a -q '^String (Emergency)' icons.txt && pass "its Emergency card is among them" || fail "no Emergency card during the run"
  bar icon-run-2-top-bar; shade icon-run-3-list
  clear_notes 6
  flow "- openLink: runlime://emergency" "- scrollUntilVisible:" "    element:" "      text: \"Start an emergency link\"" "    direction: DOWN" "    timeout: 30000" "    centerElement: true" "- tapOn: \"Start an emergency link\"" || fail "no button for the emergency link"
  sleep 10; adb shell input keyevent KEYCODE_BACK; sleep 2; lock; see_lock icon-link-1-lock; icons "emergency link" "You are sharing where you are"
  bar icon-link-2-top-bar; shade icon-link-3-list
  kill $feed 2>/dev/null; adb shell locksettings clear --old $PIN >/dev/null 2>&1
  exit $status
fi

unlock; adb shell input keyevent KEYCODE_HOME; sleep 2; lock; notice Homeword $CH; look Homeword app-in-background shown
unlock; adb shell am start -n $APP/.MainActivity >/dev/null; sleep 6; lock; notice Openword $CH; look Openword app-open-when-locked shown
unlock; adb shell input keyevent KEYCODE_HOME; sleep 2; p=$(adb shell pidof $APP | tr -d '\r'); [ -n "$p" ] && sh_root "kill -9 $p"; sleep 1; lock; notice Goneword $CH; look Goneword app-ended shown
# IR12-01: personal notices follow the phone's own choice, race news shows either way. Each notice alone, RunLime in the background
# (home) and ended. The words are made up: a title, and a text such as the admin's reason.
kind_of() { case $1 in Approved|Declined|Again) echo checkin_update;; Postponed) echo race_postponed;; Newrace) echo smart_race;; Chat) echo chat_message;; esac; }
end_app() { local p; p=$(adb shell pidof $APP | tr -d '\r'); [ -n "$p" ] && sh_root "kill -9 $p"; sleep 1; [ -z "$(adb shell pidof $APP | tr -d '\r')" ] || say "INFO  $M: RunLime did not end"; }
for content in hidden allowed; do
  adb shell settings put secure lock_screen_allow_private_notifications $([ $content = allowed ] && echo 1 || echo 0)
  for app in home ended; do
    for what in Approved Declined Again Postponed Newrace Chat; do
      clear_notes 4; [ $app = ended ] && end_app
      lock; word="$what${content}${app}"; notice $word $CH $(kind_of $what)
      want=shown; [ $content = hidden ] && case $what in Approved|Declined|Again|Chat) want=hidden;; esac
      look $word "content-$content-app-$app-$what" $want
    done
  done
done
adb shell settings put secure lock_screen_allow_private_notifications 0
# Two or more: up to Android 15 the system's own group heading is private, and the phone hides the group with it. Reported only.
clear_notes; lock; notice Raceword $CH; sleep 2; notice Secondword $CH; sleep 6; adb shell input keyevent KEYCODE_WAKEUP; sleep 3; screen
grep -a -q Secondword u.xml && say "INFO  $M: two race notices, sensitive content hidden: text shown" || say "INFO  $M: two race notices, sensitive content hidden: text hidden"
adb logcat -d | grep -a -iE "FirebaseMessaging|FirebaseInstanceId|RunLimeRaceNews" | tail -20
adb shell locksettings clear --old $PIN >/dev/null 2>&1
exit $status
