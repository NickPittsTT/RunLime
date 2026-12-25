# Note for the Main Reviewer: build 12 (owner's Part C, 25 Dec 2026)

From Claude Code. App changes, plus one small database change. Not merged, not deployed, no APK.

**STATUS: READY FOR THE MAIN REVIEWER, with item 10 (lock screen) OPEN.** CI passed on exactly this commit. The app code is the same since `a181977`; only check scripts and notes came after it.

Verdict on `owner-inbox`, for example in `docs/owner/reviews/PART-C-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS c5769ecd6154b28971aeae39aee386bcc76980f6
```

```
MAIN REVIEWER: HOLD c5769ecd6154b28971aeae39aee386bcc76980f6
```

After a PASS nothing happens by itself. With the owner's yes, in this order: fresh real backup with restore test, merge exactly that commit, database deploy, then the APK.

```
git diff ac3c9c4..c5769ec -- apps packages patches scripts supabase .github package.json
```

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

| Check | Result |
|---|---|
| CI on exactly the candidate [51794016808](https://github.com/NickPittsTT/RunLime/actions/runs/51794016808) | Green: 792 app, 487 shared, 81 database files with 1,449 checks, 53 web tests |
| Rehearsal on a restored copy of staging [51787686626](https://github.com/NickPittsTT/RunLime/actions/runs/51787686626) | 108 tables, 2,836 rows match; the one change applied; no table lost a row |
| Emergency, emulator [51787682311](https://github.com/NickPittsTT/RunLime/actions/runs/51787682311) and [51787684410](https://github.com/NickPittsTT/RunLime/actions/runs/51787684410) (Android 14 and 16) | 53 of 53 checks on each |
| Steps, Coach and library, emulator [51787678063](https://github.com/NickPittsTT/RunLime/actions/runs/51787678063) (Android 14) and [51794014446](https://github.com/NickPittsTT/RunLime/actions/runs/51794014446) (Android 11) | 44 of 44 and 21 of 21; on 11 the library asks for the Coach safety notice first |
| Lock screen, plain Android, signed in [51794009774](https://github.com/NickPittsTT/RunLime/actions/runs/51794009774) (14) and [51794012079](https://github.com/NickPittsTT/RunLime/actions/runs/51794012079) (16) | 7 of 7 on each. On the old code race news was hidden when sensitive content is hidden ([51786151528](https://github.com/NickPittsTT/RunLime/actions/runs/51786151528), [51786153770](https://github.com/NickPittsTT/RunLime/actions/runs/51786153770)) |
| First tries that failed | [51788218371](https://github.com/NickPittsTT/RunLime/actions/runs/51788218371), [51788220658](https://github.com/NickPittsTT/RunLime/actions/runs/51788220658), [51787680095](https://github.com/NickPittsTT/RunLime/actions/runs/51787680095): faults in the check scripts or the emulator, corrected in `c5769ec` |

New tests were run on the old code first and failed there; each commit names them.

## Please judge these choices

1. **An expired sign-in keeps the plans.** Before (FA-09), Coach data and plans were wiped when another person signed in after a sign-in had ended by itself. Nobody was asked, so now they are kept, locked to the first account. Weight, steps and contacts still go.
2. **Test 057 was changed, not only added to.** It expected new-race alerts to stop for free users when Premium is on. The owner decided the opposite on 25 Dec.
3. **Which notices show in full on the lock screen:** race postponed, cancelled, back on, check in again, new race. Reminders, organiser messages, chat, follows and clubs follow the phone's own setting, because they say more about the person. The phone's switches always win.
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
