# Note for the reviewers: build 12 (owner's Part C, 25 Dec 2026)

From Claude Code. App changes, plus one small database change. Not merged, not deployed, no APK.

**STATUS: NEW CANDIDATE after the HOLD on `02589e6`; ready for both reviewers, with item 10 (lock screen) OPEN.** It needs a PASS from the Main Reviewer and from the Independent Reviewer, and then the owner's yes.

Verdict, each reviewer on their own branch, one of:

```
PASS f9bea2f59c7612cbde1b67ada8ef15bd67e114a1
```

```
HOLD f9bea2f59c7612cbde1b67ada8ef15bd67e114a1
```

After a PASS nothing happens by itself. With the owner's yes, in this order: fresh real backup with restore test, merge exactly that commit, database deploy, then the APK.

```
git diff 02589e6..f9bea2f -- apps packages patches scripts supabase .github package.json
```

All of build 12, against `main`:

```
git diff ac3c9c4..f9bea2f -- apps packages patches scripts supabase .github package.json
```

## What changed since `02589e6`

One fix, IR12-02 at the root (C-177 to C-179). No database change, no change to the native patch or the check scripts.

**The pause is apart from ordinary saves** (`coachStore.ts`):

| Rule | How |
|---|---|
| An ordinary save can neither end a pause nor bring one back | The one writer, `writeCoach`, always takes the pause from what is stored, read in the same turn of the queue. What a screen's copy says about it is ignored. Whether the goal plan is paused follows the pause, so the two can't differ |
| Only two actions change it, in the queue | A pain answer (`saveCoach` or `updateCoach` with the answer) and Resume (`resumePain`). Deleting the plan removes it |
| Every pain answer gets a new number, also while paused | The next one after the highest that is stored or was given since RunLime opened. It never goes down while the plan is there. Deleting the plan deletes the stored number; the highest one is still remembered until RunLime closes, and so are the only copies that could know an old number. No time is compared |
| Resume ends only the pause that the person saw | It sends the number on the screen. If a newer one exists, nothing changes and the newer one is shown |
| A pain answer and its session are saved together | One change of one record. If the save fails, the pause is held while RunLime is open and the person is told, as before |
| Build 10 and 11 | Their pause (a time, a paused goal plan, or a pain answer that was the last word) is read as pause number 1. It holds, and Resume ends it |

**Why protected fields and not a separate record:** the answer and its session have to be saved together, and two records can't be written in one step on the phone. One record also follows the plan everywhere without more code: keep or remove at sign-out, account deletion, the export, and choice A when it can't be read. It stays in the phone's encrypted store and is never sent; the test that the Coach store can't import the network client still holds.

**To run your own scripts:** Resume is now `resumePain(user, seen.pain.n)`. Saving a copy made with `resumeCoach(...)` resumes nothing any more; a pain answer is `saveCoach(user, recordFeel(copy, date, 'pain'), 'pain')`.

**Found while looking for other routes, and fixed (C-178):** after Resume, the week-close on the next Monday saw the old "pain" answer in that week and paused the goal plan again. No old copy was needed. A pain answer now pauses only when it is given; its week is repeated.

**Also found and fixed (C-179):** with the phone's clock set back to before the plan began, Resume gave the goal plan "week 0", the save was refused and the pause could not be ended. `02589e6` had it too. The first version of the random test hid it among the failed saves; now a step that is refused while the phone works counts as a fault.

**What was tried to end a pause without Resume, or to bring one back**

| Tried | Result |
|---|---|
| The independent reviewer's fixture with both controls; the Main Reviewer's four steps | Paused |
| Ordinary saves of copies from before the pause, from a pause that was resumed, and from after a Resume | No effect on the pause |
| A Resume from a screen that shows an older pause | Refused; the newer pause is shown |
| Clock set back, set forward, standing still | No effect: no time is compared. Resume works too (C-179) |
| Deleting the plan, new pain, then a Resume from before the deletion | Refused |
| Pain that could not be saved, before anything was read, then an old Resume | Refused |
| A new goal plan, a new race plan, ending a race plan, a focus programme started or ended, a season, a moved or cancelled race, an empty copy, a copy that says it is not paused | Pause stays, and does not come back after Resume |
| A save that stops at the first, second or third piece | The old state stays whole; a pain answer is held |
| A Resume that can't be saved | The pause stays, also on the screen |
| Coach data, or the pause itself, damaged | Not taken for "not paused"; choice A |
| Weeks closing while paused, and after Resume | Stays paused; does not come back (C-178) |
| Another account | Not touched |
| Each screen's pain answer handed in as an ordinary save (code broken on purpose, 5 screens), and 7 other parts of the rule removed | At least one test fails for each of the 12 |

**What still ends it, known:** Android losing the whole encrypted store or RunLime's data being cleared in the phone's settings (the sign-in goes too), and a pause that could not be saved when RunLime closes (the person was told).

**A choice to judge:** in the weekly check-in, "Pain or unwell" stays selected after Resume. Saving the check-in again, for example to add a weight, counts as a new pain answer and pauses again. It was like this before. I kept it: the answer is on the screen, and pausing is the safe side.

**Random steps in CI** (`PauseStore.test.ts`): 4 seeds of 8,000, 32,000 steps against a separate model of the rule. Among them 6,434 pain answers and 655 more that could not be saved, 2,682 Resumes, 1,150 Resumes from older pauses, 14,856 ordinary saves (4,698 from older paused and 3,464 from older resumed copies), 1,538 failed saves, 337 Resumes that could not be saved, 613 deletions, 173 times closed and opened, and a clock that jumps up to 20 days either way. **0 lost pauses, 0 refused Resumes, 0 resumed pauses that came back.**

**Red, then green.** `PauseStore` was run on the app code of `02589e6`: 21 of its 25 tests fail, among them the independent reviewer's fixture, the Main Reviewer's four steps and all four random runs (1,148 lost pauses, 31 refused Resumes, 2,577 that came back, and 459 steps refused although the phone worked). One of the 21, the damaged pause, fails there only because it damages the new field. The two controls pass there, as you both found. All 906 app tests pass on the new code. Cases a, b and c, reopening, another account and failed saves are in `PauseKept`; ordinary runs while paused in `RunTracker`; each screen's pain answer in `Journey`, `Coach` and `EventPlan`.

**Old tests changed:** those that saved a paused copy as an ordinary save now give the pain answer as one. Data of build 10 and 11 is now written exactly as those builds left it.

## What changed from `27dafc1` to `02589e6`

The naming of a pause by its time, described here, was replaced by the above.

Two fixes and nothing else. No database change, no change to the native patch or the check scripts.

| Finding | Now | Log |
|---|---|---|
| IR12-02, the one place that saves | `writeCoach` in `coachStore.ts` is the only writer. In the same turn it reads what is stored and keeps a pause that the new copy does not know of. A Resume names the pause that it ends (`resumedPain`), so no clock is compared: the same moment, or a phone clock set back, makes no difference, and a Resume of an earlier pause does not end a later one. A screen that did not know of the pause shows it after its save. Coach data that can't be read is not saved over | C-174 |
| IR12-02, a) Home | Joining a season is applied to what is stored now, not to the copy that Home read earlier | C-174 |
| IR12-02, b) and c) a late answer about the race | After the screen was left, or for another account: no save, no notice. The next visit asks again. While the screen is open, the change is applied to what is stored now | C-175 |
| PC-5, sign-out | A removal deletes without reading when the store refuses reads. **Found while testing:** the Supabase client itself reads the sign-in before it signs out and gives up when that read is refused, before it removes anything; so with a store that keeps refusing, the sign-in stayed in `c5769ec` too. Sign-out now removes it directly in that case and RunLime shows signed out. If even the delete is refused, RunLime does not say that it is signed out | C-176 |

**Red, then green.** `PauseKept` (new), `SignOutRefused` (new) and `chunkedSecureStore` were run on the app code of `27dafc1`: 21 tests fail there, among them a, b, c and PC-5. All 871 app tests pass on the new code. `PauseKept` renders the real Home and Train for an event screens, and reads the saved data again as a newly opened app would. It covers the late, failed and finished refresh; Resume in the same moment and after the clock was set back; pain again after Resume; another account; and a pause saved by build 10. That ordinary runs start while paused is in `RunTracker`; it passed before as well.

**One old test changed:** `EventPlan`, "pain saved by build 10". It saved older data over a pause, which is now refused, so it empties the phone first.

**Behaviour to know:** starting a new plan or a new race plan from an old copy also keeps the pause. Only Resume or deleting the plan ends it, as the owner decided.

**Limit of PC-5:** when the store refuses the read, the server is not told about the sign-out, because the client can't read the sign-in. The sign-in is gone from the phone.

## What changed from `c5769ec` to `27dafc1`

Six fixes and nothing else. No database change.

| Finding | Now | Log |
|---|---|---|
| IR12-01, private check-in notices | `checkin_update` is off the public list. "You're checked in", "Check-in not confirmed" with the admin's reason, and "Check in again" follow the phone's own setting | C-167 |
| IR12-02, pain pause | One check (`workoutStart.ts`) for Your training, First 5K, the race plan, the session timer and, for every guided or Coach workout, the run screen. Nothing guided starts until the phone's Coach data was read and shows no pause; it is read once more right before the start. A failed read says so, with Try again. Ordinary runs and walks never wait | C-168 |
| IR12-02, data that cannot be understood | Never an empty plan again. The data stays as it is, guided workouts wait, and the person can try again or delete the plan, after a warning about the pause. Also: a pain answer that could not be saved holds while RunLime is open, the person is told, and it is saved with the next save | C-169 |
| IR12-03, notification settings | A failed read shows a message and Try again: no switches, no Save. No saved row still gives the defaults | C-170 |
| IR12-04, inbox | Label and "Mark all as read" use the full unread count. If it cannot be counted, the inbox says so. Older pages wait until after the pilot | C-171 |
| IR12-05, sign-out | Asks first, always when a run is recorded, and says that signing out ends it. Cancel, or closing the question, touches nothing. The run is ended and saved once, by the sign-out itself | C-172 |
| PC-2, bell | A question mark whenever the last check failed: "?" after nothing new, "2?" behind a known number | C-173 |

**Red, then green.** Six changed test files (`PainGate`, `RunTracker`, `Inbox`, `SignOutPending`, `Push`, `chunkedSecureStore`) were run on the app code of `c5769ec`: 47 tests fail there, at least one for each of the six findings. On the new code all 841 app tests pass. A few of the 47 fail only because a test now reads the new return value or button of its screen; the ones named after a finding show the fault itself. `SignOut` got a guard that a recording is ended once; it was not run on the old code.

**Decided by the owner, 25 Dec (choice A):** when Coach data cannot be understood, guided workouts wait, and only the person can end that by deleting the plan after a warning.

**Limit:** if Android loses the whole encrypted store (its key is gone), nothing is left to read, so a pause in it is gone too. The sign-in is kept in the same store and goes with it, so the person is signed out. Read in the source of expo-secure-store; not reproduced.

## What changes

| Item | Now | Log |
|---|---|---|
| 1. "Show it again" | Never answers for the runner. A run that waits for Continue, Save or Discard stays waiting | C-154 |
| 2. Coach in the side menu | A drop-down with Build my exercise plan, Workout library, Plans and Train for an event. The Coach safety notice comes first on each of them | C-155 |
| 3. Library | "Walk and short jog" is first under Runs; continuous runs are labelled. No workout or timing changed | C-156 |
| 4. Drop-downs | Plans, Training and insights, and the Daily steps history | C-157 |
| 5. Battery and background help | The standard Android step first, for every phone, with a button to RunLime's own page in the phone settings. Then one step of the maker of the phone in hand: Samsung, Xiaomi, Redmi and POCO, HONOR, Huawei, realme, Motorola. Any other make gets the standard step alone | C-164 |
| 6. New-race alerts | All, Only my preferences or Off, saved on tap, in Notification settings and from the calendar. Says that it covers future races only | C-159 |
| 7. Sign-out | Asks: Keep plan, Remove plan or Cancel. A kept plan is encrypted and locked to its account | C-162 |
| 8. Live location for followers | Removed, also from the Emergency screen. The emergency link stays. A share still on from build 11 is closed on the server | C-161 |
| 9. Bell and inbox | Refresh when shown, when the app comes to the front, when a notice arrives and once a minute. A failed fetch shows "?", never zero | C-160 |
| 10. Lock screen | **OPEN, not fixed.** Two changes are in, neither is shown to help on the phone with the fault. See below | C-165, C-166 |
| Free for ever (PB-1) | `smart_alerts` is on the never-paywalled list in the database and the app, and the setting cannot be marked as paid | C-163 |

## Item 10: OPEN

**Not fixed.** It counts as fixed only when a race notice and a chat notice show on the lock screen of a real phone.

**Corrected 25 Dec, after the owner's answers.** The first version of this note called the phone's switch for "Race updates" the likely cause and said that the owner had not looked at it. Both were wrong. The owner had tested it on build 11 ([last table of the test queue](https://github.com/NickPittsTT/RunLime/blob/owner-inbox/docs/owner/QUEUE-PHASE7-TESTING.md)).

**Where the fault was seen:** on one phone only, the owner's Xiaomi Redmi (build 11).

| Checked | Result |
|---|---|
| Redmi: lock-screen switch for "Race updates" | **On**, sound and vibration too. Not the cause |
| Redmi: race notice (07:49 TT) and RunLime chat message (08:02 TT), phone locked and left alone | Neither showed. Both came in; the race notice floated at the unlock |
| Redmi: WhatsApp on the same lock screen | Shows, with the words of the message. So the phone does not hide message content |
| Redmi, 24 Dec: F2, notice for someone who is Going | Marked good on the locked phone. So it may not fail every time |
| Plain Android 14 and 16 (emulator, PIN), old code, normal setting | Race notices show in full: app in the background, open when the phone was locked, and ended |
| The same, "hide sensitive content" on | The text is hidden |

**Best explanation now, not proven (0.6):** the phone holds RunLime's notices back while it is locked and lets them in at the unlock. A notice floats when it is posted, which fits. Other apps' users report the same on Xiaomi phones; no official page was found. If so, the fault is in delivery to the locked phone and not in how the notice is shown. The messages are already sent with high priority.

**Next test, on build 11, no APK:** does the phone make a sound while it is still locked? No sound until the unlock: held back. A sound but nothing on the screen: arrived and not shown. Then the same with RunLime's battery setting at "No restrictions" and Background autostart on. Those two settings are not recorded for the F1 tests.

**What is in build 12 for this, and what it is worth:**

1. News about a race is marked public (C-166). It corrects a real fault on plain Android for people who hide sensitive content. On Android 14 and 16 race news now shows there and a chat message stays hidden; two waiting race notices show too. Limit, seen once on Android 14 before sign-in, with four notices waiting on a fallback channel: Android put them under a group heading of its own, which is private, and the phone hid the group. **It probably does not help on the Redmi**, which does not hide content.
2. "Lock screen, banner and sound" in Notification settings opens Android's page for the "Race updates" switches (C-165). Useful where a switch is off. **It is not the fix for the Redmi**, where the switch is on.

## Checks

All on exactly the new candidate `f9bea2f`:

| Check | Result |
|---|---|
| CI [51839438925](https://github.com/NickPittsTT/RunLime/actions/runs/51839438925) | Green: 906 app (with the random-step test), 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Steps, Coach and library, Android 14 [51839441022](https://github.com/NickPittsTT/RunLime/actions/runs/51839441022) | 44 of 44. Includes: a pain answer after a coached outing pauses Coach, Train for an event and the library; a season joined while paused; Resume ends it |
| Steps, Coach and library, Android 11 [51839443240](https://github.com/NickPittsTT/RunLime/actions/runs/51839443240) | 21 of 21. No pain answer is given in this run |

Tests only, not on an emulator: old copies, failed saves, the clock, and data left by build 10 and 11. Lock screen, Emergency, and recording after the app is ended were not run again: nothing in them changed.

**Earlier, on `02589e6`:**

| Check | Result |
|---|---|
| CI [51827901802](https://github.com/NickPittsTT/RunLime/actions/runs/51827901802) | Green: 871 app, 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Steps, Coach and library, Android 14 [51827904388](https://github.com/NickPittsTT/RunLime/actions/runs/51827904388) | 44 of 44. Includes: a pain answer pauses Coach, Train for an event and the library; a season joined from Coach while paused; still paused after it; Resume ends it |
| Steps, Coach and library, Android 11 [51827906622](https://github.com/NickPittsTT/RunLime/actions/runs/51827906622) | 21 of 21 |
| Recording, emergency link and sign-in after the app is ended, Android 14 [51827909080](https://github.com/NickPittsTT/RunLime/actions/runs/51827909080) | 51 of 51 |

Not run on an emulator, tests only: the late and failed answers (a, b and c) and a secure store that refuses reads; an emulator can't be made to do these on demand.

**Earlier, on `27dafc1`.** Lock screen, Emergency and their Android parts were not changed since, so they were not run again:

| Check | Result |
|---|---|
| CI [51812202074](https://github.com/NickPittsTT/RunLime/actions/runs/51812202074) | Green: 841 app, 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Lock screen, Android 14 [51812204352](https://github.com/NickPittsTT/RunLime/actions/runs/51812204352) and 16 [51818484302](https://github.com/NickPittsTT/RunLime/actions/runs/51818484302) | 29 of 29 on each. 24 are the new cases: check-in approved, declined with a made-up reason, Check in again, race postponed, new race and chat; content hidden and allowed; app in the background and ended. Hidden: the check-in and chat texts are hidden, the race news shows. Allowed: all six show |
| Steps, Coach and library, Android 14 [51812208963](https://github.com/NickPittsTT/RunLime/actions/runs/51812208963) and 11 [51812211381](https://github.com/NickPittsTT/RunLime/actions/runs/51812211381) | 44 of 44 and 21 of 21 |
| Emergency, Android 14 [51812213771](https://github.com/NickPittsTT/RunLime/actions/runs/51812213771) and 16 [51812215872](https://github.com/NickPittsTT/RunLime/actions/runs/51812215872) | 53 of 53 on each |
| Recording and emergency link after the app is ended, Android 14 [51812218011](https://github.com/NickPittsTT/RunLime/actions/runs/51812218011) | 51 of 51 |
| A first try that failed: lock screen, Android 16 [51812206668](https://github.com/NickPittsTT/RunLime/actions/runs/51812206668) | The emulator did not answer basic commands, so RunLime never opened and no screen could be read. Run again on the same commit, with no change: 29 of 29 |

Not run on an emulator, tests only: the slow or failed Coach read, and Cancel at sign-out during a recording. The notices were handed to the phone the way Google Play services does it; none was sent through the internet.

**Earlier, on `c5769ec`** (the rehearsal still counts: the database files are the same):

| Check | Result |
|---|---|
| CI [51794016808](https://github.com/NickPittsTT/RunLime/actions/runs/51794016808) | Green: 792 app, 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Rehearsal on a restored copy of staging [51787686626](https://github.com/NickPittsTT/RunLime/actions/runs/51787686626) | 108 tables, 2,836 rows match; the one change applied; no table lost a row |
| Emergency, emulator [51787682311](https://github.com/NickPittsTT/RunLime/actions/runs/51787682311) and [51787684410](https://github.com/NickPittsTT/RunLime/actions/runs/51787684410) (Android 14 and 16) | 53 of 53 checks on each |
| Steps, Coach and library, emulator [51787678063](https://github.com/NickPittsTT/RunLime/actions/runs/51787678063) (Android 14) and [51794014446](https://github.com/NickPittsTT/RunLime/actions/runs/51794014446) (Android 11) | 44 of 44 and 21 of 21; on 11 the library asks for the Coach safety notice first |
| Lock screen, plain Android, signed in [51794009774](https://github.com/NickPittsTT/RunLime/actions/runs/51794009774) (14) and [51794012079](https://github.com/NickPittsTT/RunLime/actions/runs/51794012079) (16) | 7 of 7 on each. On the old code race news was hidden when sensitive content is hidden ([51786151528](https://github.com/NickPittsTT/RunLime/actions/runs/51786151528), [51786153770](https://github.com/NickPittsTT/RunLime/actions/runs/51786153770)) |
| First tries that failed | [51788218371](https://github.com/NickPittsTT/RunLime/actions/runs/51788218371), [51788220658](https://github.com/NickPittsTT/RunLime/actions/runs/51788220658), [51787680095](https://github.com/NickPittsTT/RunLime/actions/runs/51787680095): faults in the check scripts or the emulator, corrected in `c5769ec` |

New tests were run on the old code first and failed there; each commit names them.

## Please judge these choices

1. **An expired sign-in keeps the plans.** Before (FA-09), Coach data and plans were wiped when another person signed in after a sign-in had ended by itself. Nobody was asked, so now they are kept, locked to the first account. Weight, steps and contacts still go.
2. **Test 057 was changed, not only added to.** It expected new-race alerts to stop for free users when Premium is on. The owner decided the opposite on 25 Dec.
3. **Which notices show in full on the lock screen (corrected 25 Dec, IR12-01):** race postponed, cancelled, back on and new race, and also registration deadline reminders, because they use the same kind as new race (`smart_race`). Everything else follows the phone's own setting: check-in notices (checked in, not confirmed, check in again), day-before reminders, organiser messages, chat, follows and clubs. The phone's switches always win.
4. **Makers' steps.** This session cannot open the makers' help sites (network policy); each step was checked against search extracts of the makers' own pages only. Please open the pages below and compare them with `apps/mobile/src/lib/phoneHelp.ts`. If one is wrong, removing its line leaves the standard step.
5. **The website page `/live/[id]`** is unchanged and still offers to open the app, where the person reads that live positions are gone.

| Make | Page |
|---|---|
| Samsung | https://www.samsung.com/us/support/answer/ANS10003442/ |
| Xiaomi, Redmi, POCO | https://www.mi.com/global/support/faq/details/KA-497677/ |
| HONOR | https://www.honor.com/global/support/content/en-us00685514/ |
| Huawei | https://consumer.huawei.com/en/support/content/en-us00420068/ |
| realme | https://www.realme.com/global/support/kw/doc/2083586 |
| Motorola | https://help.motorola.com/hc/3606/15/global/en-gb/jcb1208210742sS10.html |

## Limits

- iPhone: not tested. Real phones: not tested with build 12. No Xiaomi, Samsung or other maker's phone was used; the emulator is plain Android.
- A plan kept on a phone stays there, unreadable to others, if its account is deleted from another device, until the app is removed.
- The server functions of live sharing stay, because build 11 still uses them.
- PB-2 (an open check-in help request gets no notice when a race is cancelled outright) is not part of this work.

## Privacy and legal

Privacy draft 11 and the list for the lawyer are on `claude/legal-drafts-phase-7` (never merged): items 6, 7, 8 and the check-in record of PB-3.

- [CHANGES-BUILD-12.md](https://github.com/NickPittsTT/RunLime/blob/claude/legal-drafts-phase-7/docs/legal/CHANGES-BUILD-12.md)
- [privacy-policy.md](https://github.com/NickPittsTT/RunLime/blob/claude/legal-drafts-phase-7/docs/legal/privacy-policy.md)
