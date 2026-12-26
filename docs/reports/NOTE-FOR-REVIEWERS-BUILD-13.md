# Note for the reviewers: build 13 (owner, 26 Dec 2026)

From Claude Code. App only, no database change. Branch `claude/home-menu`, from `main` (`96ad6eb`). Not merged, not deployed, no APK. The owner wants both reviewers to check the code **before** any APK is built.

**STATUS: ALL FOUR PARTS ARE BUILT; NOT READY FOR A VERDICT YET.** The emulator checks on this commit are running. If they find a fault, the commit changes. The final commit for PASS or HOLD follows in this note.

The owner's text in full: `docs/owner/BUILD-13-NOTE.md` on branch `owner-inbox`.

Code so far:

```
7d40ea556ebf565bf26e13c4ebccaf5205f2af4d
```

| Part | Commits |
|---|---|
| 1. Home and the side menu (B12-1) | `ce33054`, `8e8053b` (test), `c41b84e` (double-tap guard) |
| 2. Folding lists | `dd14dc6` (items 1 to 6), `2f49568` (items 7 to 10) |
| 3. The race plan follows the race (B12-2) | `e2e0d9f`, `30d8379`, `7c6dc97` (the owner's two answers), `92a552b` (the level question after 14 days off) |
| 4. Opening without a connection (B12-3) | `895485a` |
| Race filters: the choice wins (Main Reviewer, 26 Dec) | `7d40ea5` |
| Emulator scripts only | `6ab9615`, `2ebb187`, `365ea24`, `fa926cb` (also the tests), `463762a`, `73d56f3`, `faa153a`, `f81a74b` |

```
git diff 96ad6eb..7d40ea5 -- apps packages scripts .github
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

## Part 4 (B12-3): opening RunLime without a connection

The owner's rule: someone who is signed in and has finished setting up can always open RunLime, with or without a connection. Commit `895485a`.

**Three faults, not one.** The Main Reviewer confirmed the first; the other two came up in the sign-in library's code.

| Fault in build 12 | Fix |
|---|---|
| A failed read of the profile counted as "no profile yet", so the date of birth question came | Only an answer of the server for this very account counts (`session.tsx`, `readProfile`) |
| With an **expired** sign-in and no connection, the library waits up to 30 seconds and then says "nobody is signed in", so the welcome screen came; Home could also send the person to the first questions | RunLime reads the saved sign-in itself (`savedSignIn`). Only the library's "signed out" event ends it. Preferences that can't be read no longer mean "not answered" |
| Signing out with an expired sign-in and no connection left the saved sign-in on the phone | It is always removed, as in PC-5 |

| Owner's point | How it works |
|---|---|
| 1. Kept profile | `keptProfile.ts`: in the encrypted store, under the account's own key, written only from the server's answer. RunLime opens with it at once. After a failed read it asks again every 15 seconds and when it comes to the front; the waiting runs upload then too |
| 2. Finish setting up | Only after the server answered "no profile". The question is never sent as a visitor, because a visitor always gets an empty answer |
| 3. Nothing kept, no answer | `no-connection.tsx`: "RunLime can't be reached", Try again, 811, 999 and 990. After a failed read, or after 10 seconds. It opens by itself when the answer comes |
| 4. Run, recording, saving, Emergency, Coach | They already worked without a connection once RunLime was open. Pain pause rules not touched |
| 5. Expired sign-in | Not signed out. While the sign-in is renewed, only a real refusal of the sign-in server ends it; a Wi-Fi login page or "too many requests" does not (`signInFetch`) |
| 6. Removal | At sign-out (also when Coach is kept), at deletion, when another account signs in, and when the server ends the sign-in. A failed removal is finished at the next opening |
| 7. 18+ and blocked accounts | The checks are not touched. No kept profile without a server answer that there is one. "Gone" or "blocked" ends the sign-in and removes the kept profile |

**Please judge**

1. A blocked or deleted account is refused when its sign-in is renewed, so up to 1 hour after the block, as today. Without a connection it opens with the kept profile until then.
2. With a kept profile RunLime opens at once also when there is a connection, and the newest profile follows a moment later.
3. `renewNow` clears one private field of the sign-in library (version 2.117.3), which otherwise repeats a failed answer for a minute. `removeSignIn` already used a private field the same way.
4. The three emergency buttons moved from the Emergency screen into `EmergencyCall.tsx`, so both screens use the same ones.

**Privacy text.** It needs a line. The owner approved the words on 26 Dec 2026; they are in `docs/legal/drafts/phase-7/PRIVACY.md`. Not published yet. Section on cookies, now: "It keeps your sign-in securely on your device." Approved:

```
It keeps your sign-in and a copy of your own profile on your phone, encrypted, so that RunLime also opens without a connection. The copy is removed when you sign out or delete your account.
```

**Tests.** `OpensWithoutConnection.test.tsx`: 27 tests with the real sign-in library: no connection, very slow, server error, back while open, expired, two accounts, sign-out, no profile yet, a walk still recording. Deletion is in `AccountData.test.ts`. The new emulator check `phase7-offline` does the owner's steps in airplane mode.

## Race filters: a choice the person made always wins

Asked by the Main Reviewer, approved by the owner on 26 Dec 2026. Commit `7d40ea5`.

**Confirmed.** Home set the filters again when the saved areas and distances arrived. If the person had already chosen, the choice was lost. The new test failed on the old code: Tobago chosen, then the saved ones arrived, and the filters were Port of Spain and 10K. Filters that had been cleared came back too. The fault is from 15 October 2026, so builds up to 12 have it.

**Fix** (`app/(app)/index.tsx`): after any choice in Filters, or Clear filters, saved areas and distances that arrive later change nothing. With no choice made they are used as before.

**Please judge:** the choice wins as a whole. Someone who chooses only an area before the saved ones arrive does not get the saved distances added.

**Tests.** `FilterChoice.test.tsx`: nothing chosen, an area chosen first, filters cleared first.

## Checks

| Check | Result |
|---|---|
| App tests on `7d40ea5` | 1,063 passed |
| Shared tests | 494 passed |
| Types and lint | Clean, the same 3 old warnings |
| Secrets scan | No leaks |
| CI | Passed on `faa153a` ([52008797780](https://github.com/NickPittsTT/RunLime/actions/runs/52008797780)). Running on `7d40ea5` ([52014736103](https://github.com/NickPittsTT/RunLime/actions/runs/52014736103)). It failed on `7c6dc97` and `92a552b`: one test went over 5 seconds. Cause: the first test that drew Coach also loaded all its code, which GitHub does with an empty cache. The loading now has a test of its own. No fault in the app |
| Emulator, menu and pain pause | **Passed** on `463762a`, Android 14 and 16, 35 of 35 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51997787654), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51997797700)) |
| Emulator, airplane mode (Part 4) | **Passed** on `463762a`, Android 14 and 16, 25 of 25 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51997768926), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51997778207)). The walk reached the server once, 143 metres |
| Emulator, folded lists | On `463762a`, Android 14 and 16. Light: 38 of 41 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51997807229), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51997817014)). Dark: 26 of 26 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51997826452), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51997835991)). Largest text: 26 of 26 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51997845444), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51997854704)) |
| Emulator, race filters | **Open.** On `463762a` the script tapped Start run instead of Filters, so the filters were never opened. On `73d56f3` they opened, but the area chosen was often not kept: Android 14 passed 21 of 25, Android 16 17 of 25 ([14](https://github.com/NickPittsTT/RunLime/actions/runs/52003482646), [16](https://github.com/NickPittsTT/RunLime/actions/runs/52003485024)). Either the test tool tapped twice, or the app lost the choice. On `faa153a` the new one-tap check never tapped an area (script fault: it took the first of two "Clear all" buttons for the bar at the bottom), so it says nothing about the app. Corrected and tried first on a stand-in page |
| **All emulator checks on `7d40ea5`** | Running, Android 14 and 16: race filters, menu, airplane mode, race plan, folded lists (light, dark, largest text). The results below and above on earlier commits do not cover the filter fix |
| Emulator, race plan, on `30d8379` | Android 14 and 16, 27 of 30 each. Two failures were one fault, now fixed: after "Make my plan" the screen stayed below the new plan. The third was the date of birth question of Part 4 |
| Emulator, menu, on `30d8379` | Android 14: 27 passed, 5 not. The script looked for the cross-training group, which opens after 6 months, so pain was never reported and the pause was not shown. Script corrected; passed on `fa926cb`, above |
| Emulator, race plan, on `92a552b` | Android 14 and 16, 29 of 30 each ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51990510028), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51990516158)). The failed one was the script: it looked for the plan while RunLime was on Home. Corrected, and it now also opens RunLime from closed without a connection. **Passed on `895485a`** (same app code as `463762a`), Android 14 and 16 ([14](https://github.com/NickPittsTT/RunLime/actions/runs/51994569833), [16](https://github.com/NickPittsTT/RunLime/actions/runs/51994576858)) |

iOS: not tested.
