# Note for the reviewers: the RL icon on notices (NI-1, owner, 26 Dec 2026)

From Claude Code. One small commit directly on the approved `f9bea2f`, which is `main` now. Not merged, no APK. It needs a PASS from both reviewers; the owner has said yes to the merge and to ONE APK (build 12) after that.

Verdict, each reviewer on their own branch, one of:

```
PASS 96ad6eb269ae792828a7567fcaead90c9c469724
```

```
HOLD 96ad6eb269ae792828a7567fcaead90c9c469724
```

```
git diff f9bea2f..96ad6eb
```

Branch: `claude/notification-icon`. No database, website or native patch change.

## What changed

| File | Change |
|---|---|
| `apps/mobile/assets/notification-icon.png` | The owner's file from `owner-inbox`, unchanged: 96 x 96, one colour, clear background |
| `apps/mobile/app.config.ts` | `expo-notifications` gets this icon. The green #3F7D0F was already set |
| `buildConfig.test.ts` | Fails when the icon is missing, is another file, or the green changes |
| `check-native-patches.sh` | Fails when a built APK lacks the icon in any of Android's five sizes, or does not name it for notices. Runs on every APK, Expo's too |
| `android-phase7-lockscreen.sh`, `android-ui-check.yml` | New check `phase7-icon`: the notices below, with screenshots. `phase7-lockscreen` itself is as it was |

Logo, app icon and splash are as they were.

**Why this is enough for every notice:** the standard Expo setting writes the icon under one name and names it in the app's manifest, for Google's library and for Expo's own. RunLime's own native notices (recording, Emergency, emergency link, "Your phone closed RunLime", rainy days) already looked for that name and fell back to the app icon. Nothing in it depends on the phone maker.

## Checks, all on exactly `96ad6eb`

| Check | Result |
|---|---|
| CI [51968868268](https://github.com/NickPittsTT/RunLime/actions/runs/51968868268) | Green: 907 app, 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Icon, Android 14 [51968870495](https://github.com/NickPittsTT/RunLime/actions/runs/51968870495) | 10 of 10 |
| Icon, Android 16 [51968872398](https://github.com/NickPittsTT/RunLime/actions/runs/51968872398) | 10 of 10 |
| Red | Without the file, and with the old setting, the test fails. The APK check fails on a stand-in APK without the icon |

The emulator check reads from Android which icon each notice has: new race, reminder and chat (drawn by Google's library), a race notice while RunLime is open (drawn by Expo), the run being recorded with its Emergency card, and the emergency link.

**Not shown on an emulator:** "Your phone closed RunLime" and the rainy-day notice. They look up the same icon by the same name (read in the code). Not tested on a real phone. iOS not tested; it uses the app icon.

**Kept:** the Emergency card has the RL letters on red, not green. The red was there before and sets it apart.

## Screenshots

New race on the lock screen and in the list, then a run being recorded on both. The words "Newrace" are the check's.

![Android 14](notification-icon/android-14-screens.png)
![Android 16](notification-icon/android-16-screens.png)

Top bar: new race, chat, a run, an emergency link.

![Android 14, top bar](notification-icon/android-14-top-bar.png)
![Android 16, top bar](notification-icon/android-16-top-bar.png)
