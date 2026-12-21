#!/usr/bin/env bash
# Runs inside the emulator step of "Android UI check" (flow: phase6-run), against the runner-local Supabase with the
# Phase 6 migrations (nothing touches staging). Message 2026-12-13-06 §1.5, lock-screen stats in the Phase 6 build:
#   A. auto-pause OFF before Start (R3); lock the screen; replay about 3 km over 11+ minutes, then stand still 60 s, all
#      locked. The recording notification must show time · distance · pace, the distance must grow, and the time must
#      keep counting while standing still (R3). Locked at least 10 minutes. Unlock; Stop → summary within 2 s (R0); save.
#   B. battery note: the same run, 5 minutes locked, with tracker.lockscreen_stats_enabled = false (local database
#      only), to compare the app's CPU time per locked minute with and without the updates.
#   Voice coach (slice 6.28): during A, spoken updates and motivation keep coming with the screen locked.
#   D. (runs first) C1b: auto-pause ON from Start, standing still, moving, switched off and on, saved time = screen.
#   C. RO: start a run, replay 300 m, swipe RunLime away from recents, force-stop, reopen: the unfinished-run prompt
#      appears and the run saves.
# Results in /tmp/ui/result.txt; screenshots printed as base64 JPEG between markers (artifact downloads are blocked).
set -uo pipefail
mkdir -p /tmp/ui && cd /tmp/ui
APP=tt.runlime.app.dev
adb install -r /tmp/app.apk
sleep 20
adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null 2>&1 || true
status=0
say() { echo "$1" | tee -a result.txt; }
shot() { adb exec-out screencap -p > "/tmp/ui/$1.png" || true; node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" > "/tmp/ui/$1.txt" 2>/dev/null || true; }
fix() { # $1 = metres north of the start
  local lat; lat=$(awk -v m="$1" 'BEGIN { printf "%.6f", 10.6505 + m / 111195 }')
  for p in gps fused; do adb shell cmd location providers set-test-provider-location "$p" --location "$lat,-61.500000" --accuracy 5 >/dev/null 2>&1 || true; done
}
# GPS keeps arriving after unlock on a real phone. Without it the run screen's C2 prompt ("Recording stopped", 30 s with
# no fix) replaces the live screen before Stop is tapped: that, not the app, failed R0 on 14 Dec (runs 49208764053,
# 49213971617, 49218443058, 49223065705). feed_start/feed_stop keep sending fixes at one spot while the Stop flow runs.
# Standing fixes wobble by 0.3 m like real GPS noise (20 Dec: identical fixes may not be passed on, which made part D
# measure missing fixes rather than standing still).
feed_start() { touch /tmp/feed-on; ( k=0; while [ -f /tmp/feed-on ]; do fix "$(awk -v m="$1" -v k=$k 'BEGIN { print m + (k % 2) * 0.3 }')"; k=$((k + 1)); sleep 0.8; done ) & feed_pid=$!; }
# set_switch on|off: taps the Auto-pause switch until it reads that state (at most 3 taps); prints the final state.
set_switch() { local st i; for i in 1 2 3; do st=$(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" state || true); [ "$st" = "$1" ] && break; node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" tap-switch >/dev/null || true; sleep 1; done; node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" state || echo none; }
feed_stop() { rm -f /tmp/feed-on; [ -n "${feed_pid:-}" ] && wait "$feed_pid" 2>/dev/null; feed_pid=; }
note_text() { adb shell dumpsys notification --noredact 2>/dev/null | grep -a -A40 "pkg=$APP" | grep -a -m1 -oE "android.text=String \([^)]*\)" | sed 's/android.text=String (//; s/)$//' || true; }
cpu_ticks() { local pid; pid=$(adb shell pidof -s "$APP" 2>/dev/null | tr -d '\r'); [ -n "$pid" ] && adb shell cat "/proc/$pid/stat" 2>/dev/null | awk '{ print $14 + $15 }' || echo 0; }
secs() { echo "$1" | awk -F: '{ s = 0; for (i = 1; i <= NF; i++) s = s * 60 + $i; print s }'; }
start_run_autopause_off() { # $1 = label
  maestro test "$GITHUB_WORKSPACE/.maestro/phase6-run-open.yaml" || { say "FAIL  $1: run screen did not open"; shot "00-$1-open"; return 1; }
  local sw; sw=$(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" tap-switch || true)
  sleep 1
  # The app remembers the last choice, so after part A the switch may already be off: then the tap turned it on, and a
  # second tap turns it off again.
  if [ "$sw" = "was off" ]; then sw=$(node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" tap-switch || true); sleep 1; fi
  say "INFO  $1: auto-pause switch $sw before the last tap (now off)"
  [ "$sw" = "was on" ] || { say "FAIL  $1: could not switch auto-pause off"; return 1; }
  maestro test "$GITHUB_WORKSPACE/.maestro/phase6-run-start.yaml" || { say "FAIL  $1: run did not start"; shot "00-$1-start"; return 1; }
}
adb shell appops set com.android.shell android:mock_location allow
for p in gps fused; do
  adb shell cmd location providers add-test-provider "$p" >/dev/null 2>&1 || true
  adb shell cmd location providers set-test-provider-enabled "$p" true >/dev/null 2>&1 || true
done
fix 0
if ! maestro test "$GITHUB_WORKSPACE/.maestro/sign-in.yaml" -e UI_EMAIL="$UI_EMAIL" -e UI_OTP="$UI_OTP"; then
  say "FAIL  sign-in stopped"; shot 00-signin-stopped; exit 1
fi
say "INFO  background location permission requested: $(adb shell dumpsys package "$APP" | grep -c 'ACCESS_BACKGROUND_LOCATION' || true) mentions (must be 0)"

# ---- D. C1b (owner messages 2026-12-19-02, 2026-12-20-01): auto-pause ON from Start. Stand still 30 s, move about 200 m,
# switch auto-pause off (time must not reset to 0:01), on again and stand still (time holds after the usual delay),
# then Stop and compare the saved time with the screen.
live_time() { node "$GITHUB_WORKSPACE/scripts/android-live-time.mjs" read 2>/dev/null | awk '{ print $1 }'; }
if maestro test "$GITHUB_WORKSPACE/.maestro/phase6-run-open.yaml"; then
  sw=$(set_switch on)
  say "INFO  D: auto-pause switch before Start: ${sw}"
  if maestro test "$GITHUB_WORKSPACE/.maestro/phase6-run-start.yaml"; then
    feed_start 0
    sleep 30
    t30=$(live_time); shot 50-D-on-still-30s
    title30=$(grep -oE 'Auto-paused|Running|Walking' /tmp/ui/50-D-on-still-30s.txt | head -1 || true)
    if [ "${t30:-0}" -ge 25 ] && [ "$title30" != "Auto-paused" ]; then say "PASS  D1: auto-pause ON from Start, standing still 30 s: the timer runs (${t30} s) and the header says \"${title30:-?}\""
    else say "FAIL  D1: auto-pause ON from Start, standing still 30 s: timer ${t30:-none} s, header \"${title30:-?}\" (expected about 30 s, not Auto-paused)"; status=1; fi
    feed_stop
    for m in $(seq 4 4 200); do fix "$m"; sleep 0.8; done
    t_move=$(live_time); shot 51-D-after-moving
    if [ "${t_move:-0}" -ge $(( ${t30:-0} + 30 )) ]; then say "PASS  D2: then moving 200 m: ${t30} s → ${t_move} s (the standing start still counts)"
    else say "FAIL  D2: then moving 200 m: ${t30:-none} s → ${t_move:-none} s"; status=1; fi
    feed_start 200
    sw2=$(set_switch off); sleep 1
    t_off=$(live_time); shot 52-D-switched-off
    sleep 10; t_off10=$(live_time)
    if [ "$sw2" = "off" ] && [ "${t_off:-0}" -ge "${t_move:-1}" ] && [ $(( ${t_off10:-0} - ${t_off:-0} )) -ge 8 ]; then say "PASS  D3: switched off mid-run: ${t_move} s → ${t_off} s, then ${t_off10} s 10 s later (no reset to 0:01, keeps counting)"
    else say "FAIL  D3: switched off mid-run (switch ${sw2:-?}): ${t_move:-none} s → ${t_off:-none} s → ${t_off10:-none} s"; status=1; fi
    sw3=$(set_switch on)
    sleep 25
    t_a=$(live_time); sleep 15; t_b=$(live_time); shot 53-D-on-again-standing
    title_b=$(grep -oE 'Auto-paused|Running|Walking' /tmp/ui/53-D-on-again-standing.txt | head -1 || true)
    if [ "$sw3" = "on" ] && [ "$title_b" = "Auto-paused" ] && [ $(( ${t_b:-99} - ${t_a:-0} )) -le 2 ] && [ "${t_a:-0}" -ge "${t_off10:-1}" ]; then say "PASS  D4: switched on again while standing: Auto-paused, time holds (${t_a} s → ${t_b} s over 15 s), never back"
    else say "FAIL  D4: switched on again while standing (switch ${sw3:-?}): header \"${title_b:-?}\", ${t_a:-none} s → ${t_b:-none} s"; status=1; fi
    t_final=$(live_time)
    if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-3.yaml"; then
      saved=$(curl -fsS "http://127.0.0.1:54321/rest/v1/runs?select=moving_seconds&order=started_at.desc&limit=1" -H "apikey: $LOCAL_SERVICE_ROLE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_ROLE_KEY" | grep -oE '[0-9]+' | head -1)
      if [ -n "$saved" ] && [ $(( saved - ${t_final:-0} )) -le 3 ] && [ $(( ${t_final:-0} - saved )) -le 3 ]; then say "PASS  D5: saved time ${saved} s matches the screen (${t_final} s at Stop)"
      else say "FAIL  D5: saved time ${saved:-none} s, screen ${t_final:-none} s at Stop"; status=1; fi
    else say "FAIL  D5: Stop/save stopped"; shot 00-D-save; status=1; fi
    feed_stop
  else say "FAIL  D: run did not start"; shot 00-D-start; status=1; fi
else say "FAIL  D: run screen did not open"; shot 00-D-open; status=1; fi

# ---- A. lock-screen stats, 10+ minutes locked, R3 standing still, R0 Stop
adb logcat -G 16M >/dev/null 2>&1 || true
if start_run_autopause_off A; then
  adb logcat -c || true
  for m in $(seq 4 4 160); do fix "$m"; sleep 0.8; done
  adb shell input keyevent 26; lock0=$(date +%s); cpu0=$(cpu_ticks)
  : > lock-text.txt
  m=160; n=0
  while [ $(( $(date +%s) - lock0 )) -lt 660 ]; do
    m=$(( m + 4 )); n=$(( n + 1 )); fix "$m"; sleep 0.8
    if [ $(( n % 120 )) -eq 0 ]; then echo "$(( $(date +%s) - lock0 )) $(note_text)" >> lock-text.txt; fi
    if [ "$n" -eq 60 ]; then
      echo "--- RunLimeLock log after ~1 min locked"; adb logcat -d -s RunLimeLock:* 2>/dev/null | head -6 || true
      echo "--- JS lock-screen warnings after ~1 min locked"; adb logcat -d 2>/dev/null | grep -a -E "ReactNativeJS.*lock-screen" | head -3 || true
    fi
  done
  before_still=$(note_text)
  for i in $(seq 1 75); do fix "$m"; sleep 0.8; done
  after_still=$(note_text)
  lock1=$(date +%s); cpu1=$(cpu_ticks)
  feed_start "$m"
  adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard >/dev/null 2>&1 || true; sleep 3
  locked=$(( lock1 - lock0 ))
  posts=$(adb logcat -d -s RunLimeLock:I 2>/dev/null | grep -c 'posted' || true)
  say "INFO  locked for ${locked} s; replay ${m} m; notification samples (seconds after locking, text):"
  sed 's/^/INFO    /' lock-text.txt | tee -a result.txt
  say "INFO  standing still 60 s while locked: \"$before_still\" → \"$after_still\""
  say "INFO  notification updates posted while locked: ${posts}; app CPU while locked: $(( cpu1 - cpu0 )) ticks (1/100 s) = $(awk -v c=$(( cpu1 - cpu0 )) -v s="$locked" 'BEGIN { printf "%.2f", c / 100 / (s / 60) }') CPU-s per minute"
  echo "$(( cpu1 - cpu0 )) $locked" > cpu-on.txt
  # Voice coach (slice 6.28): a new install defaults to "Updates + motivation", spoken as "Updates only" until the owner
  # approves the motivation lines (voice.motivation_lines_approved, owner 14 Dec); every message logs once in the speech
  # patch ("speak"), and again when the phone's speech engine has finished it ("ended").
  spoken=$(adb logcat -d -s RunLimeVoice:* 2>/dev/null | grep -c 'speak chars' || true)
  ended=$(adb logcat -d -s RunLimeVoice:* 2>/dev/null | grep -c 'ended' || true)
  refused=$(adb logcat -d -s RunLimeVoice:* 2>/dev/null | grep -c 'refused' || true)
  say "INFO  voice coach while locked: ${spoken} messages sent to speech, ${ended} finished by the speech engine, ${refused} refused"
  if [ "$spoken" -ge 3 ] && [ "$ended" -ge 1 ]; then
    say "PASS  voice coach speaks with the screen locked (${spoken} messages over $(( m / 1000 )) km; the engine finished ${ended})"
  else
    say "FAIL  voice coach locked: ${spoken} messages, ${ended} finished (expected at least 3 and 1)"; status=1
  fi
  echo "--- RunLimeLock log (first and last lines)"; { adb logcat -d -s RunLimeLock:* | head -8; echo ...; adb logcat -d -s RunLimeLock:* | tail -4; } || true
  echo "--- JS warnings"; adb logcat -d | grep -E "ReactNativeJS.*lock-screen" | tail -5 || true
  kms=$(awk '{ print $0 }' lock-text.txt | grep -oE '[0-9]+\.[0-9]{2} km' | cut -d' ' -f1 | tr '\n' ' ')
  good=$(grep -cE '[0-9]+:[0-9]{2} · [0-9]+\.[0-9]{2} km · [0-9]+:[0-9]{2} /km' lock-text.txt || true)
  samples=$(wc -l < lock-text.txt)
  growing=$(echo "$kms" | awk '{ ok = NF >= 2; for (i = 2; i <= NF; i++) if ($i <= $(i - 1)) ok = 0; print ok }')
  if [ "$locked" -ge 600 ] && [ "$samples" -ge 4 ] && [ "$good" -eq "$samples" ] && [ "$growing" = "1" ]; then
    say "PASS  lock screen: ${samples} samples over ${locked} s locked all show time · distance · pace, and the distance grows ($kms km)"
  else
    say "FAIL  lock screen: locked ${locked} s, ${good}/${samples} samples with time · distance · pace, distances: ${kms:-none}"; status=1
  fi
  t_before=$(secs "$(echo "$before_still" | grep -oE '^[0-9:]+' || echo 0)"); t_after=$(secs "$(echo "$after_still" | grep -oE '^[0-9:]+' || echo 0)")
  if [ $(( t_after - t_before )) -ge 45 ]; then
    say "PASS  R3 (auto-pause off, standing still, locked): time kept counting (${t_before} s → ${t_after} s)"
  else
    say "FAIL  R3: time went from ${t_before} s to ${t_after} s while standing still locked (expected at least 45 s more)"; status=1
  fi
  shot 41-unlocked
  # Did anything crash or restart around the unlock? (crash buffer, the app's process, the lock-screen patch)
  echo "--- crash buffer"; adb logcat -d -b crash 2>/dev/null | tail -40 || true
  echo "--- app process and lock-screen patch (last 30)"; adb logcat -d 2>/dev/null | grep -a -E "AndroidRuntime|ActivityManager.*(${APP}|Killing)|RunLimeLock|LocationTaskConsumer|ForegroundService" | tail -30 || true
  echo "--- app pid now: $(adb shell pidof "$APP" 2>/dev/null)"
  sleep 2
  echo "--- activity lifecycle around the unlock (events buffer, last 20)"; adb logcat -d -b events 2>/dev/null | grep -a -E "wm_on_(create|destroy|restart|start|resume|stop|paused|top_resumed_lost)_called|wm_(create|destroy|finish)_activity|am_proc_(start|died)|am_kill|wm_relaunch" | grep -a -i "runlime" | tail -20 || true
  echo "--- configuration changes"; adb logcat -d 2>/dev/null | grep -a -iE "Config changes|handleConfigurationChanged|relaunch.*runlime" | tail -8 || true
  echo "--- JS run-tracker lines"; adb logcat -d -s ReactNativeJS:* 2>/dev/null | grep -a "run tracker" | tail -10 || true
  # Is the screen catching up after the lock (JS busy)? Two readings of the on-screen time 2 s apart, and the notification.
  sleep 2; say "INFO  R0 pre-tap: screen time $(grep -a -m1 -oE '[0-9]+:[0-9]{2}( |$)' /tmp/ui/41-unlocked.txt) then $(node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" 2>/dev/null | grep -a -m1 -oE '[0-9]+:[0-9]{2}( |$)'), notification $(note_text)"
  t_stop=$(date +%s)
  if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-3.yaml"; then
    say "PASS  R0: Stop → \"Stop run\" → summary within 2 s; run saved (\"Saved.\" $(( $(date +%s) - t_stop )) s after Stop)"
  else
    say "FAIL  R0: Stop/summary/save stopped"; shot 00-A-stop; status=1
    # Diagnostics: what is on screen, who has focus, is the keyguard still up, what JS said; then one manual retry.
    say "INFO  R0 screen text: $(tr '\n' ' ' < /tmp/ui/00-A-stop.txt | cut -c1-400)"
    say "INFO  R0 focus: $(adb shell dumpsys window 2>/dev/null | grep -a -m2 -E 'mCurrentFocus|mFocusedApp' | tr -s ' ' | tr '\n' ' ')"
    say "INFO  R0 keyguard: $(adb shell dumpsys window 2>/dev/null | grep -a -m3 -E 'mKeyguardShowing|mKeyguardOccluded|isKeyguardShowing|showing=' | tr -s ' ' | tr '\n' ' ')"
    echo "--- R0 JS log (last 25)"; adb logcat -d -s ReactNativeJS:* 2>/dev/null | tail -25 || true
    # Where did Maestro tap, and what screen did it see first? (its own log, newest test folder)
    mlog=$(ls -td "$HOME"/.maestro/tests/*/ 2>/dev/null | head -1)
    echo "--- R0 Maestro log (taps, hierarchy, retries) from ${mlog:-none}"
    grep -a -iE "tap|retry|no change|Stop|element" "${mlog}maestro.log" 2>/dev/null | cut -c1-300 | tail -40 || true
    echo "--- R0 input dispatcher"; adb shell dumpsys input 2>/dev/null | grep -a -iE "FocusedWindow|FocusedApplication|PendingEvent|RecentQueue|InboundQueue|TouchStates|TouchedWindows|dropped|ANR" | head -20 || true
    echo "--- R0 run screen time now vs just after unlock: $(grep -a -m1 -oE '[0-9]+:[0-9]{2}( |$)' /tmp/ui/41-unlocked.txt 2>/dev/null) → $(node "$GITHUB_WORKSPACE/scripts/android-screen-text.mjs" 2>/dev/null | grep -a -m1 -oE '[0-9]+:[0-9]{2}( |$)')"
    adb shell input keyevent 82 >/dev/null 2>&1 || true; sleep 2
    if maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-3.yaml"; then
      say "INFO  R0 retry after a menu key press (dismisses a leftover keyguard): Stop → summary → saved (counts as a FAIL above; this narrows the cause)"
    else
      say "INFO  R0 retry also stopped"; shot 00-A-stop-retry
    fi
  fi
  feed_stop
else
  status=1
fi

# ---- B. same run with lock-screen stats off (setting read at Start), for the battery note
if curl -fsS -X PATCH "http://127.0.0.1:54321/rest/v1/app_settings?key=eq.tracker.lockscreen_stats_enabled" \
     -H "apikey: $LOCAL_SERVICE_ROLE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_ROLE_KEY" -H 'Content-Type: application/json' \
     -d '{"value": false}' >/dev/null && start_run_autopause_off B; then
  for m in $(seq 4 4 80); do fix "$m"; sleep 0.8; done
  adb logcat -c || true
  adb shell input keyevent 26; lock0=$(date +%s); cpu0=$(cpu_ticks); m=80
  while [ $(( $(date +%s) - lock0 )) -lt 300 ]; do m=$(( m + 4 )); fix "$m"; sleep 0.8; done
  off_text=$(note_text); lock1=$(date +%s); cpu1=$(cpu_ticks)
  feed_start "$m"
  adb shell input keyevent 224; sleep 1; adb shell wm dismiss-keyguard >/dev/null 2>&1 || true; sleep 3
  posts=$(adb logcat -d -s RunLimeLock:I 2>/dev/null | grep -c 'posted' || true)
  say "INFO  setting off: notification \"$off_text\"; updates posted ${posts}; app CPU $(awk -v c=$(( cpu1 - cpu0 )) -v s=$(( lock1 - lock0 )) 'BEGIN { printf "%.2f", c / 100 / (s / 60) }') CPU-s per minute locked"
  if [ "$posts" -eq 0 ] && ! echo "$off_text" | grep -qE ' km'; then say "PASS  off switch: no notification updates with tracker.lockscreen_stats_enabled = false"; else say "FAIL  off switch: the notification still changed"; status=1; fi
  maestro test "$GITHUB_WORKSPACE/.maestro/checkin-run-3.yaml" >/dev/null 2>&1 || say "INFO  B: saving the comparison run stopped (not part of the check)"
  feed_stop
else
  say "INFO  B (battery comparison) skipped: the local setting could not be changed or the run did not start"
fi
curl -fsS -X PATCH "http://127.0.0.1:54321/rest/v1/app_settings?key=eq.tracker.lockscreen_stats_enabled" \
  -H "apikey: $LOCAL_SERVICE_ROLE_KEY" -H "Authorization: Bearer $LOCAL_SERVICE_ROLE_KEY" -H 'Content-Type: application/json' -d '{"value": true}' >/dev/null || true

# ---- C. RO: reopen after swipe-away and force-stop
if start_run_autopause_off C; then
  for m in $(seq 4 4 300); do fix "$m"; sleep 0.8; done
  adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3
  adb shell input swipe 540 1300 540 150 200; sleep 3
  adb shell input keyevent KEYCODE_HOME; sleep 2
  for m in $(seq 304 4 500); do fix "$m"; sleep 0.8; done
  adb shell am force-stop "$APP"; sleep 3
  adb shell monkey -p "$APP" -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1
  waited=0
  while :; do sleep 10; waited=$((waited + 10)); shot 42-reopened; if grep -q 'unfinished run' /tmp/ui/42-reopened.txt || [ "$waited" -ge 120 ]; then break; fi; done
  if grep -q 'unfinished run' /tmp/ui/42-reopened.txt && maestro test "$GITHUB_WORKSPACE/.maestro/swipe-away-save.yaml"; then
    say "PASS  RO: after swipe-away and force-stop, reopening shows the unfinished-run prompt and the run saves"
  else
    say "FAIL  RO: no unfinished-run prompt or the save stopped (screen text: 42-reopened)"; status=1
  fi
else
  status=1
fi

for f in /tmp/ui/*.png; do
  [ -e "$f" ] || continue
  n=$(basename "$f" .png)
  convert "$f" -resize 540x -quality 72 "/tmp/ui/$n.jpg"
  echo "=====SHOT $n BEGIN====="; base64 -w 0 "/tmp/ui/$n.jpg"; echo; echo "=====SHOT $n END====="
done
exit $status
