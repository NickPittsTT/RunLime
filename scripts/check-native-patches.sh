#!/usr/bin/env bash
# Fails if an APK has no icon for notices (NI-1), or doesn't contain RunLime's native patches (patches/expo-location@*.patch, patches/expo-speech@*.patch, patches/expo-notifications@*.patch).
# Expo SDK 57 ships modules precompiled; without `expo.autolinking.android.buildFromSource` in apps/mobile/package.json
# the patched Kotlin sources are silently ignored (found 14 Dec 2026: the lock-screen and speech patches never ran).
# Usage: scripts/check-native-patches.sh path/to/app.apk
set -euo pipefail
apk="$1"
missing=0
for marker in RunLimeLock RunLimeVoice RunLimeEmergency RunLimeRaceNews; do
  n=$(unzip -p "$apk" 'classes*.dex' | grep -a -c "$marker" || true)
  if [ "$n" -eq 0 ]; then
    echo "::error::APK has no '$marker' code: the native patch was not compiled in (check buildFromSource)"
    missing=1
  else
    echo "native patch present: $marker"
  fi
done
# NI-1: the icon of every notice, in all five sizes, and named in the manifest for notices that Android draws itself.
aapt2=$(ls -d "$ANDROID_HOME"/build-tools/*/aapt2 | sort -V | tail -1)
sizes=$("$aapt2" dump resources "$apk" | awk '/^ *resource /{on=($3=="drawable/notification_icon")} on && /\((m|h|xh|xxh|xxxh)dpi/{n++} END{print n+0}')
named=$("$aapt2" dump xmltree --file AndroidManifest.xml "$apk" | grep -c -E 'com.google.firebase.messaging.default_notification_icon|expo.modules.notifications.default_notification_icon' || true)
if [ "$sizes" -ge 5 ] && [ "$named" -ge 2 ]; then echo "notification icon present: $sizes sizes"; else
  echo "::error::APK has no notification icon ($sizes of 5 sizes, $named of 2 manifest entries): notices would show a blank square"
  missing=1
fi
exit "$missing"
