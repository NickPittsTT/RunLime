Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Platform review · 19 December 2026

**No hardware pass on either platform.** Implemented means code is present, with no claim of native verification. Blocked means a required build, capability, data source or approval is missing. Verified below applies only to the named non-device checks. Android pilot sequencing remains unchanged. Nicholas and the Main Reviewer decide any iOS pilot or schedule change and all exceptions.

| Feature | Android | Apple iOS | Evidence and next check |
| --- | --- | --- | --- |
| 1 Plans | Implemented | Implemented | Shared plans tests and planStore. Check SecureStore restore, account changes, postponed races and offline TT dates on both. |
| 2 Guided workouts | Implemented | Implemented | Phase7 and VoiceCoach. Check cue timing after pause, delayed fixes, locked phone, interruption and music. iOS silent mode can suppress speech. |
| 3 Pace | Implemented | Implemented | RaceAndSuggest and racePacePlan. Complete supplied heights survive decoding. Confirm permitted real course, gaps, rounding and heat. |
| 4 Stats | Implemented | Implemented | Shared stats and Phase7. Compare TT history and estimates with known eligible races and sparse offline data. |
| 5 Access | Implemented | Implemented | access.test and Feature. Exercise offline start, settings refresh, store-specific management links behind disabled switch, no payment prompts. |
| 6 Screens | Implemented | Implemented | RaceDetailView, training, run and advanced. Check stack navigation, large text, dark mode, TalkBack and VoiceOver. Inherited iOS lock-screen figures blocked. |
| 7 Live | Implemented | Implemented | LiveMap and Phase7 mock camera, competing requests and revocation. Verify actual background updates, pin follow, offline expiry, share sheet, links and deletion on two accounts. |
| 8 Smart alerts | Implemented | Implemented | Existing inbox routes by event_id or club_id. SQL tests pending. Verify permission changes, token refresh, delivery and cold-start navigation through Expo on each OS. |
| 9 Workout import | Blocked | Blocked | Kotlin and Swift adapters discovered only. Check supported OS, capability, consent and overlapping sessions against provider UI. |
| 10 Personalisation | Implemented | Implemented | FinisherCard and Phase7. Check image sharing, theme contrast, hidden badges and profile visibility. |
| 11 Clubs, teams and organiser tools | Implemented | Implemented | ClubTools and website EventTools. Verify membership and small groups. Web-only tools need mobile Chrome and Safari date entry, MFA and expiry checks. Native organiser UI is out of scope. |
| 12 Music | Implemented | Implemented | Linking uses user-selected player schemes. Check installed and absent players, return to tracker, call interruptions and in-car audio. No API integration. |
| 13 L7 | Not applicable | Not applicable | Drafts only. Counsel must review the actual data inventory and platform notices. |
| 14 Daily steps | Blocked | Blocked | stepHistory, Steps and HealthReader pass synthetic checks. Native overlap, TT boundaries, device capability, restart and revocation remain unverified. |
| 15 Personal Coach | Review component only | Review component only | Shared TT planner, synthetic React Native tests under each OS value. No mobile route or production activation. Verify accessibility, one-preview data choice, foreground transitions, account change and manual planning on both devices after approval. |

Review 005 follow-up uses the same Coach and club components on both platforms. Mocked Android and iOS cover manual choices and optional history. Additional React Native fixtures exercise account revisions, invalidation and TT Sunday rest. Neither phone OS has a production coverage provider. Check both with real signed clients before activation, including two phones on one account, offline sync, a later race, cancellation, app switching and screen reader announcements. Verify old clients withhold unfamiliar club bands and new clients withhold legacy exact totals.

The new workout adapter requires matching native code. Basic viewing requests exercise and distance. Heart samples require a distinct choice each time even if permission already exists. Confirm no heart query after switching back to basic, denial, regrant, background interruption and signed-device behaviour. Check steps disconnect during a delayed save. Native discovery cannot validate code compilation or runtime permissions.


## 19 December follow-up

Both platforms use the same plan replay, TT dates, First 5K choices and rounded split display. Session references stay in existing account-scoped SecureStore. Tracker save carries the link across pause and recovery without adding fields to upload payloads. Platform-neutral tests exercise the mobile flows with mocked storage and navigation. No new native API is required. Neither platform has a hardware pass. Repeat the device steps in INTEGRATION including a real course, locked voice cues, secure storage failure, sign-out, offline movement across weeks and the TT Sunday boundary.

## Inherited experience and release risks

- app/_layout.tsx protects the app stack with ready status. Profile setup and the existing 18+ rule remain in force. Check direct links before sign-in, incomplete profiles, underage rejection, sign-out and deletion. Apple sign-in uses the native nonce flow. Google iOS needs its registered client and URL scheme. No identity settings changed.
- Calendar and check-in share event data and Expo foreground location. Test approximate or reduced accuracy, denial and offline reuse. The check-in RPC remains authoritative. Check MapLibre attribution, pan, marker follow and map provider traffic on each platform.
- tracker.ts starts in the foreground. Android uses a visible service. iOS uses the existing background location mode and indicator. Test actual When In Use behaviour, locked screen, low-power modes, OS termination, recovery, GPS drift and stop. Never promise collection after force quit. The Android notification patch has no iOS equivalent for live lock-screen figures. The run screen discloses this. Refer inherited lock-screen behaviour to the Main Reviewer before any native extension.
- Voice uses expo-speech. Android ducking cannot establish iOS behaviour. Check speaker, silent switch, wired and Bluetooth audio. Push uses an Android channel and platform-specific token registration. Existing platform credentials and distribution configuration need the authorised team. No accounts configured here.
- Private plans and preferences use SecureStore. Check Keychain persistence across reinstalls, device lock and sign-out failures, Android backup exclusions, deletion, rapid account switching and restored sessions. OS health access belongs to the device app and can outlive a RunLime account. Each account must choose to connect its own device.
- Check export, blocking, hidden profiles, race-only rankings, large type, button reading order and light/dark contrast. Test actual 18+ accounts on physical phones under the approved process. No simulator, screenshots, browser assertion or native permission tests were available here.

## Platform commands

| Command | Result |
| --- | --- |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform android | Exit 0. tt.runlime.health.RunLimeHealthModule discovered. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform apple | Exit 0. RunLimeHealth pod and RunLimeHealthModule discovered. |
| adb devices | Exit 127, adb unavailable. No Android SDK or phone established. |
| gradle --version | Exit 127, Gradle unavailable. No generated Android host project. |
| xcodebuild -version | Exit 127, Xcode unavailable on this Linux host. |
| xcrun simctl list devices | Exit 127, xcrun unavailable. |
| pod --version | Exit 127, CocoaPods unavailable. |
| maestro --version | Exit 127, Maestro unavailable. |
| pnpm --filter @runlime/mobile test --runInBand Steps.test.tsx HealthReader.test.ts | Exit 0. 5 tests, 2 suites. Android and iOS branches mocked. |
| pnpm --filter @runlime/mobile test --runInBand Phase7.test.tsx | Exit 0. 14 tests, 1 suite. |

The local module uses the existing Expo bridge and OS frameworks. See [health requirements](PLAY-HEALTH.md) and [integration checklist](INTEGRATION.md). No external builds, dependencies, entitlement activation, signing or paid services.
