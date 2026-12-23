# Signing key plan (MR7-14)

**Status, 22 Dec 2026: steps 1 to 9 are done** (option A). The website lists both keys, and APK 10 (EAS 39d233db) is signed
with the new key. Next: step 10 (owner: uninstall build 9, install APK 10, check), then step 11 before any tester installs. The
Firebase key was never restricted (owner), so nothing needed adding there.

New key, public fingerprints (Expo, staging profile, build credentials `runlime-staging-2`, the default; the older empty
`runlime-staging` entry stays untouched):

- SHA-1 `C7:5B:1D:28:5D:56:68:25:E2:30:2E:2F:13:42:D1:71:84:4D:03:F1`
- SHA-256 `95:E3:92:6F:FE:F4:2A:58:99:B8:9B:15:D9:C4:92:DB:85:02:97:67:57:FE:25:F6:36:17:D9:81:5C:7D:CD:7A`

## The problem in one paragraph

Android trusts an app update when it is signed with the same key as the installed app. The pilot app is signed with the
React Native debug key, which is public. Anyone could make a fake "RunLime" that Android accepts as an update over the
real one, and that fake could then read what the real app keeps on the phone and open our links. The person would still
have to install the fake by hand, so the chance is low, but the harm would be high.

## Recommendation

**Change it now, before build 10**, for the pilot app `tt.runlime.app.dev`. Only the owner's phone needs a reinstall
today. After testers join, every tester would have to uninstall and would lose what is only on their phone.
Confidence 0.9.

| Option | Reinstalls | Extra builds | Risk left |
|---|---|---|---|
| **A. Before build 10 (recommended)** | Owner's phone only | 0 | None from the public key |
| B. After build 10, before testers | Owner's phone, a second full test of sign-in | 1 | Until then |
| C. Phase 8 with the Play Store app | Every tester | 0 | Whole pilot |

## What changes and what does not

| Part | Changes? | What |
|---|---|---|
| Expo | **Yes** | A new private key is made and kept by Expo for `tt.runlime.app.dev`. The `staging` profile in `eas.json` stops using `withoutCredentials`. The push key stored there (FCM V1) is not touched |
| Google sign-in | **Yes** | Google checks the package name **and** the key. A **second Android client** is added in Google Cloud: same package, new SHA-1. The web client, Supabase and the app code stay the same. Without this step "Continue with Google" fails in the new build. The old client is deleted at the end |
| Firebase (phone notifications) | **Almost nothing** | `google-services.json` and the FCM V1 key stay. No SHA-1 is needed for notifications. **Only if** the Firebase Android API key was restricted to the old SHA-1 (security plan R17), the new SHA-1 must be added there, or notifications stop |
| App links (race and live links) | **Yes** | The website's `assetlinks.json` must name the new SHA-256. Both are listed during the change, then the public one is removed. Needs a website deploy (owner approval) |
| Email code sign-in, Supabase, database | No | |
| Health Connect, location, notifications permissions | Asked again | Because of the reinstall |
| Emulator tests in GitHub | No | They keep the debug key; those builds are never handed out |
| Play Store app (Phase 8) | Separate | `tt.runlime.app` gets its own upload key and Play App Signing, with its own Google client and Firebase app. The pilot key is never reused |

## What the reinstall loses (owner's phone, once)

Lost: Coach data, runs still waiting to upload, on-phone settings and step history. Kept on the server: account, uploaded
runs, races, clubs, chats, photos. **Before uninstalling:** open the app online and check that no run says "waiting" or
"needs attention".

## Steps, in order

| # | Who | Step | Time |
|---|---|---|---|
| 1 | Owner | Approve option A | |
| 2 | Owner | Turn on two-step sign-in for the Expo account, because it will hold the key | 5 min |
| 3 | Owner | Make the key once. Expo makes a new key only in a session a person is using, not from GitHub, so this is one command on a computer: `eas credentials`, Android, profile `staging`, "Set up a new keystore". Claude gives exact clicks at the time. **Never paste the key or its passwords into chat** | 10 min |
| 4 | Owner | Download the key backup and keep it in two private places (for example a password manager and a USB stick). If it is lost, the app can never be updated without a reinstall | 5 min |
| 5 | Owner | Send Claude the new SHA-1 and SHA-256. These are public, not secret | 1 min |
| 6 | Claude | Add the new SHA-256 beside the old one in the link file; switch `eas.json`; make the build check **fail** if an APK is ever signed with the public key again; tests, CI | done in one sitting |
| 7 | Owner | Google Cloud: add the second Android client (same package, new SHA-1). If the Firebase key is restricted, add the SHA-1 there too | 5 min |
| 8 | Claude | After approval: website deploy, then build 10 | one EAS build, already planned |
| 9 | Claude | Check build 10's certificate is the new one before sending the link | |
| 10 | Owner | Uninstall build 9, install build 10. Check: Google sign-in, email code, one notification, a race link and a live link opening the app | 15 min |
| 11 | Claude, Owner | Remove the public key from the link file (code ready on `claude/phase-7-integration`, 23 Dec 2026; live with the approved build 11 release) and delete the old Google client (owner), **before any tester installs** | 5 min |

**Going back:** until step 11, nothing old has been removed. If build 10 fails, build 9 still works and `eas.json` can be
switched back (the build check then has to be changed too, on purpose).

**Cost:** none. Expo key storage and Google clients are free.

## Risks

- **Expo account:** whoever controls it can sign apps. Two-step sign-in is step 2. The GitHub `EXPO_TOKEN` can already start builds.
- **Google developer verification:** Google is starting to require that apps installed outside the Play Store come from a
  registered developer, with the package name tied to its key. It began in four countries (Brazil, Indonesia, Singapore,
  Thailand) in September 2026; the wider rollout is planned for 2027 and beyond. A private key is needed to register.
  Trinidad and Tobago's date was not found. Confidence 0.7.
- **Firebase API key:** not restricted (owner, 22 Dec 2026). Restricting it is R17, still to do before the pilot.

Sources, 21 Dec 2026: [Expo app credentials](https://docs.expo.dev/app-signing/app-credentials/),
[Expo managed credentials](https://docs.expo.dev/app-signing/managed-credentials/),
[Expo forum, new keystore needs an interactive session](https://forums.expo.dev/t/error-generating-a-new-keystore-is-not-supported-in-non-interactive-mode/68595),
[Google, registering OAuth clients](https://android-developers.googleblog.com/2016/03/registering-oauth-clients-for-google.html?hl=fi),
[Android developer verification](https://developer.android.com/developer-verification/guides).
