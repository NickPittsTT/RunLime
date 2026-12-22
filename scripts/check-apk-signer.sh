#!/usr/bin/env bash
# Is this APK signed with RunLime's own pilot key? Usage: check-apk-signer.sh app.apk
# Exit 0 = yes; 3 = signed with the PUBLIC React Native debug key; 1 = any other key, or not readable (MR7-14, D-14).
# Fingerprints are public (they are in every APK). The key itself is only on Expo and in the owner's backups.
set -uo pipefail
PILOT_SHA256=95:E3:92:6F:FE:F4:2A:58:99:B8:9B:15:D9:C4:92:DB:85:02:97:67:57:FE:25:F6:36:17:D9:81:5C:7D:CD:7A
PUBLIC_SHA256=FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C

signer=$(ls -d "${ANDROID_HOME:-/nonexistent}"/build-tools/*/apksigner 2>/dev/null | sort -V | tail -1)
[ -n "$signer" ] || { echo "SIGNING CHECK FAILED: apksigner not found"; exit 1; }
certs=$("$signer" verify --print-certs "$1") || { echo "SIGNING CHECK FAILED: the APK's signature is not valid"; exit 1; }
# Every signer counts. apksigner prints lowercase hex without colons; Google Cloud and assetlinks want AA:BB:…
prints() { echo "$certs" | grep "certificate $1 digest" | sed 's/.*digest: *//' | tr 'a-f' 'A-F' | sed 's/../&:/g; s/:$//' | sort -u; }
sha256=$(prints SHA-256)
echo "Signing SHA-1: $(prints SHA-1 | paste -sd' ' -)"
echo "Signing SHA-256: $(echo "$sha256" | paste -sd' ' -)"
if echo "$sha256" | grep -qx "$PUBLIC_SHA256"; then echo "SIGNING CHECK FAILED: signed with the PUBLIC debug key. Do not install or share it."; exit 3; fi
if [ "$sha256" != "$PILOT_SHA256" ]; then echo "SIGNING CHECK FAILED: not RunLime's pilot key. Do not install or share it."; exit 1; fi
echo "Signing check: RunLime's own pilot key"
