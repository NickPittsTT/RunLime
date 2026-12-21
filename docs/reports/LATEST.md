# Message 2026-12-20-05: menu option B, "Share a race photo", Phase 6 test APK build 9 (21 Dec 2026, Port of Spain)

> **Update 21 Dec (message 21-08): the owner signed off Phase 6 on this build 9.** Phase 7 reports continue in `docs/reports/PHASE7-LATEST.md`.

> **Install the Phase 6 test APK (build 9):**
>
> ```
> https://expo.dev/artifacts/eas/rtB7MAI1G-hyF9EYjWiNpnP3Pm6sjXqAw6CXzJhivz4.apk
> ```
>
> - Expo build `b5fe22be` (Android build **9 of 15** this month), made from `main` at `f62c1c5`. It talks to **staging**.
> - **Uninstall the old RunLime app first**, then open the link on your phone.
> - **What to test:** `docs/phase-6/RETEST.md`. Rows marked **NEW**, **CHANGED** or **RETEST** are the focus: C1, C1b-1 to C1b-4, C5, S1 (Home shortcuts), PH (photo wording), PF (profile logo), WL (website location), W2 (sample CSV) and OR.
>
> **In this APK:**
> - the timer fix (Auto-pause on from Start, and standing still with few GPS updates);
> - the profile logo plaque (the landscape banner is gone);
> - menu option B, the shortcuts row on Home;
> - "Share a race photo" / "Share".
>
> The website fixes (location button, sample CSV) are already live on staging.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 1. Message 2026-12-20-05, item by item

| Item | Done |
|---|---|
| 1. Menu option B, merged into `phase-6` with its tests | Merged `claude/menu-option-b` (`2dc4361`). The side menu is unchanged. App tests 349/349, including the shortcuts test (each chip opens its screen). **High** |
| 2. Photo wording "Share a race photo" / "Share" | Race photos screen: "Share a race photo" button at the top. Race page: "Share your photo from this race". Profile: "Share a race photo". Upload screen: title "Share a race photo", button "Share". **One choice for you:** item 1 lists the Home chip as "Share a photo"; I used **"Share a race photo"** there too, to match item 2 (`d45f6b3`). One line to switch back if you prefer the shorter label. |
| 3. One APK after CI and the emulator checks | Built only after every check below passed. Link at the top. RETEST.md updated (section 3). |
| 4. Steps in the legal draft | Nothing done (already done by the Phase 7 chat, C-08). |
| 5. `claude/phase-7-integration` | Left alone. |

## 2. Checks before the APK (what was and was not tested)

| Check | Result |
|---|---|
| CI on `f62c1c5` (the APK's code): secret scan, lint, typecheck, unit tests, pgTAP, Security Advisor, website end-to-end | **success** (50705308542). **High** |
| Graphics screens light and dark, incl. Home with the shortcuts row, profile plaque (normal and 360 dp), logo, chat, heat guide, feedback | **PASS** (50705338904). **High** |
| Photo screens (Race photos with "Share a race photo" at the top, upload screen with "Share", race gallery, profile) | **PASS** (50705349828). **High** |
| Phase 6 run check (GitHub-built APK) | **All PASS** (50705327342). **High**: <br>• D1: Auto-pause on from Start, standing 30 s: 44 s, "Running" <br>• D2–D4: the time counts the standing start, doesn't reset when switched off, holds when switched on while standing <br>• D5: **saved 315 s = screen 315 s** <br>• Lock screen: 722 s locked <br>• R3, R0, RO, off switch, voice coach while locked |
| APK checks on the Expo build (secret scan, permissions, native patches, signing) | **PASS** (Mobile build logs run 50713226536): no secrets found; permissions COARSE + FINE location and FOREGROUND_SERVICE_LOCATION, no background location; native patches present; Firebase project runlime-a3849; signing SHA-1 unchanged (`5E:8F:…:F6:25`). **High** |
| Emulator check on this exact Expo APK | **6/6 PASS** (run 50716300036): "too far" 2 km out; checked in next to the pin; live distance 1.00 km for 1.00 km; lock-screen notification grows 0.54 → 0.92 km with the screen off; Stop → summary within 2 s; "Saved."; the run, check-in and "too far" attempt are on staging. <br>**The first try failed (run 50713766601) because of the test, not the app.** The screen showed 1.00 km, but the test's screen reader gave up while the timer ticked. With the replayed route over and no GPS, the app correctly showed "Recording stopped" after 30 s (C2), which hid Stop. The check now keeps sending GPS at the finish until Stop, like a phone does, and reads the screen another way when the first fails (`7f226b8`). **No app change; same APK.** **High** |
| Not tested | iOS; your phone (that's the retest); the live staging website from here (blocked from this environment). |

![Build 9 code: Home shortcuts light and dark, Race photos with "Share a race photo", upload screen with "Share"](img/build9-home-photos-2026-12-21.jpg)

## 3. RETEST.md changes

- Title and "What changed since APK 611ab294" at the top.
- **RETEST** C1; **NEW** C1b-1 to C1b-4; **CHANGED** C5.
- **NEW** S1 (Home shortcuts), PF (profile logo), WL (website "Use my current location"), W2 (sample CSV: download, preview, **don't save it on a real race**).
- **CHANGED** PH (Share a race photo / Share).
- OR stays as it was (official results, "This is me"); W2 covers the sample CSV.

## 4. Credentials and settings

- **Public build sync** (the documented exception): the "Mobile dev build" workflow set four values in Expo's environment for this build:
  - `EXPO_PUBLIC_SUPABASE_URL`
  - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
  - `EXPO_PUBLIC_WEB_URL`
  
  These are public values that ship in every app. **High**
- Nothing else was created, changed or deleted. **High**

## 5. `main` and staging

- `main` = `7f226b8` (the APK's app code `f62c1c5` plus the emulator-check fix).
- The website was redeployed from `main` by its usual workflow; this push changed shared code only, no website change.
- No database change in this round.

## 6. Questions

None. Please run the retest on build 9.
