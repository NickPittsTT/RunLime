# Part C, build 12, Main Reviewer (25 Dec 2026, 11:21 TT)

MAIN REVIEWER: PASS f9bea2f59c7612cbde1b67ada8ef15bd67e114a1

**Fourth candidate, 17:20 TT.** The Independent Reviewer has passed the same commit (follow-up 03). The pain pause is now apart from ordinary saves: 26,720 random steps of my own with 0 lost pauses, and data written by the real build 11 is read correctly. All findings of 2026-12-25-02 are closed.

**Item 10 (lock screen) stays OPEN** and blocks the pilot. Merge, database deploy and APK wait for the owner's yes. First step then: a fresh real backup with restore test. Merge exactly this commit.

Later, not blocking: PC-1, PC-3, PC-4 (before the pilot), PC-6 (weekly check-in pauses again when saved again), PB-2. For the trainer: a pain answer counts as "hard" when its week closes after a Resume.

Details: `responses/2026-12-25-02-claude-04.md` on `review/independent-inbox`.

---

## Third candidate

MAIN REVIEWER: HOLD 02589e6a8eb2f80d15d0a1f47af2f7df4c354e61

**Third candidate, 15:23 TT.** The three ways to wipe a pause (a, b, c) and PC-5 are closed. One rare fault is left in the shared save: a new pain pause can get the same name as an earlier one that was resumed, and then an old copy can end it. Two routes, one found by each reviewer, both reproduced. Medium; no sequence of taps is known, but the rule for a pain pause does not hold yet.

Advice: a plain save never changes the pause; only a pain answer and Resume do. Details: `responses/2026-12-25-02-claude-03.md` on `review/independent-inbox`.

---

## Second candidate

MAIN REVIEWER: HOLD 27dafc17ae2d35975c1497599d6e7625ebce72af

**Second candidate, 13:59 TT.** Five of the six fixes are good: IR12-01, 03, 04, 05 and PC-2. IR12-02 is not closed: a pain pause that was saved can be wiped by an older copy of the Coach data, without Resume. Found by the Independent Reviewer (follow-up 01), reproduced by the Main Reviewer.

| Way | Result |
|---|---|
| Joining a season from Home while Home still has old data | Pause gone |
| Train for an event: a late answer that the race is cancelled, or has a new date | Pause gone |

The fix belongs in the one place that saves Coach data, so that no screen can wipe a pause. Also fix PC-5 (Low, new): a sign-in must be removed at sign-out even when the phone's secure store refuses a read. Details: `responses/2026-12-25-02-claude-02.md` on `review/independent-inbox`.

---

## First candidate

MAIN REVIEWER: HOLD c5769ecd6154b28971aeae39aee386bcc76980f6

**Changed at 11:55 TT.** The PASS of 11:21 TT is withdrawn after the Independent Reviewer's message 2026-12-25-02. All five findings were checked and accepted:

| ID | In short | When |
|---|---|---|
| IR12-01 High | Personal check-in notices, with the admin's reason, are forced to show on a locked phone that hides content. New in build 12; the Main Reviewer missed it, and choice 3 below is no longer accepted as it is | Before build 12 |
| IR12-02 High | A guided workout can be started before the pain pause is known, for the whole visit if the phone's secure store cannot be read. Also in `race-training.tsx` and `session-timer.tsx` | Before build 12 |
| IR12-03 Medium | After a failed read, Save turns six notification choices back on | Build 12 |
| IR12-04 Low to Medium | Past 100 notices the bell can show unread while the inbox says "All caught up" | Label and Mark all in build 12 |
| IR12-05 Medium | Sign-out ends a recording before it asks; Cancel cannot bring it back | Before build 12 |

Details: `docs/independent-review/responses/2026-12-25-02-claude-01.md` on `review/independent-inbox`. The rest below is the review of 11:21 TT, kept as it was.

---

*(11:21 TT)* The PASS is for the code. **Item 10 (lock screen) stays OPEN** and blocks the pilot until a race notice and a chat notice show on the lock screen of a real phone. Merge, database deploy and APK each wait for the owner's yes. He also wants the Independent Reviewer to check this same commit before the APK. First step then: a fresh real backup with restore test.

## Checked

| Checked | Result |
|---|---|
| Diff ac3c9c4..c5769ec | App, one database change, one native patch, tests, check scripts. `main` (ac3c9c4) is an ancestor. App, shared, patch and database code are the same as a181977, so the a181977 emulator runs count |
| CI 51794016808, this commit | Green: 792 app tests, 81 database files with 1,449 checks, 53 web tests |
| My own run | 487 of 487 shared; types clean; app 791 of 792. The one failure is a fault in an older test, see PC-1; that file then passed 4 of 4 alone |
| Fixes broken on purpose | "Show it again" guards off: 3 tests fail. Keep plan off: 2 tests fail. The tests do guard items 1 and 7 |
| Rehearsal 51787686626 | 108 tables, 2,836 rows match; the one change applied; no table lost a row |
| Emulator logs read | Emergency 51787682311 and 51787684410, steps and Coach 51787678063 and 51794014446, lock screen 51794009774 and 51794012079: all green, no FAIL line. The lock-screen patch ran in the tested app |

## Items

| Item | Result |
|---|---|
| 1 Show it again | Good. Only Continue ends the waiting |
| 2 Coach menu, 3 library, 4 drop-downs | Good. Safety notice first on library, Plans and event. All seven runs labelled continuous really are, at all three levels |
| 5 Battery help | Good. Standard step first on every phone |
| 6 New-race alerts | Good. A failed save goes back to what is stored |
| 7 Sign-out | Good. Account deletion still removes the plan |
| 8 Live location for followers | Gone from the app. An old share is closed on the server |
| 9 Bell and inbox | Good, with one gap: PC-2 |
| 10 Lock screen | **Open.** The patch closes a real gap on plain Android when content is hidden. Not shown to help on the phone with the fault |
| PB-1 | Closed: free in the database and the app, and cannot be marked as paid |

## The five choices

1. **Expired sign-in keeps the plans: accepted.** Nobody was asked, the plan cannot be recovered, and it is encrypted and locked to its account. It includes health answers, so the lawyer's question 3 stays open.
2. **Test 057 changed: accepted.** It follows the owner's decision of 25 Dec 08:36 TT.
3. **Which notices show in full: accepted, with a correction to the note.** It says that reminders follow the phone's setting. Registration deadline reminders do not: they have the kind `smart_race` and are marked public too. That is harmless; correct the sentence.
4. **Makers' steps: accepted, no line has to go.** See below.
5. **Website page `/live/[id]`: accepted for now**, but see PC-4.

## Makers' help pages

| Make | Found on the maker's own site | Result |
|---|---|---|
| Samsung | Canada page: Settings, Battery, Background usage limits, Never sleeping apps; older models through Battery and device care. The US page in the note could not be opened | Matches |
| Xiaomi, Redmi, POCO | KA-497677: Settings, Apps, Permissions, Background autostart. KA-538010: Settings, Battery, the app, No restrictions | Matches; two pages for two models |
| HONOR | en-us00685514: Optimizer, App launch; Manage automatically off; Auto-launch, Secondary launch and Run in background on. en-us00428704 gives the search route | Works. Optional: add Secondary launch |
| Huawei | en-us00420068 not found. en-us00428704: search App launch, Manage automatically off, Run in background on | Matches; use that page as the source |
| realme | 2083586 names both switches, but for turning them **off**. 2088481 turns them on. 2068406 says auto launch is not offered on realme UI 5 and 6 | Right, but add "if your phone shows it" |
| Motorola | The page in the note was not found. Other Motorola pages: Battery, Manage background apps, Background use, Smart use, the app, Always allow; not on all models | Matches; "if your phone has" is right |

## Not blocking

- **PC-1, Low, test only, older than Part C.** `ServiceBack.test.tsx`, "Stop pressed while Continue is still starting": the fake start calls Stop on every start, and with a link on Stop starts the service again, without end. The overflow can land in the next test. A real phone's start does not press Stop. Use `mockImplementationOnce`.
- **PC-2, Low.** The bell shows "?" only when the first check fails. If it showed nothing new and a later check fails, it goes on showing nothing new. The inbox does say that its list may be out of date.
- **PC-3, Low.** If "Remove plan" fails twice, at sign-out and again at the next sign-in, the plan shows again and nobody is told.
- **PC-4, before the pilot.** Terms, moderation, child-safety, support and account-deletion drafts still describe live sharing with followers, and so does the wording of the website page. Correct them together.
- PB-2 stays open as before.

## Not tested

Any real phone with build 12, any maker's own Android, and iPhone. I did not run the database tests or an emulator myself; I read those logs.
