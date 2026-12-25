#!/usr/bin/env bash
# Fails if an APK doesn't contain RunLime's native patches (patches/expo-location@*.patch, patches/expo-speech@*.patch, patches/expo-notifications@*.patch).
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
exit "$missing"
