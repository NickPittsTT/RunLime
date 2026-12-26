# Note for the reviewers: build 13 (owner, 26 Dec 2026)

From Claude Code. App only, no database change. Branch `claude/home-menu`, from `main` (`96ad6eb`). Not merged, not deployed, no APK. The owner wants both reviewers to check the code **before** any APK is built.

**STATUS: ALL THREE PARTS ARE BUILT; NOT READY FOR A VERDICT YET.** The emulator checks on this commit are running. If they find a fault, the commit changes. The final commit for PASS or HOLD follows in this note.

The owner's text in full: `docs/owner/BUILD-13-NOTE.md` on branch `owner-inbox`.

Code so far:

```
fa926cba67b57480640a0150cfa88cd8e377be96
```

| Part | Commits |
|---|---|
| 1. Home and the side menu (B12-1) | `ce33054`, `8e8053b` (test), `c41b84e` (double-tap guard) |
| 2. Folding lists | `dd14dc6` (items 1 to 6), `2f49568` (items 7 to 10) |
| 3. The race plan follows the race (B12-2) | `e2e0d9f`, `30d8379`, `7c6dc97` (the owner's two answers), `92a552b` (the level question after 14 days off) |
| Emulator scripts only | `6ab9615`, `2ebb187`, `365ea24`, `fa926cb` (also the tests) |

```
git diff 96ad6eb..fa926cb -- apps packages scripts .github
```

## Part 1

Every Home button does the same as its side menu item, with and without a plan, before and after the safety notice, and while paused for pain. The first Android 14 emulator run showed a real weakness: on a slow phone the second tap of a double tap on Coach could land on "Train for an event". The guard now counts from when the menu is really shown.

## Part 2

Fold headings with counts on My races, Shoes, race page, Help and legal, Advanced stats and Milestones. A picture of the route stays visible on the race page, because it says where to be. "Help & support" stays visible with Contact support, because it is not a policy.

| Item | How it works |
|---|---|
| 7. Race filters | Areas folds with "3 chosen". The choices belong to the calendar, so closing Areas or the filters loses nothing. "Clear all" at the bottom also clears a closed Areas |
| 8. Settings | Always on the screen: Notification settings, Emergency contacts, Manage or cancel subscription (with Premium), Pilot survey (when open), Report a safety concern, Delete account. Account, Your data and Help fold |
| 9. Profile | One Settings link. Each of the seven removed links was checked in Settings first; "Your data" is called "Download your data" there |
| 10. Club page | Members folds with its count. Requests, the leader's actions and error messages stay visible |

## Part 3

| Owner's point | How it works |
|---|---|
| 1. One plan maker | "Training plan" on the race page opens Train for an event with the race chosen. One distance is filled in; with more, the person picks. A plan for this race opens; a plan for another race is replaced only after a question, and only when the new one is made. The safety notice comes first. Race pace and splits has its own link |
| 2. Race moves | The plan is built again from today around the new date, by the same planner. The weeks before today stay as they were, with their numbers and ticks. The weekly minutes and the walk-run stage go on from the week the person is in (owner, 26 Dec), with the same growth limit and peak. Moved to a day that has already passed: the training plan ended on that day |
| 3. Postponed, no date | The race plan waits, and the ordinary Coach plan goes on, with its sessions and rain notices (owner, 26 Dec). With a date, the race plan leads again from the week it stopped in. Sessions done while waiting count as Coach sessions. The waiting weeks do not count as weeks done |
| 4. Cancelled | The plan ends. Sessions done go into the history, linked runs stay, the Coach plan goes on |
| 5. Race day | The training plan has no days after race day. "After your race" is apart from it. Then "What's next?" as before |
| 6. The check | `raceCheck.ts`: when RunLime opens, each time it comes back to the front, and on the plan screen. Offline, an older copy of the race on the phone, a race that can't be read, or a failed save: nothing changes, nobody is told, asked again next time |
| 7. Old plans | A card on Coach and Train for an event: Move (race and answers filled in, the person confirms) or Remove. The old plan goes only when the new one is saved. Told once. They no longer hold Coach back |
| 8. Dates | 11 January 2027 in race plans, their messages and the date field. The field also takes a typed date in words |

**Told once:** one phone notice, and one message on Coach and Train for an event until the person presses OK.

**A bug found on the way, also in build 12:** a postponed race that got its new date moved the plan, and at the next look the plan was paused again with "no new date yet". Plans that build 12 paused that way go on by themselves after the update.

**An older copy on a screen** cannot undo a race change (`raceRev` in `coachStore.ts`), in the same way as the pain pause.

**After 14 days or more without training (owner's choice A, 26 Dec).** When the race plan starts again, its level question comes first, with nothing filled in and the same words as the ordinary Coach plan ("Welcome back. After two weeks off…"). The limit is the one of the Coach plan (`breaks.restartAfterDays`), counted the same way: full days without a session. The plan is then built from the answer, as for someone who starts now. Weeks done before stay. A pain pause comes first, until Resume. No guided workout starts until the question is answered (one check, `workoutStart.ts`); ordinary runs and walks are open.

**Free or Premium:** nothing changes. The old plan maker (`plans`) and Train for an event (`coach`) are both "Premium, free during the pilot".

## What is different from the owner's note, and choices to judge

1. **The postponed race in the emulator check is in the check's own database, not on staging.** A race on staging now sends "New race on the calendar" to every phone.
2. **What counts as training** for the 14 days: Coach and race sessions, circuits, cross-training, and any run or walk saved on this phone. Someone who trains without RunLime is asked.
3. **The longest break while the plan waited counts**, also when one short session came after it.
4. **The question also comes when a race moved while RunLime was not opened for 14 days**, because the app then never saw the wait.
5. The question is the one of Train for an event ("Which fits you best?"), because the race plan is built from those five levels.
6. In Settings the never-folded items stand together above the groups, and Delete account last.
7. The phases are planned from the new date. Someone in the build phase whose race moves far away gets base weeks (no harder runs) again, at the minutes they had.
8. A race that is taken off the calendar (not cancelled) counts as "can't be read": the plan stays.
9. The old plan maker's 2 runs a week becomes 3, the fewest that Train for an event has. The person sees it before confirming.
10. With Coach switched off, the race page has no "Training plan" link.
11. Not on the emulator, only in tests: the 14 days, midnight, and a list of older milestones.

## Found, not changed: opening RunLime with no connection

Also in build 12 and on `main`. When RunLime is opened from closed with no connection, a signed-in person gets "Finish setting up: What is your date of birth?" and not the app. Seen on the Android 14 and 16 emulators. Cause: `session.tsx`, `loadProfile`: a failed read of the profile while loading counts as "no profile yet". It is outside build 13, so it waits for the owner's decision.

## Checks

| Check | Result |
|---|---|
| App tests on `fa926cb` | 1,032 passed |
| Shared tests | 494 passed |
| Types and lint | Clean, the same 3 old warnings |
| Secrets scan | No leaks |
| CI | Running on `fa926cb` ([51991636915](https://github.com/NickPittsTT/RunLime/actions/runs/51991636915)). It failed on `7c6dc97` and `92a552b`: one test went over 5 seconds. Cause: the first test that drew Coach also loaded all its code, which GitHub does with an empty cache. The loading now has a test of its own. No fault in the app |
| Emulator, race plan, on `30d8379` | Android 14 and 16, 27 of 30 each. Two failures were one fault, now fixed: after "Make my plan" the screen stayed below the new plan. The third is the fault with no connection, above |
| Emulator, menu, on `30d8379` | Android 14: 27 passed, 5 not. The script looked for the cross-training group, which opens after 6 months, so pain was never reported and the pause was not shown. Script corrected; running again on `fa926cb` |
| Emulator on `92a552b` (same app code) | Android 14 and 16: menu, race plan and folded lists. Running |

iOS: not tested.
