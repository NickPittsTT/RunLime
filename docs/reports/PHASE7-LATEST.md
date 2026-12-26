# Phase 7 reports (Claude Code, branch `claude/phase-7-integration`)

> **Handover (for the next Claude Code chat):** this is the only Claude Code chat now (Phase 6 signed off on build 9,
> message 21-08). Read this file from the top, then `docs/phase-7/INTEGRATION-MAP.md` (the single plan; change log in
> section 10). Work only on `claude/phase-7-integration`. Instructions come only from the owner inbox. No merge to
> `main`, staging deploy, APK or credential change until the Main Reviewer's review and the owner's approval. Next
> step: the build order in "Time estimate before building"; progress per step below it. Done so far: 21-09, step 0, §1–§6, §8, Codex content merged with dispositions (21-14), MR7-05/06, Profile banner (21-13), IR-01 to IR-08 (21-15), 21-16/21-17, 21-18/21-19 (MR7-08 to -10), 21-11 §7, §9 and §10, 21-12, map replay (21-07), scenario checks S02, S05, S06. Next: read Report 5 (newest), finish its open emulator checks, then wait for the Main Reviewer's review and the owner's answers.

Newest report on top. Confidence: **High** = read in a log, a test result or a file today; **Medium** = inferred or
partly checked; **Low** = not checked.

---

## Build 13 (owner's messages of 26 Dec 2026)

| Part | Status |
|---|---|
| **1. Home and the side menu** | Built |
| **2. Folding lists** | Items 1 to 10 built |
| **3. The race plan follows the race** | Built, with the owner's answers of 26 Dec: the minutes go on; the Coach plan goes on while there is no date; after 14 days off the level question comes first |
| **Race filters** | Main Reviewer, confirmed and fixed in `7d40ea5`: saved areas and distances that arrive late no longer replace a choice |
| **Checks** | App (1,063) and shared (494) tests pass on `7d40ea5`. CI passes. All 14 emulator runs pass on it, Android 14 and 16 |
| **4. Opening without a connection (B12-3)** | Built, `895485a`. It also covers an expired sign-in and signing out without a connection. The owner approved the privacy line; it is in the draft, not published |
| **Merge and APK** | None. Both reviewers check the code first, then the owner's yes. 3 of 15 Expo builds left in December (our own count) |

[Note for the reviewers](NOTE-FOR-REVIEWERS-BUILD-13.md). Ready for the verdict of both reviewers: commit `7d40ea5`.

---

## Owner's message of 26 Dec 2026: build 12 on staging, RL icon, one APK

| Part | Status |
|---|---|
| **1. Build 12 on staging** | **Done, 26 Dec.** PASS of both reviewers and the owner's yes on `f9bea2f`. Backup with restore test [51967643574](https://github.com/NickPittsTT/RunLime/actions/runs/51967643574): 108 tables, 2,870 rows match. `main` moved to exactly `f9bea2f59c7612cbde1b67ada8ef15bd67e114a1`. Database deploy [51967988238](https://github.com/NickPittsTT/RunLime/actions/runs/51967988238) (one change: race alerts stay free) and website deploy [51967988216](https://github.com/NickPittsTT/RunLime/actions/runs/51967988216) passed |
| **Build 11 with it** | **Works.** The real build 11 APK on an Android 14 emulator against staging, [51969925344](https://github.com/NickPittsTT/RunLime/actions/runs/51969925344), 11 of 11: sign-in with a code, calendar and a race page, notices (a new one came in on the phone by itself, and in the inbox), emergency link (made, readable in a browser, empty after Stop). The first try [51968645550](https://github.com/NickPittsTT/RunLime/actions/runs/51968645550) failed on two mistakes in the new check script, not in the app |
| **2. RL icon (NI-1)** | **Done, 26 Dec.** PASS of both reviewers and the owner's yes on `96ad6eb`; `main` is exactly that commit. [Note with screenshots](NOTE-FOR-REVIEWERS-NOTIFICATION-ICON.md) |
| **3. APK, build 12** | **Ready, 26 Dec, 12:30 TT.** One Expo build [51973446933](https://github.com/NickPittsTT/RunLime/actions/runs/51973446933) from `96ad6eb`, build ID `93e47687-bc89-43ac-b05c-d96219cfac19`. Checked [51975484237](https://github.com/NickPittsTT/RunLime/actions/runs/51975484237): RL icon in all five sizes, four of four native patches, RunLime's own signing key, no secrets, no "all the time" location. December: 12 of 15 Expo builds started, 3 left (our own count) |

Build 12, commit and APK:

```
96ad6eb269ae792828a7567fcaead90c9c469724
```

```
https://expo.dev/artifacts/eas/CLJSFt_OLabEdnQagzWJZeD3LmK2xHp4f7_euyuKhBY.apk
```

**Check of build 11:** it used one throwaway account, deleted afterwards, and made no race: a race on staging now sends "New race on the calendar" to every phone. The older staging checks that make a test race would do that too; not run since.

**Seen, not changed:** an inbox that is already open does not show a new notice until it is pulled down or opened again.

**Item 10 (lock screen) stays OPEN.** The owner, build 11, 26 Dec: a new race showed after about 2 minutes locked; postponed and cancelled arrived. Not tested: 30 minutes locked, and chat. Both on build 12.

---

## Owner's message of 25 Dec 2026: Parts A, B and C

| Part | Status |
|---|---|
| **A. Midnight fix** | **Done, 25 Dec.** PASS on `dc0c0c8`. Backup with restore test [51782051088](https://github.com/NickPittsTT/RunLime/actions/runs/51782051088): 107 tables, 2,811 rows match. `main` moved to exactly `dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f`. Database deploy [51782393375](https://github.com/NickPittsTT/RunLime/actions/runs/51782393375) passed, one change. No APK |
| **B. Server fixes** | **Done, 25 Dec.** PASS and the owner's yes on `ac3c9c4`. Backup with restore test [51786214882](https://github.com/NickPittsTT/RunLime/actions/runs/51786214882): 107 tables, 2,819 rows match. `main` moved to exactly `ac3c9c42e801aa07b8882e08fa33b5d66558449c`. Database deploy [51786522743](https://github.com/NickPittsTT/RunLime/actions/runs/51786522743) passed. No APK. [Note](NOTE-FOR-REVIEWERS-PART-B.md) |
| **C. Build 12** | **On staging, 26 Dec** (above). [Note for the reviewers](NOTE-FOR-REVIEWERS-PART-C.md). Item 10 (lock screen) stays **OPEN** |

Part C candidate:

```
f9bea2f59c7612cbde1b67ada8ef15bd67e114a1
```

**Decided by the owner, 25 Dec 2026:** Coach data that cannot be understood = choice A. Guided workouts wait; the person can try again, or delete the plan after a warning that a pain pause goes with it.

---

## Races that run past midnight (independent review 2026-12-24-01, finding 1), 24 Dec 2026

**STATUS: DONE, merged and deployed on 25 Dec 2026.** MN-1 is fixed; CI (51667786591) and the rehearsal (51667789881) passed. The Main Reviewer held `8e801a8` for MN-1; the owner answered both questions on 24 Dec. Candidate:

```
dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f
```

Details, checks, limits and the owner's answers: [note for the reviewers](NOTE-FOR-REVIEWERS-MIDNIGHT-FIX.md). A fresh backup follows only after the Main Reviewer's PASS.

---

## BR-5, BR-6, BR-7 and the red CI test (message 2026-12-23-07), 23 Dec 2026

**STATUS: BUILD 11 IS DONE: MERGED, DEPLOYED TO STAGING, APK READY** (24 Dec 2026, 02:50 TT)

| Release step | Result |
|---|---|
| Main Reviewer | **PASS** for `40c494d4dc6c4f11adf789e860cffff941aee632` (02:25 TT) |
| CI and seven emulator runs on that commit | All green |
| Rehearsal on a restored copy | 51475212583, passed; the 9 changes are the same since |
| Fresh real backup with restore test, just before the merge | 51526160608, passed: 105 tables, 2,707 rows, every count matches; kept to 23 Jan 2027 |
| `main` | Moved from `baac025` to exactly `40c494d` (fast-forward) |
| Deploy database (staging) | 51526708796, passed: 9 of 9 changes, 9 functions, no ERROR in the Security Advisor |
| Deploy web (staging) | 51526708827, passed |
| Android build, the one approved | 51527239146, **passed**, signed with RunLime's own pilot key; the APK link is in the run's log and summary. Not yet installed on a phone |

Two points of the Main Reviewer for after build 11: the race contact after midnight for a run not linked to the race (`my_race_day`), and "Show it again" (`restoreRecordingCard` in
`tracker.ts`) while a run waits for its answer.

What was reviewed:

**Ready for the Main Reviewer** (24 Dec 2026, 01:50 TT)

```
40c494d4dc6c4f11adf789e860cffff941aee632
```

This commit is release candidate 4. CI and all seven emulator runs are green on exactly it; later commits change only reports. What to review and what to write:
[note for the reviewers](NOTE-FOR-REVIEWERS-BUILD-11.md). Candidates 1 (`82a2f7c`), 2 (`409ef27`) and 3 (`40d3e5e`) were dropped (see Checks).
No new features. "Fails before" = the new test was run on the old source and failed.

```
git diff bbcb1e9..origin/claude/phase-7-integration
```

| ID | What changed for the runner | Tests | Fails before |
|---|---|---|---|
| **BR-5** | The Emergency card stays while a run or link has its service, also when the phone sleeps and when no position arrives | ServiceBack, `phase7-restart` | Yes in ServiceBack; emulator run on the old app: table below |
| BR-5, link | A request that hangs while the phone sleeps no longer holds up the emergency link's next positions | EmergencyLink | Yes |
| T-4, words | When Android starts the service again by itself, the card says what is on now. Seen in run 51435612868: "RunLime is recording your run" while only an emergency link was on | ServiceBack, `phase7-restart` | Yes |
| T-4, service | If Android ends only the service, "Your phone closed RunLime" is shown. Before, both cards went without a word | ServiceBack | Yes |
| **BR-6** | Missing time and Moving time never share a second. No position for more than 3 minutes from Start is said, and left out of Moving time, pace and the first km | runs | Yes |
| **BR-7** | The question after an hour always comes. An old run waiting for its answer no longer keeps an emergency link from its service | ServiceBack (5) | Yes |
| BR-7, independent review | Brought back by itself just before the hour and opened again just after it: the question still comes | ServiceBack | Yes |
| BR-7, independent review | A Continue that fails leaves the run waiting for its answer (or stopped), so the emergency link's positions are not stored in it. A Stop pressed while Continue is starting wins | ServiceBack | Yes |
| BR-5, independent review | A request past its time limit is ended once, not twice | deadline | Yes |
| **CI** | Test only | Emergency | Cause reproduced |

### BR-5: how the card stays

| Situation | What renews or replaces it |
|---|---|
| Phone awake | The 20-second timer, as before |
| Positions arrive | Every position (at most one renewal in 19 s) |
| Asleep, no positions (someone lying still) | Android's alarm clock, which also rings in deep sleep: 5 minutes after the last renewal, then every 10 minutes |
| RunLime's process has ended | The same alarm: it finds no service and puts "Your phone closed RunLime" in place of the card. If RunLime was awake just before: after 5 to about 9 minutes. If the phone was already asleep: after 10 to 17.5 minutes |
| The phone stops the alarm too | The card's own limit: **45 minutes** (was 60 seconds) |

- **Why 45 minutes.** Android may ring up to 75% late, and in deep sleep it allows about 7 of these alarms an hour. 45 minutes outlasts two late alarms in a row, and the
  half hour that can follow when the 7 are used up. A shorter limit could take the card away during a good run.
- **What it costs in T-4.** A lone card can now stay some minutes (before: one minute), and 45 at most. While it is there it still opens 811, 999, 990 and the place.
- **Battery.** At most about 12 short wake-ups an hour, and only while nothing else renews the card. No wake lock and no new permission. Small beside GPS, which a run
  or link keeps on (Medium: reasoned, not measured. An emulator cannot measure it).
- **A limit.** If RunLime crashes or hangs twice within minutes, Android may hold back its alarm until RunLime is opened again. Then no notice comes, and the lone card
  goes after 45 minutes at most.
- **Not proved:** real deep sleep on the owner's phone. The emulator stops RunLime's process for 75 seconds instead (its timers then stand still) and forces Android's
  deep-sleep mode for the lone card. HyperOS may also hold back the alarm; the phone walk on build 11 must show it.

### BR-5, point 5: every timer that must work with the screen off

| What | How it keeps time | Result |
|---|---|---|
| Emergency card | Timer only | **Fault, fixed** |
| Emergency link: sending | Positions, 15 s by the real clock | Sound, but a hanging request could block it: next row |
| Time limits on requests (server 30 s, street 8 s, closing a link 10 s) | JavaScript timers, which stand still between positions with the screen off | **Fault, fixed:** the real clock is also read at every position |
| Emergency link: question at 3 hours, reminder before the end | Booked with Android's alarm clock | Sound |
| Emergency link: end at 6 hours | The server ends it by itself. The phone ends its own part at the next position or when RunLime is opened | The link is safe. Without any position the phone's card can stay longer than the link |
| Live sharing: sending, trying to close again | Positions, real clock | Sound |
| Live sharing: "no signal" warning | Booked with Android's alarm clock at each accepted position | Sound |
| Run card (time, distance) | Positions | Stands still while no position arrives, by design |
| Voice updates and Coach cues during a run | Positions, real clock | Sound; none comes while no position arrives |
| Circuit timer | JavaScript timer; the screen is kept on | Stops speaking if the runner locks the phone; the time is right on return. Not changed |
| Daily steps, every 15 minutes | Android's WorkManager | Sound; Android may run it late |
| Notices on screens, the emergency sheet's 10-second refresh | Only while the screen is on | Not needed asleep |

### BR-6 and BR-7: choices to check

1. A gap at the end now counts whole, like a gap in the middle. So after more than 30 s without a position at Stop, the saved Moving time can be lower than the timer
   showed: by 10 s with auto-pause on, more without it. One older test expected "saved = screen" there; I changed it, because both rules cannot hold.
2. A run with no position at all: after more than 3 minutes, Moving time is 0:00 and all of it is said as missing. Up to 3 minutes counts as Moving time and nothing is
   said, because a phone may need that long for its first position.
3. When RunLime itself puts the service back, the hour is not moved on. Only the runner's own Continue moves it.
4. **Found while testing BR-7:** with an emergency link on, the link's positions were stored in an old run that was still waiting for its answer. Fixed: they go to the
   link only.

### Android 14 failure in run 51426116903: a real app fault, fixed. Cause: High (seen again on the old app)

One check failed: after the phone had closed RunLime during an emergency link, "Your phone closed RunLime" was shown, but it was **gone from the lock screen** within a
minute. That notice took the place of the Emergency card under the same number (811). The card had the 60-second limit, and Android 14 does not cancel the old limit when a
notification without one takes its place, so it removed the notice. Android 16 passed. In the same check for a run, Android 14 passed because the lock screen was
read just before the limit. The notice now has its own number (812), and the script waits 45 seconds longer, so the fault cannot hide.

### The red CI test (51426112711): the test, not the app. Confidence: High

You were right. The words the test waited for were on the screen before the first tap, so the second tap came while the button was still busy. With a slow first answer the
old test fails with exactly the CI message. The test now waits until the button is on again. **A runner's tap is not lost silently:** while it is busy the button is off and
shows it, and the test now checks that.

### Checks

| Check | Commit | Result |
|---|---|---|
| App 779, shared 487, types, lint, secret scan | newest | Passed here |
| CI with database and website | `c5e0851`, `82a2f7c` | **Passed:** 51459577553, 51476212300, 51489968394 (`409ef27`), **51511177285 (`40c494d`)** |
| Restart, **old app with the new checks**: must fail | `f09397a` | **Failed as it must:** 51435612868. Android 14 and 16: with RunLime asleep for 75 s the service was in front and the Emergency card was gone (BR-5). Android 14 only: "Your phone closed RunLime" gone again after a minute, for a run and for a link |
| Restart, fixed app | `c5e0851` | 51459565780: 43 checks passed on Android 14 and on 16, 2 failed on each. **BR-5 holds on the emulator:** with RunLime's process stopped for 75 s both cards stay, for a run and for a link. The Android 14 fault is gone: "Your phone closed RunLime" stays. **The 2 failures are the script's** (High): Android's alarm list shows the alarm set and still inside its allowed time when the check stopped waiting. The script had rung it by hand just before, which asks for the next ring in 10 minutes (up to 17.5), and waited 12 |
| The same, first try | `0ff01be` | 51436722982, failed on Android 14. I cancelled the run to read it sooner and GitHub lost its log: my mistake. Same 33 minutes, so very likely the same cause |
| Restart, 25 s wait added | `82a2f7c` | 51476165500: on Android 14 the same 2 failures. My correction did not work: the independent reviewer read in the saved log that RunLime's process was already gone when the script came to end it, so the alarm still stood at 10 minutes. Why it went: next row but one |
| Restart, check rewritten | `409ef27` | 51489920945. Android 16: 50 passed, and **the alarm is shown to work (High): with nothing left and the phone in forced deep sleep, "Your phone closed RunLime" took the Emergency card's place after about 401 s and stayed.** Android 14: the notice did not come. 2 (Android 16) and 5 (Android 14) checks failed |
| Why, in Android's own log | `409ef27` | **The test's doing (High, 0.9).** The script freezes RunLime for 75 s while the rest of the emulator stays awake, so Android takes RunLime for hung and ends it ("user request after error"). On Android 14 that happened twice: "has crashed too many times". Very likely Android then held back the alarm (0.85). The script now lets that end come, opens RunLime again, and checks that Android holds nothing back |
| Restart, Android 16 | `40d3e5e` | 51503054251: 50 passed, 2 failed, again only because the process was gone before the script ended it. The alarm worked again: the notice came after about 401 s and stayed |
| Why, to the second | `40d3e5e` | **Found (High, 0.95).** After the 75 s freeze Android shows "RunLime isn't responding: Close app / Wait". My script then pressed Home, and Home on that box means Close app: RunLime lived on for about 55 s and was ended in the second Home was pressed. The script now taps Wait and presses Home only when the box is gone |
| Restart, Android 14 | `40d3e5e` | 51503036819: 7 failed, same cause. Android itself now confirms the second half: "held back by Android: yes" |
| **Restart** | **`40c494d`** | **Passed**, 51 of 51 on Android 14 (51511067501) and on Android 16 (51511083629). Android's box was answered with Wait, RunLime was alive until the script ended it, and nothing was held back. In forced deep sleep the notice took the lone Emergency card's place after about 462 s and 461 s, stayed, and was there when the phone woke |
| App tests, one red run on this computer | before candidate 4 | `EmergencyLink.test.tsx` failed once in the full regression and could not be repeated in 44 runs. **A real, small fault (High):** a tap on "Start an emergency link" in the instant the place appears started the link without its first position; the next position, seconds later, repaired it. Fixed in one line, with a test that failed first |
| Emergency | `c5e0851` | **Passed** on Android 14 and 16, 52 of 52 on each: 51459569902 |
| Emergency | `82a2f7c` | 51476181414: Android 14 passed 52 of 52. Android 16 failed 6: the route replay did not close, and it covered the checks after it. The screen was not frozen. Whether the tap failed or RunLime ignored it is **not known**: the script had thrown its output away. It now shows it and counts the taps. Not seen again on `409ef27` |
| Emergency | `409ef27` | **Passed**, 53 of 53 on Android 14 and on 16: 51489937583. The replay closed at the first tap. **Passed on `40c494d`**, 53 of 53 on Android 14 (51511099483) and on 16 (51511114715) |
| Emergency, Android 14, first try | `40d3e5e` | 51503071598: 51 passed, 2 failed (race contact on the Emergency screen and on the lock screen). **Cause: midnight (High, 0.95).** The script made its sample race for 23:59 on 23 Dec and opened the Emergency screen at 00:02 on 24 Dec; the server's "today's race" goes by calendar day. The sample race now gets a time zone in which midnight is hours away. It also shows a small gap in the app, point 3 of [the reviewers' note](NOTE-FOR-REVIEWERS-BUILD-11.md) |
| Daily steps | `c5e0851` | **Passed** on Android 11, 14 and 16: 51459573804. **Passed on `40c494d`:** Android 11 (51511130160), 14 (51511145649), 16 (51511161485) |
| Second tries on `40c494d` | | Restart on Android 14 and steps on Android 16 needed a second try on the same commit: Maven Central refused the first machine ("429 Too Many Requests") while the APK was built, so no check had started. No emulator check failed on this commit |

Two runs (51436726802, 51454720597) tested nothing: Maven Central refused the build's downloads (429). A second try now uses Google's copy of it.

### Backups and build 11 database rehearsal (owner, 23 Dec, typed)

One approved change on `main` (`baac025`): `REAL_BACKUPS_ALLOWED: 'true'`, its comment, SECURITY-PLAN 7.1 and PROGRESS. It started no deploy.

| Step | Result |
|---|---|
| [Real backup with restore test, `main`](https://github.com/NickPittsTT/RunLime/actions/runs/51474664758) | **Passed.** Mode "real", encrypted to two post-quantum keys. File `runlime-staging-backup-2026-12-23-2038` kept until 23 Jan 2027. Restored 105 tables, 2,707 rows; every table's count matches staging |
| [Rehearsal of the build 11 database changes, this branch](https://github.com/NickPittsTT/RunLime/actions/runs/51475212583) | **Passed.** 9 of 9 applied to the restored throwaway copy; no table lost a row. Staging was only read |

The rehearsal used its own fresh staging dump and a throwaway key (this branch then still had the setting on 'false'), so it kept nothing.
Not proven: that the owner's own private key opens the file. Only the restore-test key was used.

iOS: not tested.

---

## Second review of build 11: T-4, T-5, BR-1, BR-2 (message 2026-12-23-05), 23 Dec 2026

**Older report: the section above is newer where they differ.** Nothing merged, deployed or built. No new features. "Fails before" = the new test was run on
the old source and failed.

```
git diff ee288ae..origin/claude/phase-7-integration
```

| ID | What changed for the runner | Tests | Fails before |
|---|---|---|---|
| **T-4** | When RunLime comes to the front during a run and its service is gone, the service and the card come back by themselves, whatever screen is open. "Show it again" stays for when that fails | ServiceBack (9), StopRun | Yes |
| T-4, Emergency card | It never stays as the only sign. If Android starts the service again by itself, both cards stay and keep working, and Stop removes them. If RunLime restarts without its service, the card becomes "Your phone closed RunLime. Open RunLime to go on recording or sharing". If nothing restarts, it goes by itself within a minute | Emulator flow `phase7-restart` | See below |
| T-4, run card | Ongoing, like the Emergency card, so "clear all" leaves it | ServiceBack, emulator | Yes |
| T-4, emergency link | Its service and card come back the same way | EmergencyLink, emulator | Yes |
| T-4, help line | "Xiaomi, Redmi and POCO phones: ... Battery saver to No restrictions and turn on Autostart": on the start screen, and now also beside the missing-position notice during a run | RunTracker | Yes |
| **T-5** | Total time is the real time from Start to Stop. The run screen and the summary say, for example, "No position for 24 min. Distance may be too short." The summary adds that this time is not in Moving time or pace. The route still breaks there | runs, RunStats, RunTracker, 071 | Yes (071 is new) |
| **BR-1** | After "Pain or unwell" the library, the season sessions and the circuit timer show the same pause and Resume, and start nothing until Resume. A free run or walk stays possible | CoachLibrary, CoachSeasons, SessionTimer | Yes |
| **BR-2** | A new emergency link also closes the one that ended by itself | 070 | Database test, not run on the old code |

### Message 2026-12-23-06

| Item | Answer |
|---|---|
| 1. **BR-3**, test 071 | You were right: it was never on the branch, though my report named it. A script of mine stopped halfway and I did not check. **Now added** (9 checks): saved, null from an older app, negative, too long and not a number refused, stored value unchanged, updated on resend, in the export, not readable by another runner |
| Same cause | The emergency script's force-stop check (S02) still expected the question, though choice 2 said it was changed. **Now changed:** the run must go on by itself, then Stop, then discard |
| 2. **EM-3** | Corrected in `35b134a` |
| 3. T-4, old and fixed app | Old app fails: cause below. Fixed app: section below and the Checks table |
| 5. **HyperOS case** | New part of `phase7-restart`, for a run and for an emergency link, on Android 14 and 16: process ended, service dropped, positions sent to RunLime the way Android sends them, RunLime not opened. Expected: "Your phone closed RunLime", also on the lock screen, never the Emergency card alone; opening RunLime brings the service and both cards back |
| 7. Daily steps run | Script. The library checks ran while the pain pause held the library; they now run after Resume. The Coach and library checks now scroll to the notice (on Coach it stands below the season card) |
| 8. **BR-4** | Each held Start button in the library and in the season card now says why: "Paused because you felt pain or unwell. To start again, press Resume Coach ...", and where to find it. The two tests failed on the old source |

### Run 51411382205 (`7ce77b2`): the HyperOS case passes, and one real fault found

| Finding | App or script | What was done |
|---|---|---|
| HyperOS case, run and link, Android 14 and 16: "Your phone closed RunLime" shows, also on the lock screen; no lone Emergency card; opening RunLime brings the service and both cards back | All passed (High) | Nothing |
| **After a gap, "Stop shows the summary" failed on both versions.** The notice about the gap, with the Xiaomi help in it, pushed Stop half under the Emergency bar and "Stop run" out of view. A runner had to scroll to stop | **App, from my T-5 change** (High for Stop, seen on the screenshots; Medium for "Stop run") | The Xiaomi help now stands below Pause and Stop, and the map is lower while Stop asks. Test failed on the old source |
| Sign-in "stopped" on Android 14; everything after it worked | Script | The activity notice came later than the 8 seconds the script waited; now 30 |

Run 51422846778 (`2cfcc85`) tested nothing: the Android build stopped because Maven Central refused downloads ("429", too many requests). Run
51411403579, emergency link, Android 14: 1 of its checks failed, Stop after a force stop. **Script:** it sent no positions after reopening, and after 30 s
without one the run screen offers Save, Continue or Discard (C2, your rule); the script now sends them (Medium until the repeat run passes).

Seen, not changed: the timer on the run screen goes on during a gap (your rule of 12 December, R3); the summary takes the gap out and says so.

### The one failed T-4 check in run 51400668869: script fault, on Android 14 and 16. Confidence: High

"A minute is gone without a word" failed on both versions, because the script judged an **empty** screen text. It read the screen while
positions kept coming; Android's screen reader gives nothing while the map keeps moving. The screenshots of that moment show:

| | Android 14 | Android 16 |
|---|---|---|
| Run screen after reopening | 0.50 km in 2:41, unbroken line: the service had restarted at once, so nothing was missing | 0.20 km and "No position for 1 min. Distance may be too short." |
| Summary | 0.94 km, moving and total time both 4:12 | Says it again |

The empty text also means that two passes in that run proved nothing: "goes on without a question" and "no missing-notification notice". The
script now reads the screen before the positions start again, tries several times, and fails if it could not read it. It also no longer
counts the service as running when there is no process.

### Cause of T-4, proved on the old app (run 51392541375). Confidence: High

| | Android 14 | Android 16 (the owner's version) |
|---|---|---|
| After the process was ended | Android started the service again by itself. Recording went on (0.50 km, no gap) | Nothing was started again. No process, no recording |
| Cards | Both stayed, but the run card was frozen | **Run card gone, Emergency card alone**, as the owner saw |
| On opening RunLime | It said "The recording notification is missing" | It asked instead of going on |
| After the run ended | **Both cards stayed for good** (found here, same cause, fixed) | The same |

My first version of the fix (`5167046`) stopped the service that Android 14 had started again, which would have ended a good recording. This run showed it
before any review; the newer commit takes that service over instead.

### Run 51372469522: app fault or script fault

Repeated on `ee288ae` with only the script changed (run 51391240382, Android 14 and 16): 13 of the 14 checks now pass, the street line did not.

| Failed check | Fault | Evidence |
|---|---|---|
| **Sharing notification missing, before and during a run, and gone with the run** | **Script** (High) | Android's own list of notifications, printed in the repeat run on both versions: "You are sharing where you are" is there without a run, during a run beside the run card, and after the run. It goes with Stop. No app code for it changed in between |
| Race contact, on the screen and on the lock screen | Script | Passes once the sample user is going to the race (FA-14 rule) |
| Street wording | Script | Both phones show "Near Wrightson Road, Woodbrook, Port of Spain". The check had a typing mistake and could never pass; corrected |
| Link on without a run | Script | Passes after scrolling up to the notice |
| Coach plan | Script | Passes after closing the notice on top |

A different, real fault in these notifications was found with T-4: they stayed after Stop if the phone had ended RunLime before. Fixed there.

### Choices to check in the review

1. **One hour.** A run whose last position is up to 1 hour old goes on without a question. After longer, the old question stays (Continue,
   Save, Discard), because the run may be long over and RunLime would otherwise record someone at home.
2. **A force stop** now counts the same: the run goes on when RunLime is opened. Before, it asked. The emulator check S02 was changed to match.
3. **Total time now includes a manual pause.** Moving time shows the time without it. Before, both left it out.
4. **Pace:** the missing time and the missing distance are both left out, so a gap does not make the pace faster. The summary says so.
5. **Two new migrations** (`20261223000800`, `20261223000900`): the second keeps the missing seconds with the run, so an opened old run can still say it.
   Runs from before this show nothing, because the number is not known.
6. **Not counted as missing:** a slow first position after Start. It counts in Moving time, so it makes the pace slower, never faster.

### Phone test for T-4 and T-5 (HyperOS cannot be proved on an emulator)

1. Settings → Apps → RunLime: Autostart on, Battery saver "No restrictions".
2. Start a walk. Walk 5 minutes. Clear all apps. Lock the phone and look: no Emergency card alone after a minute.
3. Walk 5 more minutes, open RunLime, lock again. Expect the run card with moving time.
4. Stop. Total time must match your watch. If positions were missing, the summary says for how long.
5. Do steps 2 and 3 again with an emergency link and no run. Expect "You are sharing where you are".

### Checks

| Check | Result |
|---|---|
| App tests | 765 pass |
| Shared tests | 486 pass |
| Lint, types, secret scan | 0 errors |
| CI on `ee288ae` | Passed, run 51391250028 |
| CI on `5167046` and on `f13e167` (database tests, website) | Passed, runs 51394567329 and 51400736054 |
| Emulator, T-4 on the **old** app (`3833b4b`), run 51392541375 | Failed, as it must: cause above |
| Emulator, T-4 on the fixed app (`3c4b5c2`), run 51400668869 | One check failed on both versions: script fault, explained above |
| Emulator, T-4 and the HyperOS case (`7ce77b2`), run 51411382205 | HyperOS case passed; Stop fault above |
| Emulator, T-4 and the HyperOS case, newest commit | Running |
| Emulator, emergency link and one-tap Emergency, newest commit | Running |
| Emulator, daily steps, plans paused after pain, library, newest commit | Running. The earlier run 51394579686 had five script faults (item 7); I stopped it |
| CI with the new test 071 (`7ce77b2`), run 51411377078 | Passed: test 071 and all 1328 database checks |
| CI, newest commit | Running |
| iPhone | Not tested |

---

## Build 11 corrections (messages 2026-12-23-02 and -03), 23 Dec 2026

**Parts 1, 3 and 2 are coded, the emergency link last. Ready for review.** Nothing merged, deployed or built. The seven new
migrations ran only on throwaway databases. "Fails before" = the new test was run on the old source and failed.

Review from the commit before the corrections to the newest one:

```
git diff 48603b9..origin/claude/phase-7-integration
```

### Part 1

| ID | What changed for the runner | Tests | Fails before | Commit | Still needs a phone |
|---|---|---|---|---|---|
| FA-01 | "Pain or unwell" pauses every plan until you resume | EventPlan, Journey, PlanLink | Yes | `8b6e6c0` | Report pain with a race plan on |
| FA-02 | A recovery walk never says run (screen, voice, vibration) | RunTracker, LockScreenStats, eventPlan | Yes | `8b6e6c0` | Listen to one recovery walk |
| FA-04 | The street leads and always belongs to the position shown; an old one shows its age; no written coordinates | Emergency, location | Yes | `1640a28` | Walk two streets with the sheet open |
| FA-05, IR-10 | Stop is retried until the server confirms, also after a restart | LiveClosing | Yes | `1640a28` | Stop with no signal (needs a follower) |
| FA-06 | Names of who sees the link, before the tap | Emergency | Yes | `1640a28` | Needs a follower |
| FA-14 | A saved race contact ends with its race | Emergency, 067 | Yes | `1640a28` | No |
| T-2, T-3 | Says when sharing has not started; Pause and Stop stay in reach | LiveClosing, Phase7 | Yes | `1640a28` | Look once |
| FA-15 | A save cut short keeps the last good copy (Coach, plans, sign-in) | chunkedSecureStore | Yes | `bad4822` | Update over build 10: Coach and sign-in still there |
| FA-07 | Sign-up accepts only the Terms and Privacy published now | ActivityNotice, 001, 026 | Yes (app); 001 is new | `d8efdec` | No |
| FA-08 | Notices are remembered per account | PilotNotice, ActivityNotice | Yes | `d8efdec` | No |
| FA-09 | An earlier account's data goes when another signs in | AccountData | Yes | `d8efdec` | Switch accounts once |
| FA-10 | Steps off always wins | Steps | Yes | `d8efdec` | Turn steps off, wait an hour |
| FA-11 | Leaving a challenge is retried until confirmed | Journey | Yes | `d8efdec` | No |
| FA-12 | Files made for sharing are deleted afterwards | ExportFile | Yes | `d8efdec` | Share one GPX to WhatsApp |
| FA-21 (counts part) | Counts turned off stay off | Usage | Yes | `d8efdec` | No |
| IR-13 | Old stored positions are never counted | StopRun | Yes | `456d416` | Yes: distance against another tracker (C3) |
| IR-09 | The run notification is checked every 10 s; "Show it again" if missing | LockScreenStats, RunTracker | Yes | `456d416` | Pause and resume while locked |
| IR-07 | The pace table always ends with the total time | runs | Yes | `456d416` | No |
| FA-03 | Plan minutes match what the week asks; the strength day is named | eventPlan | Yes | `456d416` | No |
| FA-13 | Files that can't be deleted now are deleted later, also after the account is gone | DeleteAccount, StoredFiles, 069 | Yes (app); 069 is new | `456d416` | No |
| FA-17 | Weight can no longer be sent to the server; the field says what stays on the phone | RunTracker | Yes | `456d416` | No |
| **T-1** | See below | Push, 030 | See below | `61761e5` | Yes, see below |
| Q10 (step 11, code) | Old public key out of the website list. The deploy check follows the list | appLinks, ApkSigner | Yes | `cb91c47`, `8157755` | No. Live with the build 11 release |

### T-1: the race notices (cause found, Confidence: High)

Read only, with existing access. No token, account or message text was printed.

| Time (TT) | What happened to the race | Notice made for you |
|---|---|---|
| 09:48:00 | Postponed | **"Check in again"**, because your check-in was closed |
| 09:48:39 | Back on | **None** |
| 09:49:01 | | The server sent the one notice to **two registered phones**. Expo's receipts: one delivered, one "device not registered" |
| 09:49:19 | Cancelled | **None** |

1. **Why only one arrived:** "postponed", "back on" and "cancelled" went only to people who answered **Going** or **Maybe**. Nobody
   had answered on that race; you had only checked in. The server holds no such notice at all for that day. What you saw
   in the app was most likely the race page itself, which always shows the current state. (Medium)
2. **The second phone** was an old registration, most likely build 9. The server removed it by itself at 10:05.
3. **Fixed:** "back on" and "cancelled" now also reach people who checked in, or whose check-in a postponement closed.
4. **Another fault found on the way, fixed:** while open, the app registered the phone again and again, at least 40 times in 7 seconds
   (10:13). It wasted battery and data. It now registers once per phone token.

The push part has a test that fails before. The database test (030, five new checks) is new and was not run on the old code; your own test
is the "before".

**Phone test for build 11:** check in without answering, then postpone, put back on and cancel. Expect "Check in again", "is back on"
and "is cancelled". Then once more with **Going**: expect "is postponed to", "is back on" and "is cancelled".

### Part 3 and Part 2

| ID | Result | Tests |
|---|---|---|
| Q14 | Workout library groups fold like the menu, closed at first, one open at a time, each with its number of workouts | CoachLibrary |
| Q15 | **Social** right under Coach: Race photos, Followers and following, Chat, Clubs, Leaderboards. Unread chats show on the closed heading. Same links | SideMenu, HomeScreen |
| Item 7 (D1) | One tap opens the Emergency screen. It calls nobody and shares nothing. It stays in the bar at the bottom, apart from Pause and Stop | Emergency |
| Item 8, three contacts (L-3) | Up to three people. On the Emergency screen, SMS or WhatsApp opens with your place typed in; you press send. Works without a connection (SMS). A new person can be saved only after you tick that they agreed | Emergency, AccountData, emergencyContacts |
| L-5 | A race's medical tent and contact are deleted 2 days after its current date, by an hourly job. The phone's copy already ends on race day (FA-14) | 067 (12 new checks) |
| Item 9, emergency link (L-3, L-4) | "Start an emergency link" on the Emergency screen, with or without a run. Opens in any browser, no account. Street first, time, map link. 6 hours or until **Stop sharing**; asks at 3 hours; reminds 15 minutes before the end; last street for 24 hours only if nobody stopped it. Design: `docs/phase-7/EMERGENCY-LINK.md` | EmergencyLink (21), emergencyLink (4), 070 (45), web app-first |
| Found on the way (MR7-01), fixed | Live sharing with followers could end by itself in a long dead spot, when the phone's sign-in expired there. Now it is a gap like any other | EmergencyLink; fails before |

**Phone tests for the emergency link** (needs staging with the new migrations, so after the release step you approve):

1. Without a run: start the link, send it to yourself, open it on another phone in a private browser window.
2. Lock the phone, walk 200 m. The page must follow, with the right street.
3. Start and end a run. The link must stay on.
4. Turn on airplane mode, press Stop sharing, turn it off again. The page must go empty.
5. Leave one link on for 6 hours: question at 3 hours, reminder, end, last street.


### Known limits

- **Emergency link, stopped with no connection:** the phone stops sending at once, but the link closes only when RunLime is open and has a connection. The app says so.
- **Emergency link and phone makers' battery savers** (Xiaomi and others): the maker can stop the app in the background. The page then shows the last place and its age. Phone test 2 shows it.

- FA-14: if the app is never opened again, an expired forecast place stays on the phone until the next opening.
- IR-09: the app can tell when Android has no recording notification, not when the phone itself hides one.
- FA-13: the published account-deletion text says files go "immediately". It needs one more sentence, on the legal branch.

- L-5: a race postponed **without a new date** keeps its contact until it gets a date or is cancelled, because there is no date to count from.
- WhatsApp needs a full number. A local number with 7 or 10 digits is taken as Trinidad and Tobago (+1); any other number without + gets SMS only.
- The lock-screen sheet does not show your saved contacts, because anyone holding the phone can open it.

### Checks

| Check | Result |
|---|---|
| App tests | 750 pass |
| Shared tests | 485 pass |
| Lint, types, secret scan | 0 errors |
| CI on `ea919ad` (database tests on all new migrations, website in a real browser) | Passed, run 51370433977 |
| CI on `d58903d` | Failed on one website test that still expected the old public key (Q10). Test corrected in `1bc1baf` |
| Emulator: daily steps and library groups, run 51365934947 on `d58903d` | **Failed**, 7 checks: 1 app bug (3 checks, fixed in C-136) and 2 outdated script checks. Repeated on the fixed commit, see below |
| Emulator: one-tap Emergency, lock screen and the emergency link, run 51372469522 on `ea919ad` | **Failed**, 14 checks; causes below, no app bug found so far. Repeated on the fixed commit |
| iPhone | Not tested |

**What the two emulator runs showed (23 Dec)**

| Failed check | Cause | What changed |
|---|---|---|
| Library circuit did not open (Android 11, 14, 16) | **App bug, mine (Part 3).** With one group open, opening a lower one closed it and moved the page, so the first workouts were off the top | Fixed, also in the side menu. `FoldReveal.test.tsx`: 2 of 3 fail on the old code, 3 of 3 pass now |
| No event plan | Script: the line now also names the strength circuit. The screenshot shows the plan | Script |
| No 30-day view | Script: since FA-01 the pain pause ends only with Resume, not by answering again | Script presses Resume first |
| Race contact, on the Emergency screen and the lock screen | Script: since FA-14 only a race you are going to shows without asking; the sample user had not answered | Script answers Going |
| Street line | Script: the test position was 4 minutes old, and the screen correctly said "Last known place, 4 min ago" (FA-04) | Script sends a fresh position |
| Link on without a run | Script: the notice with Stop sharing was above the part on screen | Script scrolls up |
| Sharing notification missing (Android 14; during a run on 14 and 16) | **Probably the script** (0.8): the check can miss a notification that is there. Android 16 did show it before and after the run. The same fault means "goes with Stop" was not proved either | Script now prints the notifications. **Open until the repeat run** |
| Coach plan made | Script: the "link is closed" notice pushed the answers down | Script presses OK first |

These parts of the link did pass on Android 14 and 16: positions reached the server, went on with the app away and the screen off,
and after the run ended; Stop removed everything from the server.

---

## Message 2026-12-22-02: knowing there is an emergency when the runner cannot act (22 Dec 2026)

**Proposal ready for the Main Reviewer.** Nothing built, no code, no deploy, no spending. Nine decisions (E1 to E9) for the owner
at the end of the file.

```
docs/phase-7/EMERGENCY-DETECTION.md
```

Next: the Main Reviewer checks it, the owner decides. The build 10 fix list waits for the owner's one message.

## Owner message of 21 Dec 2026 (evening): D-14, MR7-15, Q1, Q2

| Item | Result | Tests | Confidence |
|---|---|---|---|
| **MR7-15** (IR-01) | Fixed (C-87). The upload queue stops when the account changes. Each upload carries its own account's sign-in, so a run can't be filed under another account even if the change happens in the same instant | Two accounts with a delayed reply: A, signed out, B with its own run, then A again; expired sign-in; signed out | High in tests; the independent retest stays open |
| MR7-15, found while fixing | A run finished after the sign-in expired could have gone to the next account. Now it is saved for whoever pressed Start | `StopRun.test.ts`, `RunDbAccounts.test.ts`, `SessionRuns.test.tsx` | High |
| **Q1** map | Done (C-88): dot with accuracy ring, follow-me, Recentre, pinch and zoom buttons, on the run map and the live-sharing map | `LiveMap.test.tsx` (5) | High in tests; Medium until seen on an emulator and your phone |
| **D-14 = A** | Steps 1 to 7 done, 22 Dec 2026 (see "Signing key" below). Not deployed, not built | `ApkSigner.test.ts`, `appLinks.test.ts` | High in tests; Medium until build 10 is checked |
| **Q2** run notification missing on the Redmi | **Lock screen: in build 10** (MR7-16, approved). **Empty notification panel: not in build 10**, after your Phase 7 tests and before other testers join. Checklist item 12 added | `Emergency.test.tsx` | Medium until the emulator screenshots |

The live-sharing map shows no accuracy ring, because the runner's accuracy isn't stored on the server. Waiting runs now also upload as soon as you sign in; before, you had to open a run screen.

### Signing key (MR7-14, D-14), 22 Dec 2026

| Part | Result |
|---|---|
| Website list (`assetlinks.json`) | New key first, old public key second. The old one goes at step 11, before any tester installs |
| `eas.json` | No build profile uses the public key any more (staging and development) |
| Build check | Accepts only the new key. The public key, any other key, two signers or an unreadable APK all fail, and the download link is shown only after the check passes |
| Build 9 | Now fails this check too, on purpose |

New SHA-1, for Google Cloud and the Firebase key:

```
C7:5B:1D:28:5D:56:68:25:E2:30:2E:2F:13:42:D1:71:84:4D:03:F1
```

The Firebase key was never restricted (owner), so nothing needs adding for build 10. R17 stays a before-pilot item.
**Not checked yet:** that Expo really signs with the new key. Only
build 10 can show it, and the check stops it if not.

### Released to staging, 21 Dec 2026, from 22:22 TT

The Main Reviewer's row 52 says **PASS** at `f081a73`. Done in the approved order:

| Step | Result |
|---|---|
| Merge to `main` | Done: `main` is at `f081a73`, the reviewed commit |
| Database (run 50953379911) | **Pass:** 22 of 22 changes applied; Security Advisor shows no ERROR. Published legal texts are the same versions as before |
| Website (run 50953379864) | **Pass:** it waited for the database first (C-100 worked on its first real use) |
| `assetlinks.json` | **Live** with exactly the two expected SHA-256s; the `/live/` page answers |
| APK 10 (EAS 39d233db, commit `f081a73`) | **Pass** (check run 50957502558): signed with the new key (both fingerprints match), no secrets, no background location, all three native patches present, Firebase config present. One build used |

Install link for APK 10 (**uninstall build 9 first**; SIGNING-KEY-PLAN step 10):

```
https://expo.dev/artifacts/eas/nXH-9SE3Pp-EYfjhiwaf0uigkTbRgVFcS86JUaOrXnE.apk
```

**Emulator run 50950802622 (`f081a73`), Android 14 and 16:** the signing check refused a real APK signed with the public key
(**pass**). Every emergency, lock-screen, race-link and live-link check passed again. Three failures on both versions, one cause, in
the test script and not the app: it skipped the Discard button because it sat lower than the script allowed, so the "Discard
this run?" box stayed open and blocked the rest (C-104, fixed). S02 was not reached in this run. The
Coach, journey and voice checks after it did not run this time; they passed in run 50936284021 on `255e845`.

**Re-run 50960470222 (same app code), Android 14:** the Coach, journey and voice checks pass. Four failures, two causes, both in
the script: the test race fell after midnight in Trinidad (three race-day checks; the app was right not to show it), and the
tap for Discard hit the Emergency bar again. Both fixed (C-104). Stopped before Android 16 to run the fixed script.

**Final run 50968873617 (`b545cef`, same app code as `f081a73`), Android 14 and 16: all 81 checks pass, no failures.**
**S02 is proven on both:** after a force stop during a run, the app offers "You have an unfinished run" with the route, distance
and time up to that point, and Discard works. Picture: `docs/phase-7/screens/s02-after-force-stop.jpg`. Not tested on an emulator:
"Continue recording" after a force stop, and the Redmi (HyperOS). The same Discard fix in the daily-steps script has not been run
on an emulator yet; that flow passed before the change.
Next key step: 11, remove the old public key from the website and the old Google client, before any tester installs.

### Conditional approval for the night of 21/22 Dec 2026 (owner)

Only if the Main Reviewer's row in `docs/owner/INBOX.md` says **PASS**: merge to `main`, staging website, confirm
`assetlinks.json`, then one EAS build (staging profile). The link is sent only if the signing check passes. STOP, or no
row by 02:00 Trinidad time: nothing happens.

**What the merge starts by itself** (`deploy-database.yml`): 22 new Phase 7 database changes on staging. The Edge
Functions are deployed again without changes, and the published legal texts are synced without wording changes. The
Phase 7 legal drafts are **not** published. The owner approved the database part, only after the PASS row, and if any
database change fails: no website deploy, no APK, report here.

**There is no staging backup.** Correction: Claude first told the owner that a nightly backup from 21 Dec, 12:51, existed.
That job was a self-test. Real backups have been on hold since 10 Dec, until the owner confirms the redone keys
(SECURITY-PLAN §7.1), and nothing was kept. Claude also has no staging access outside GitHub, so it can't make a private
copy. The owner then approved going
ahead without a backup (option A): staging holds only test data. Backups stay as they are; the owner confirms the keys
this week, before any pilot runner's data goes in.

**The owner's conditions for the merge:**

| # | Condition | State |
|---|---|---|
| 1 | Main Reviewer's PASS row in `docs/owner/INBOX.md` | **Pass** (row 52, `f081a73`) |
| 2 | The same 22 changes pass on the throwaway copy of staging, row counts checked | **Pass** (run 50945142009, commit `fcb8567`): 101 tables and 2,568 rows restored and matching; 22 of 22 applied; no table lost a row; nothing kept |
| 3 | A failed database change stops the website and the APK | **Pass** (C-100), worked on this merge. The APK is started by hand only after both deploys pass |

**For the Main Reviewer:** review C-93 to C-103 at this commit. Commits after it tonight change only this report. It replaces
`fcb8567`, whose CI failed once (C-102). CI on this commit: **pass** (run 50950800060). Emulator run: 50950802622.

```
f081a73
```

**Added for this:** the website deploy fails unless the live `assetlinks.json` has exactly our keys and `/live/` answers
(C-99); it waits for the database deploy and stops if that failed (C-100); the 22 changes can be rehearsed on a throwaway
copy of staging (C-101).

### Website bug found tonight (C-102)

CI failed once on `fcb8567`: an organiser moved a start pin, the website said "Saved.", but the old pin was stored. A re-run
passed, so it was tracked down instead of ignored.

- **Cause:** the map's stylesheet loaded late. Until it arrived, the form showed what was typed for a moment, went back to the
  old value, and Save sent the old value. On a slow phone this could last seconds. It affected any field of the race form.
- **Fix:** the stylesheet now comes with the page.
- **Proof:** a new test with a slow map failed every time before the fix and passes after it.
- **Older than Phase 7:** the same symptom was seen earlier and only partly fixed then.

### Second emulator run, emergency flow (run 50936284021, commit `255e845`, Android 14 and 16)

All app checks pass on both, including the four fixes (C-95, C-96): the run starts normally, a drag stops follow-me on Android
14 too, and the audio goes back to music. **One failure, a script fault (C-103):** the second run never started, so reopening
after a force stop (S02) was not proven here; run 50968873617 above proves it.

### Second emulator run, daily steps and Coach (run 50936287262, commit `255e845`, Android 14, 16 and 11): **all pass**

The whole run is green, no failures. Newly proven on Android 14 and 16: the pain answer shows the stop message with 811 (or
990) and pauses Coach; the event plan; the location prompt, and refusing it starts nothing. On all three: the library interval
session and the circuit timer. Pause and Stop are in view in a Coach session on all three versions:
`docs/phase-7/screens/c96-pause-stop-in-view.jpg`.

**Later:** S02 and the signing check on a real APK both passed (see above). **Still open:** a pace of 10:00
or slower on one line is fixed in code but not pictured.

### Emulator results, 22 Dec 2026 (Android 14, 16 and 11)

**MR7-16 is proven on stock Android 14 and 16** (run 50924398092, commit `1f826d8`), with the phone's default settings. Pictures: `docs/phase-7/screens/mr7-16-lock-screen.jpg`.

| Check | 14 | 16 |
|---|---|---|
| Run notification on the locked screen, with time, distance and pace | Pass | Pass |
| Emergency notification on the locked screen | Pass | Pass |
| Both channels: no sound, no vibration | Pass | Pass |
| Stats text changes while locked | Pass | Pass |
| Tapping Emergency opens the sheet without unlocking; the phone stays locked | Pass | Pass |
| Google's location box no longer covers the numbers (MR7-17) | Pass | Pass |
| Emergency notification goes at Stop; run summary; route replay; map views | Pass | Pass |
| Map dot and follow-me; Recentre after a drag | Follow passes, **drag failed** | Pass |
| Spoken cue only lowers music | Pass | Pass |
| Status bar on the dark Profile, Rainy days (run 50919774289; status bar also on Android 11) | Pass | Pass |

Both runs are marked failed because of other checks. **App problems found and fixed:**

1. **Old first position (C-95).** Android 14 handed over a position from 6 minutes before Start. The run showed "Unfinished run" at once and a total time of 0:00, and distance from the old place could have counted. Such a position is now left out and never shared.
2. **Pause and Stop below the screen in a Coach session (C-96).** My map switch had pushed them down. They now sit side by side right under the map.
3. **Slow pace on two lines (C-96).** 10:00 /km or slower now stays on one line.
4. **A drag on Android 14 did not stop follow-me (C-96).** The likely cause, a lost first event, is handled. Confirmed on Android 14 and 16 (run 50936284021).

The remaining failures were script faults (C-97). The later runs above cover what was missing here.

**Added to the Redmi checklist:** 12. During a run, lock the phone. Look for the **run** notification and the **Emergency** notification, on the lock screen and in the notification panel. Do it once with RunLime alone and once with MapMyRun also recording. Check each time that distance keeps counting.

---

## Main Reviewer Part 4: MR7-11 to MR7-14 (21 Dec 2026)

| Item | Done | Commit | Tests | Confidence |
|---|---|---|---|---|
| MR7-11 | "Share my location with followers" now sends the nearest address, the coordinates, a map link **and** the live link in one message. If the position isn't known yet, the message says so | `6b9dbf6` (C-83) | `location.test.ts` (2), `Emergency.test.tsx` (2) | High |
| MR7-12 | Live links are `https://<website>/live/<id>` on both screens that send them. They open the app. Without the app, the page says to open it in the app and lists 811, 999 and 990; it never asks for or shows a position and is kept out of search engines. The server still decides who sees the position. Old links keep working | `6b9dbf6` (C-84) | `appLinks.test.ts` (2), `LiveLink.test.tsx` (3), `buildConfig.test.ts`, website e2e `app-first` | High for the code; **Low on a real phone** until the Redmi check |
| Credit | "© OpenStreetMap contributors" on both emergency screens whenever an address is shown | `6b9dbf6` (C-85) | `Emergency.test.tsx` | High |
| MR7-13 | C-82: CI green, including pgTAP `068_checkin_same_moment` (run 50910561791) | `f1d67ad` | 5 | High |
| MR7-14 | Plan only, nothing changed: `docs/operations/SIGNING-KEY-PLAN.md` | | | 0.9 |

**Order matters for build 10:** the website with the `/live/` page and the link file must be deployed **before** build 10 is
installed. Until then live links show "not found" and Android opens links in the browser.

**Added to the Redmi checklist:** 11. Send a live link by WhatsApp and by SMS: it must be tappable, open the app for a chosen follower, and show the page without a position on a phone without the app.

**D-14: answered A** (21 Dec 2026), change the key before build 10.

---

## Report 5: 21-11 finished, emergency button, app-first website, map replay, trainer pack (21 Dec 2026)

Messages 21-07, 21-11 §7, §9 and §10, 21-12, 21-15 item 9, 21-18 and 21-19. Map rows C-61 to C-80. Nothing was merged to `main`, deployed, built as an APK or changed in credentials.

### Corrections to what I told you earlier

1. **Morning rain message.** I said it was scheduled when the app opened. It was only scheduled when the Coach screen opened. Fixed (C-63).
2. **"Raining?" button on race-plan days.** I said those days had it. They didn't. Added (C-64).
3. **Missing native files.** Three Android files (morning rain notice and lock-screen emergency sheet) were hidden by a `.gitignore` rule and were not in the branch until C-78 (`ec168d6`). My local checks passed because the files were on my machine. **Main Reviewer: please review the rain notice (C-65) and the sheet (C-74) from `ec168d6` on.**
4. **Coach could plan 3 strength sessions a week** after a weight plateau; your rule is 2 at most. The 180-day samples for the trainer pack showed it. Fixed with a new test (C-79).

### What you get

**21-18 and 21-19**
- W-1 recorded: free Open-Meteo plan for the pilot, paid plan decided in Phase 8.
- W-2 done: rain and thunderstorm messages on race-plan days, same rules. None on race day or a tune-up race day.
- MR7-08 (profile check in `my_run_stats`), MR7-09 (background rain check while step reading is on, otherwise the setting says so) and MR7-10 ("Keep on phone only" and the reason in plain words) are done.

**After 6 months (21-11 §7) and long-term extras (§9)**
- "Your 6 months", then "What's next?": keep going, level up, train for an event, new goal, new twist.
- Ten focus programmes of 6 to 8 weeks, a yearly review with a share card (never weight or body data), 34 personal milestones (off until switched on) with spoken reflections, and 24 monthly challenges.
- Friends see only that you joined a challenge, only if you both follow each other and both switched it on. "Delete my Coach data" doesn't switch that off, because it lives on the server; the screen has its own button.
- "You're ready for a …" uses measured runs only and never offers the marathon.
- Reviews count outings on this phone only, so a new phone starts fresh.

**Emergency button (21-12)**
- On the run screen in every state, the run summary and the race page on race day. A tap only explains; holding for 1 second opens the screen.
- Large 811, 999 and 990 buttons open the dialler with the number filled in. RunLime never calls by itself and has no permission to place calls.
- "Where am I": coordinates in large text, plus the nearest address when online. One tap starts live sharing with approved followers (five at most per link).
- Race teams enter the medical tent and an emergency contact on the website. Runners see them on race day only, also without signal once loaded.
- On a locked Android phone, a quiet "Emergency" notification beside the run opens a separate small screen. Nothing else in RunLime can be reached from it. Anyone holding the phone can see your position there; that is on purpose, so a helper can use it.

**App-first website (21-12)**
- "Open app" banner on every public page. Race links open the app if it is installed. The "Join the pilot" page switches to the Play Store with one setting.

| Runner-facing on the website | Now |
|---|---|
| Going, check-in, photos, training plan, follow, race chat, "This is me" | "Do this in the app" |
| Runner profile on the Account page | Removed |
| Race calendar, race pages, results, going counts, share, register link, add to calendar, legal, support | Kept (public information) |
| Data download and account deletion | Kept (legal rights, and for people without the app) |
| Sign-in and profile completion | Kept (organisers and admins need them) |
| Suggest-a-race code | Has no page; not visible |

**Map replay (21-07)**
- "Replay my route" on the run summary and run page: the line draws itself with a tilted camera following, Skip, then the whole route. Pauses and gaps are never drawn. Without a connection it plays on a plain background from the saved route. Only you can open it.
- Map view switch Outdoors / Light / Dark on the run screen, summary and run page. Outdoors is the map as before. No satellite.

**Trainer pack (21-11 §10):** `docs/phase-7/coach/TRAINER-PACK.pdf`. It is long because it holds everything; page 1 tells the trainer which sections matter most (1, 2 and 6).

### Tests and results

| Check | Result on `cad83f3` | Confidence |
|---|---|---|
| Mobile jest, tsc, eslint | 622/622 (93 suites); tsc clean; 0 errors, the 3 old warnings | High |
| Shared vitest, tsc, `test:content` | 464/464; clean; 17/17 | High |
| Website tsc, eslint, production build | clean; clean; builds | High |
| Rain rule, Kotlin against TypeScript | 400/400 cases match | High |
| Secret scan (CI, whole history) | passed | High |
| CI: unit tests, database tests (pgTAP), website end-to-end | green on `c896e83` (run 50914644888): pgTAP 1,232 in 74 files; website end-to-end 51/51. The run before it failed one website test, which was a real bug in the race team's emergency form (typed text wiped on a slow page); fixed in C-86 | High |
| Emulator: emergency button, locked phone, replay, map views, §7 and §9 screens | **running** (run 50908326032) | Low until finished |
| Emulator: status bar on Android 11/14/16, Rainy days | **running** (run 50894598514, older commit); repeated on the current commit afterwards | Low until finished |

### Known limits

- Nothing here has been on a real phone yet. HyperOS on your Redmi may hide or delay the Emergency notification and the background rain check; both are in the checklist below.
- iOS: not tested. The lock-screen sheet is Android only.
- **Now decision D-14 (Part 4, MR7-14):** the pilot build is signed with Expo's public standard debug key, so anyone could sign an app that Android accepts as an update or as the owner of our links. Moving to our own key is a credentials change and means a reinstall, which loses data kept only on the phone (Coach, waiting runs). It is needed before the Play Store and is your decision.
- The final domain needs a new build (the address is built in) and the Play signing fingerprint in the website's link file.

### Build 10 checklist for your Redmi (scenarios S01 to S11, additions)

1. S01: start online, switch to airplane mode mid-run, finish, reconnect. One run, right distance.
2. S02: take a phone call during a run; force stop the app during another and reopen it.
3. S03: one continuous walk of at least 1.5 km beside another tracker (C4).
4. S04: battery saver on, screen locked, 30 minutes or more.
5. S05: Bluetooth music during a Coach session, then a WhatsApp call. Music should dip, not stop.
6. S07: sign out with a run waiting, sign in again.
7. S08: a test race postponed, restored and cancelled after you said you're going.
8. Emergency: lock the phone during a run, tap the Emergency notification, check the numbers and position. **Don't press call.**
9. Rain message at 06:00 on a rainy training day with step reading on, app closed.
10. S11: pace calculator at 200 and 250 km; open the app cold from a shared race link.
11. A live link by WhatsApp and by SMS (see Part 4 above).
12. Run and Emergency notifications on the lock screen and in the panel, with and without MapMyRun (see the top section).

### For you

**D-12: approved** (21 Dec 2026).

**D-13: yes, run now** (21 Dec 2026): staging only, synthetic data, no real emails or notifications, delete afterwards. Results:

Run 50910402191, on the staging database as it is today (without this branch's migrations). The run is marked failed because of the one known error below.

| Check (200 synthetic runners, 345 requests in 108 s, 50 of them arriving in the same second) | Result |
|---|---|
| One check-in per runner | **Pass:** 200 rows for 200 runners, no duplicates, none lost |
| Repeats told "already checked in" | **Pass:** 50 of 50 later repeats |
| Two taps at the same instant (75 pairs) | **Known bug:** 51 second taps were told "already"; 24 got a raw database error. No wrong data. Fixed by C-82; staging gets the fix with the approved deploy |
| "Too far" tries recorded | **Pass:** 20 of 20 |
| Response time | median 114 ms, 95% within 690 ms, slowest 927 ms |
| Notifications created | 0. No emails: accounts were made and signed in without sending any |
| Left after deletion, counted in the database | **0** accounts, profiles, races, check-ins, tries and sessions |
| Stays | Audit log lines (append-only by design; no names or emails), including 4 for the two test races |

Limits: all requests came from one computer, so this tests the database and server, not 200 phones on a weak mobile network at one place. 200 runners is the largest number tested.

**For the Main Reviewer:** `event_emergency_today` can be read without signing in (needed by the public race page, race day only). The legal drafts have new sections on the emergency button, race contacts and the website (`docs/legal/drafts/phase-7/`).

---

## Messages 21-16 and 21-17: status bar, rain and thunderstorm swaps, indoor run content (21 Dec 2026, 16:45 TT)

All three items are in build 10. Map rows C-57 to C-60. Nothing was merged to `main`, deployed, built as an APK or changed in credentials. No migration this time: nothing new is stored on the server.

### What you get

- **Profile status bar (21-16 §1, C-57 `48c80dc`).** On the dark Profile screen, the clock and status icons are white in both light and dark mode. Other screens keep their normal status bar. Emulator check added for Android 11, 14 and 16 (C-60 `278f96f`, run in progress; results go here when it finishes).
- **Codex indoor run content (21-17, merge `e4fa8ba` of `fae951a`, content files only; dispositions C-58 `7ff7593`).**
  1. New `treadmill` equipment. The treadmill session is offered only to people who said "yes" to the new Coach question about treadmill or gym access, and never during a thunderstorm alert.
  2. New content kind `weather-copy` (rain, morning, thunderstorm, lightning safety). The rain message must hold `[time]` exactly once. The morning message has no numbers or training details (it shows on the lock screen). The thunderstorm message never mentions a treadmill. All of this is enforced by the content test.
  3. Indoor swaps for run days are matched on minutes (never longer) and effort (never harder), never on distance or calories. Walk-run days get level 1 only. The person chooses, rest always wins, the circuit timer gives the cues, and no distance is recorded indoors.
  4. The five source rows moved into `SOURCES.md` ("Indoor run alternatives (brief 2)").
  The indoor modules are in the trainer pack (§4d, regenerated).
- **Rain and thunderstorm messages (21-16 §2, C-59 `70315e5`).**
  - **Trigger.** Rain chance of 60 % or more at the usual training time, or any thunderstorm risk between 05:00 and 19:00 (weather codes 95/96/99, or lightning potential where the forecast gives it).
  - **What it says.** "Rain expected around 4 pm: here's an indoor option", or the firmer "Lightning risk: train indoors or wait it out" with the safety note. One or two indoor choices sit underneath, and the person taps one if they want it. Nothing changes on its own.
  - **Settings.** A new "Rainy days" card on Coach: treadmill access (yes/no), usual training time, and the morning message switch (on by default).
  - **Morning message.** 06:00 on training days only, at most one a day, none on rest days. The lock-screen text names no training details.
  - **Offline.** The last forecast (up to 12 hours old) is used, else the manual rainy-day button as before.
  - **Privacy.** The phone sends Open-Meteo only a rough position: the last known position rounded to about 5 km, and only if location is already allowed (it never asks for location just for this). Otherwise it sends the centre of the home area. The forecast is kept on the phone for an hour. Nothing is stored on RunLime's server. Privacy draft updated (`docs/legal/drafts/phase-7/PRIVACY.md`). Lawyer question 29 extended to cover this use.
  - All thresholds are in `coach_rules.weather` and in the trainer pack, so they can be changed without code.

### `test:content` on the integrated revision (current branch head `278f96f`; same result on `7ff7593`)

```
> @runlime/shared@0.0.0 test:content /home/user/runlime/packages/shared
> vitest run test/training/content.test.ts

 RUN  v4.1.12 /home/user/runlime/packages/shared

 Test Files  1 passed (1)
      Tests  17 passed (17)
   Start at  20:42:56
   Duration  471ms (transform 110ms, setup 0ms, import 181ms, tests 157ms, environment 0ms)
```

### Tests (all run today, passing)

| Area | Tests | Confidence |
|---|---|---|
| Thresholds 59/60, thunder codes, home-area fallback, rounding | `weather.test.ts` (7, shared) | High |
| Indoor matching (minutes, effort, walk-run level 1, treadmill and thunder) | `indoorSwaps.test.ts` (7, shared), `content.test.ts` (17) | High |
| Coach screen: rain at 4 pm, thunderstorm (no treadmill), person chooses, rest day shows nothing, offline keeps the manual button | `CoachWeather.test.tsx` (7, mobile) | High |
| Lookup: rounded position only, never asks for location, home area, 1-hour cache, offline fallback, bad replies; notice at 06:00 TT, one per day, none on rest days / when off / after 06:00 / without rain, thunderstorm wording | `CoachWeatherModule.test.ts` (10, mobile) | High |
| Privacy: the weather file never reads the Coach store, never requests location, only touches the public area list | `Coach.test.tsx` "Coach privacy" (5) | High |
| CI on `70315e5` (run 50894465813) | lint, typecheck, unit tests; pgTAP 71 files, 1,175 tests incl. 063/064/065, Result: PASS; web end-to-end | High |
| Full suites | mobile jest 561/561 (88 suites), shared vitest 420/420, tsc clean, eslint 0 errors (the 3 old warnings) | High |
| Status bar on Android 11/14/16, light and dark | emulator flow `phase7-steps` (dispatched on `278f96f`) | Low until the run finishes |

### Known limits (please read)

- **Corrected in Report 5:** at the time of this report the morning message was scheduled only when the Coach screen was opened, not when the app was opened. Fixed in C-63; with step reading on (Android) it is now also checked in the background. The banner on the Coach screen always uses a fresh forecast.
- Weather messages are on the goal plan. **Corrected in Report 5:** event-plan days had no manual "Raining?" button, although this line said they did. Added in C-64, with the messages (W-2).
- CAPE is not used. Open-Meteo's weather codes and lightning potential cover thunderstorm risk; CAPE alone gives many false alarms in the tropics.

### For you

```
Decision W-1: Open-Meteo licence (lawyer question 29). Free plan is non-commercial. If counsel says RunLime is commercial, the paid plan is needed before launch (spending needs your approval). Answer: wait for counsel / approve paid plan now / other.
```

```
Decision W-2: rain and thunderstorm messages on event-plan days too? Yes (about half a day) / No, goal plan only for build 10.
```

---

## Independent review fixes (IR-01 to IR-08)

Message 2026-12-21-15; details in `review/independent-inbox` →
`docs/independent-review/responses/2026-12-21-01-claude-01.md`. Each fix is **done, awaiting the independent retest**
(none is closed until then). Map rows C-50 to C-56. Test names are as they appear in the test files.

| ID | Fix | Commit | Tests (all passing locally today) | Confidence |
|---|---|---|---|---|
| IR-01 (High) | Waiting runs are never deleted at sign-out. Each local run belongs to the account that recorded it; another account never sees or uploads it; it uploads when the same account signs back in. Warning (your approved wording) with Sign out / Cancel. Account deletion still wipes that account's runs | `6652ae9` | `RunDbAccounts.test.ts` "IR-01: sign-out keeps pending runs for that account only" (5: sign-out keeps the waiting run and removes the uploaded copy; account B never sees or uploads A's run; restart reads the stored account; pre-update runs belong to the account signed in; delete account A leaves B's run). `SignOutPending.test.ts` (3: approved wording; nothing waiting signs out with no question; 2 waiting asks Sign out / Cancel, Cancel stays signed in). `RunSync.test.ts` "a delayed success after a timeout is reconciled by run id" (exactly one server row) | High (unit, real SQL via Node SQLite) |
| IR-02 (High) | Errors are sorted: offline, timeout, 5xx, expired session stop the pass; a record refusal marks that run "needs attention" with the reason and the queue goes on. Run page shows the reason and **Try again**; history shows "needs attention" | `6652ae9` | `RunSync.test.ts` "IR-02: a refused run never blocks the upload queue" (6: A refused + B fine, counts 1/1/1; Try again, no duplicate; offline/timeout/5xx/expired session stop without marking; delayed success reconciled; error sorting; MR-IR-08). `RunDetailAttention.test.tsx` (reason shown, no automatic retry, Try again sends once) | High |
| IR-03 | An auto-pause already reached stays out of moving time when movement resumes (the stop is no longer averaged away); live and saved match | `578ab98`, `fb54745` | `runs.test.ts` "IR-03: a reached auto-pause stays out of moving time after resuming": your fixture gives 20 / 20 / **22** s at t = 20 / 22 / 24, never going back, live = saved to t = 40; a stop shorter than 10 s still counts as moving. All 48 older timer tests unchanged | High |
| IR-04 | Points recorded during a manual pause are left out; a pause or a recording gap starts a new line. Map draws each line separately (live, unfinished, summary, run page); GPX has one `<trkseg>` per line. Old runs (no breaks) show as one line. New migration `20261221000600_run_route_breaks.sql` (checked `route_breaks`, data export) | `302a340` | `runs.test.ts` "IR-04: …" (4: your 8-fix fixture → route 0, 2 \| 12, 14 s, 12 m, 7 s; GPX 2 trksegs, 4 points, no paused times; a gap starts a segment; old runs one line). `RouteLines.test.ts` (2), `RunDbAccounts.test.ts` "IR-04: route breaks are kept with the run on the phone". pgTAP `064_run_route_breaks` (9) | High (unit; pgTAP 064 passed in CI run 50894465813) |
| IR-05 | Postponed without a new date: no "Add to calendar" on the web or phone; the direct .ics is TENTATIVE with "Postponed: new date to be confirmed". Rescheduled and restored: CONFIRMED on the current date. Cancelled unchanged | `7ecd6e0` | `calendarEntry.test.ts` "IR-05: races in calendars, all five states" (6). `RaceAndSuggest.test.tsx`: postponed without a date hides the button; rescheduled shows it; "IR-05: Add to calendar for published and cancelled races" | High |
| IR-06 | My Stats totals and tracked bests from a server aggregate over the full history (new `my_run_stats`, migration `20261221000800`), plus this account's waiting runs the server doesn't have yet (never counted twice; waiting runs never set a best). Offline: the phone's runs, labelled | `3c6ec5f` | `MyStats.test.tsx` "IR-06: …" (7: 499, 500, 501, 1,000; pending, already-saved and duplicate ids; replacement phone 501 km with the oldest 4:00 best; offline label). pgTAP `065_my_run_stats` (14: 499/500/501/1,000, walks, a fast walk never a best, replacement phone 501 km and 4:00, pending ids, owner-only). PB SQL also checked on a local Postgres 16 | High (unit, local SQL; pgTAP 065 passed in CI run 50894465813) |
| IR-07 | Pace calculator always shows the finish; beyond 200 whole km: the first 200, the finish and "Showing the first 200 km" | `20868e6` | `runs.test.ts` "IR-07: the pace calculator always shows the finish" (199, 200, 201, 250, 250.5; 5K and half unchanged). `Pacing.test.tsx` "IR-07: 250 km …" | High |
| MR-IR-08 | `device_meta` = `runlime-<Platform.OS>` and the app version | `6652ae9` | `RunSync.test.ts` "MR-IR-08: uploads say which platform and app version sent them (here iOS 1.2.3) …" | High |

Also found by CI while doing this: pgTAP `024_security_baseline` caught that the C-47 season trigger function was
callable through the API; fixed by a new migration (C-55, `1990d46`).

**Scenarios S01 to S11:** the automated checks for force stop, audio focus with voice cues, 23:59/00:01 TT and the
staging concurrency test come next after 21-16/21-17. The staging concurrency test needs your approval before it runs
(staging only, synthetic users); I will ask with a text box. The other scenarios go into the build 10 checklist.

---

## Time estimate before building (21 Dec 2026; messages 21-09, 21-11, 21-12, map replay 21-07)

> Your answers to Report 4 (message 21-12): **D-9** confirmed (811 ambulance, 999 police, 990 fire; pain message
> "call 811 (or 990)"); **D-10** one big APK, build 10 contains everything, no interim build; **D-11** activity notice
> in the app only. 21-10 is ignored (replaced by 21-11).

Working days are my build days on this branch, including tests, CI and emulator rounds (one emulator round takes
about 65 minutes). Order as you set it: 21-09 → 21-11 step 0 → the rest of 21-11 in its order, with 21-12 and the map
replay fitted in where they share code.

| # | Work | Estimate | Confidence |
|---|---|---|---|
| 1 | **21-09** guided Coach session from the plan, auto-link + feel, two swaps, weight-loss running offer, D-9 wording, trainer pack, tests, emulator shots | 1 to 1.5 days | High |
| 2 | **21-11 §0** content schema (CONTENT-SCHEMA.md, zod, validation test), pushed for Codex | 2 to 3 hours | High |
| 3 | **21-11 §1–§2** seven goals, 90–180-day programmes in 30-day blocks, block reviews, layering, hard-day / strength / lighter-week rules, plateau handling | 2 to 3 days | Medium |
| 4 | **21-11 §3** workout library engine (module levels, guided cues for intervals, fartlek, hills, strides), circuit and mobility timer screen with spoken cues, rain-day swaps | 2 days | Medium |
| 5 | **21-11 §4** weight-based targets (MET × kg × hours, pace choice, safe-target check, 30-day view with an activity-only range) | 1.5 days | Medium |
| 6 | **21-11 §5–§6** train for an event (calendar race, re-date or pause on postponement with a notification, five ability levels, phases and taper, goal time, tune-up races, recovery week) and the plan catalogue (90 to 120 entries) | 3 days | Medium |
| 7 | **21-11 §8** seasons with the Carnival/Easter table and the calculation from 2030 (2028 leap-day test), join from Coach or Home, website admin override (migration, MFA, audit log) | 1.5 to 2 days | Medium |
| 8 | **21-11 §7 + §9** 6-month review, "What's next?", long-term library unlock, yearly review (share sheet, no body data), personal milestones, monthly challenges with friends (needs a small server table: migration, RLS, pgTAP) | 2.5 to 3 days | Medium |
| 9 | **21-12 emergency button** (hold to open, call sheet, "Where am I" online/offline, one-tap live share, organiser medical tent and contact fields with migration/RLS/pgTAP, lock-screen notification action on Android 14 and 16, legal drafts) | 2.5 to 3 days | Medium; Low for the lock-screen part until the emulator shows Android 14/16 behaviour |
| 10 | **21-12 website app-first** (sticky "Open app" banner, Android App Links, "Do this in the app" buttons, "Join the pilot" page with a Play Store switch, list and remove runner features without breaking organiser/admin) | 1.5 to 2 days | Medium |
| 11 | **21-07 map replay and Light/Dark/Outdoors switch** (no satellite) | 1.5 to 2 days | Medium |
| 12 | **21-11 Codex content integration** (21-14: merged early, schema v2, dispositions CX-32..CX-35, MR7-07) | 1 day (done) | High |
| 12a | **21-13 Profile banner** (borderless logo from the approved art, dark title bar, full-width band, emulator shots) | 0.5 day (done; emulator round running) | High |
| 12b | **21-14 follow-through** in later steps: speeches and milestones delivery screen (opt-in, transcript, stop, skip, no autoplay), voice timing tests on the emulator and your Redmi, back-to-back only in advanced/expert marathon plans, long-term unlock in code (done in the library), trainer pack with all Codex content | 1 to 1.5 days, inside steps 4, 8 and 13 | Medium |
| 12c | **iOS-ready** (21-14 §4): no Android-only assumptions in shared logic, iOS paths where possible; iOS reported "not tested" | about 0.5 day spread over the steps | Medium |
| 13 | **21-11 §10** trainer pack regenerated (everything, with 180-day samples and four event examples), PDF | 1 day | High |
| 14 | Full regression, the complete emulator set, Report 5 | 1 to 2 days | High |
| | **Total** | **about 27 to 32 working days (5½ to 6½ weeks); updated 21 Dec for 21-13 and 21-14 (+2 days)** | **Medium (0.6)** |

- **Update for 21-13 and 21-14:** about +2 working days (banner, schema v2 and dispositions, iOS care). Pulling the
  Codex integration forward saves nothing overall, it only moves that day earlier. Still **late January**, now
  nearer the end of the month.
- **What this means for dates:** if the work runs continuously, build 10 is ready for review **late January**. That
  touches your testing window (late January to March) and the pilot (no earlier than about 9 February). The biggest
  risks are the event-training engine (§5), the lock-screen emergency action, and how quickly the Codex content and
  its review arrive.
- **(Report 5: no longer needed for the pilot build; needed again for the Play Store.)** **App Links need one public value from you later:** the app's signing certificate SHA-256 fingerprint (public, not
  a secret). I won't read or change Expo credentials; I'll put a placeholder and say exactly where to find it.
- I report progress in this file after each step, with C-xx rows in the map.

### Progress by step

| Step | Status (21 Dec 2026) | Commit | Map rows | Checks | Confidence |
|---|---|---|---|---|---|
| 1. 21-09 guided sessions, swaps, running offer, D-9 | Done. **Emulator PASS** on Android 14 and 16 (run 50850846445: 68 PASS, 0 FAIL), screenshots in `docs/reports/img/phase7/coach-guided-2026-12-21/` | `a2266ac` | C-33, C-34, C-35 | shared 293/293, mobile 461/461; CI green on `5601fb5` (includes a2266ac) | High |
| 2. 21-11 §0 content schema | Done; Codex wrote content against it (21-14) | `5601fb5` | C-36 | CI run 50851918949 success | High |
| 3. 21-11 §1–§2 seven goals and programmes | Done (engine, Coach screen, tests); see C-37 | `172712d` | C-37 | shared 323/323, mobile 465/465; CI green on `c79f60a` (includes it) | High |
| 4. 21-14 Codex content merged (content files only, Codex branch untouched) | Done | `2885dca` | C-38 | `test:content` 14/14 on the merge commit | High |
| 5. 21-14 dispositions CX-32..CX-35 + MR7-07 hydration line | Done in schema and library; delivery screens come with §3/§9 (see below) | `c79f60a` | C-39 | shared 337/337; CI run 50863825776 success | High |
| 6. MR7-05 booked no-signal warning, MR7-06 heart rate only on request | Done; emulator test with location off mid-share waits for the emergency round (needs a test follower) | `cbd4bcf` | C-40 | mobile 472/472 (local); CI dispatched on `31ef683` | High (local) |
| 7. 21-13 Profile banner | Done. **Emulator PASS** on Android 16 and 11: edge to edge at 360 dp, device width and 600 dp, light and dark, label read out (run 50865688064). Android 14 hit a sign-in timing race in the test flow (C-48, not an app fault); its banner checks after it all passed | `31ef683` | C-41 | mobile 479/479; CI run 50865684638 success | High |
| 8. 21-11 §3 workout library engine | Done: guided cues for intervals, fartlek, hills, strides; circuit/mobility timer with spoken cues, transcript, skip, stop; rain-day swaps June–December | `b058e98`, `d0c0b08` | C-42 | shared 351, mobile 502 (local). **CI failed on `d0c0b08`**: two exhaustive tests passed every check but went over the CI time limit; fixed in C-49, re-run running | High (local); Medium until CI |
| 9. 21-11 §4 weight targets | Done: MET × kg × hours; pace 0.25 / 0.5 / 0.75 kg a week; weekly minutes and kcal target; plain "can't be reached safely" line; 30-day view with the activity-only range; weekly re-plan | `0d93e65`, `5d694d6` | C-43 | shared 362, mobile 502 (local) | High (local) |
| 10. 21-11 §5 train for an event | Done: engine (phases, tapers 7/10/10/14/21, lighter every 4th week, walk-run, hard-day rules, goal time, tune-ups, back-to-back only for advanced/expert marathon, recovery, "What's next?") and the phone screen (calendar race or a date; re-date or pause with a notification; the race plan leads over weight) | `cba4b71`, `8958a5f` | C-44, C-45 | 700 generated plans checked against every rule; mobile 9 screen tests (local) | High (local) |
| 11. 21-11 §6 plan catalogue | Done: 99 plans (25 event descriptions × 3 build lengths + 6 goals × 4 lengths), Plans screen, trainer pack sections 4b and 4c | `6099da7` | C-46 | every catalogue plan built and checked in a test (local) | High (local) |
| 12. 21-11 §8 seasons | Done: dates from your table (checked against Easter), from 2030 computed, 2028 leap day tested; join from Coach or Home; website Admin → Seasons override (MFA, audit log, database shape check) | `9447e8a` | C-47 | shared 388, mobile 516 (local); pgTAP 063 with the CI re-run | High (local); Medium until pgTAP runs |
| 13. Emulator and CI fixes | Sign-in race fixed; new shots for the event plan, plans, season and 30-day view; CI time limits | `9e51a99`, `2c2e336` | C-48, C-49 | emulator round 50886639752 and CI 50886868190 **running** | Medium until they finish |

**21-14 in short (Codex Coach content, review PASS).** Merged `codex/coach-content` at `e11923b` into this branch
(merge commit `2885dca`; only the content files and Codex's docs came in; the Codex branch is untouched). Then:
- **CX-32:** schema v2 adds active-day milestones (5, 10 and 30 active days), "first outing after a Coach pause",
  1–2 wording variants per milestone, and the motivational speeches, promoted from Markdown to
  `content/speeches.json` (16 speeches, 25–90 words, each tied to a milestone). All opt-in, private, never
  autoplayed: the engine offers at most one milestone at a time, never stacks them and never offers past ones.
- **CX-33:** the back-to-back "second day" module is offered only inside advanced/expert marathon event plans; pool
  modules never get guided audio; the long-term library unlock (182 days, or day one for advanced/expert) is enforced
  in code, not only in text.
- **CX-34:** Coach stays ON for the pilot; calories are labelled estimates; a marathon-base programme never sets
  "marathon-ready" (only the event engine can, from §5).
- **CX-35:** content test rerun on the integrated revision (below); dedup of active days by outing id is tested. The
  voice timing tests with transcript, stop and skip need the delivery screen (§9) and the circuit timer (§3); they
  will run on the Android emulator, and on your Redmi in the phone test plan.
- **MR7-07:** the hydration line "Bring water for sessions over 45 minutes, and drink before you feel thirsty in the heat."
  is required by the schema on every module of 45+ minutes or with hills, fast or race-pace work, and on the Carnival
  and Vacation seasons (17 modules and 2 seasons carry it now).

`pnpm --filter @runlime/shared test:content` on the integrated revision `31ef683` (21 Dec 2026, 18:08 AST):

```text
> @runlime/shared@0.0.0 test:content /home/user/runlime/packages/shared
> vitest run test/training/content.test.ts --reporter=verbose


 RUN  v4.1.12 /home/user/runlime/packages/shared

 ✓ test/training/content.test.ts > Coach content files (src/training/content/*.json) > every content file parses, ids are unique, references resolve and wording rules hold 72ms
 ✓ test/training/content.test.ts > Coach content files (src/training/content/*.json) > content.schema.json (for editors) is generated from the zod schema and up to date 13ms
 ✓ test/training/content.test.ts > Coach content schema: the sample library > a sample of every kind is valid 3ms
 ✓ test/training/content.test.ts > Coach content schema: the sample library > walk and run modules map to guided cue steps; circuits (reps) use the circuit timer instead 3ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > a module with a missing level, a wrong level order, or a step with both time and reps 8ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > a MET value or Compendium code that is out of range 2ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > a run module with no running, and a rain-day module that replaces nothing 6ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > references that do not resolve: exercise, cue script, programme module, season module, next-path programme 11ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > duplicate ids across files of one kind, and two challenges in the same month 5ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > a programme outline that does not match its number of weeks, or is too short 4ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > voice cues over 8 words, unknown placeholders, and a script without start or finish 9ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > catalogue entries need distance and ability for events, a goal for goals; next paths need exactly one target 6ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > the wording rules: no diets, body-shaming, guarantees, branded plans or miles (the "10-mile" race name is fine) 17ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > unknown fields, unknown kinds and an empty file are refused 3ms
 ✓ test/training/content.test.ts > Coach content schema: what it refuses > v2: missing hydration lines (MR7-07), bad variant ids, a speech for an unknown milestone or of the wrong length (CX-32) 16ms

 Test Files  1 passed (1)
      Tests  15 passed (15)
   Start at  18:08:31
   Duration  537ms (transform 113ms, setup 0ms, import 198ms, tests 181ms, environment 0ms)
```

**21-13 in short (Profile banner).** The Profile screen now opens with a dark title bar (`#0B1210`, white "Profile",
lime back arrow, light status-bar icons). Directly under it is a full-width, edge-to-edge dark band of about 150 dp
holding the borderless logo, with "Run • Discover • Belong" as native text in soft grey (`#94A3B8`, 7.4:1 contrast).
The banner is the same in light and dark mode, and the screen reader reads it as "RunLime, Run, Discover, Belong".

The logo was made only from the approved art in design commit `9b4b2f8`:
- the 3 px outline is cropped off and the corners filled;
- only the dark background of the shoe's crop rectangle is softened into the banner colour;
- nothing is redrawn or recoloured.

The script is reproducible byte for byte. The README (`apps/mobile/assets/graphics/profile-banner/README.md`) lists
the source and output SHA-256 for the Main Reviewer. Before and after:
`docs/reports/img/phase7/profile-banner-2026-12-21/logo-before-after.png`.

**Emulator result (run 50865688064, Android 16): PASS.** The band runs from x = 0 to the full screen width at 360 dp,
the device width and 600 dp, in light and dark, and the screen reader label is there. Screenshots:
`docs/reports/img/phase7/profile-banner-2026-12-21/hc16-30-profile-banner-*.png` (6 files).

**One thing for you to judge on the screenshots.** At 360 dp you can still just see a darker, slightly green area
behind the shoe. The edges already match the banner exactly (checked pixel by pixel). What remains is the approved
art's own glow and backdrop inside the shoe area, not a border. Removing it would mean repainting the art, which
21-13 rules out, so I have left it.

**21-11 §3 to §8 in short (21 Dec).**
- **Library (§3):** every walk and run module plays on the run screen with its own spoken cues (hills say "uphill" and
  "easy down", the last interval is announced). Circuits and mobility sessions use a new timer screen: nothing plays
  before Start, cues are spoken and written in a transcript, Skip and Stop work, and the screen stays awake only while
  running. Pool sessions have no guided audio (CX-33). From June to December a "Raining? Do this indoors" option sits
  on today's session.
- **Content gap to note:** no indoor module in the content replaces a *run*, so a rainy run day offers the indoor walk
  session. If you want a true indoor run swap (for example a treadmill or stair session), that is a Codex content item.
- **Weight targets (§4):** pace choice 0.25, 0.5 or 0.75 kg a week (never above 1). Coach shows the weekly minutes and
  kcal it would take. If activity alone cannot reach that pace within 300 minutes a week and the person's own days, it
  says so in plain words and gives no diet advice. The 30-day view shows planned against actual, with the activity-only
  range and its disclaimer.
- **Train for an event (§5):** pick a race from the calendar (only distances Coach plans for) or type a date. Any date
  gets a plan; a very close race gets a short build with a note. If the organiser postpones the race with a new date,
  the plan moves to it and the phone shows a notification. Cancelled or postponed without a date: the plan pauses, with
  a notification. While a race plan runs, Coach says the race plan leads and hides the weight goal's week.
- **Plan catalogue (§6):** 99 ready-made starting points on a new Plans screen. Each fills in the answers; nothing
  starts until the person confirms.
- **Seasons (§8):** a season card on Coach and a "Join …" chip on Home. Joined: focus, the hydration line in the hot
  seasons, two example weeks with Start buttons. Website Admin → Seasons moves a season for one year (MFA, audit log).

**iOS: not tested.** Everything is built to work on iOS too:
- the shared Coach logic has no platform code;
- the banner, status bar and booked warning use cross-platform APIs;
- the Android-only features (step sensor, lock-screen run stats) already fall back on iPhone.

There is no iOS build or simulator in this pilot, so nothing has run on an iPhone.

**MR7-05 and MR7-06 (approved, 21-13 §2).**
- **MR7-05:** the "no signal" warning is now booked with the phone's notification system 2 minutes ahead and
  re-booked at each GPS fix, so it still fires if GPS stops or the phone pauses RunLime.
- **MR7-06:** heart rate is asked only by the separate heart-rate option on the workout import. A test pins this, and
  the privacy draft says so.
- **For your phone test (build 10):** start live sharing, then turn Location off in quick settings. The follower
  should get "Live sharing has no signal" within about 2 minutes.

**21-13 §3:** the harder swap stays not offered the day after a run, as built.

**21-09 in short.** "Start this session" on today's and any not-yet-done session opens the run screen with the guided
session (warm-up, run/walk repeats, cool-down). The cues ("Run now.", "Walk now.", "Halfway.", "Cool-down. Walk
easy.", "Session done. Well done.") are spoken and vibrated from the tracker's background task, so they work with the
screen locked, even with the voice coach off. The run screen shows "Now / Next" in plain words. On save the outing is
linked to that day of the plan and "How did that feel?" is asked on the summary. "Walk instead today" on any running
session; "Run/walk instead today" on a walk only where the stage has running and not the day after a run (my reading of
"never two hard days in a row"; say if you want it allowed). An easier swap counts as done but never as a qualifying
week. Weight-loss walkers get the offer "Ready to add some easy running?" after 2 qualifying weeks with 20+ minute
brisk walks; yes → walk-run stage 1, no → asked again after 4 weeks. Trainer pack section 4b covers cue timings, swaps
and the offer.

**New from the Main Reviewer (review part 2, on `owner-inbox`):** MR7-01 and MR7-03 verified fixed. Two LOW findings
I will fit into the emergency/live-sharing work: **MR7-05** (warn "no signal" even when GPS stops: a +2 minute local
notification re-armed at each fix, emulator test with location off) and **MR7-06** (heart rate asked only from the
workout import, never with daily steps; heart rate added to the privacy draft).

**For you to paste to Codex** (21-11 step 0; already done, Codex delivered `e11923b`; kept for the record):

```text
Claude Code has published the Coach content schema v1. Start the content work now.
Branch: create codex/coach-content from claude/phase-7-integration at commit 5601fb5 (or later).
Read first: docs/phase-7/coach/CONTENT-SCHEMA.md (guide) and packages/shared/src/training/content/schema.ts (controlling).
Worked samples of every kind: packages/shared/test/training/fixtures/coach-content/*.json
Write only: packages/shared/src/training/content/*.json and docs/phase-7/coach/content/*.md (incl. README.md).
Check before every push: pnpm --filter @runlime/shared test:content
Need a field the schema lacks? List it under "Schema requests" in docs/phase-7/coach/content/README.md; do not edit schema.ts or the test.
Push only to codex/coach-content. No code, no PRs, no merges.
```

---

## Report 4: 21 Dec 2026 (messages 21-01 bottom, 21-02 to 21-08; Phase 6 signed off)

> **Steps 1 to 4 of 21-08 are done** (MR7-01, MR7-03, the two Phase 6 carry-overs, Personal Coach v1). The Main
> Reviewer can finish the Phase 7 review on `claude/phase-7-integration` (code reviewed up to `a17d1f7`; this report is the commit after it). Nothing was merged, deployed
> or built as an APK, and no credential was touched.

```
Branch for the Main Reviewer: claude/phase-7-integration
Change log: docs/phase-7/INTEGRATION-MAP.md section 10, rows C-16 to C-32
Screenshots: docs/reports/img/phase7/report4/
Trainer pack (PDF): docs/phase-7/coach/TRAINER-PACK.pdf
Trainer pack (text): docs/phase-7/coach/TRAINER-PACK.md
Legal drafts: docs/legal/drafts/phase-7/TERMS.md and docs/legal/drafts/phase-7/PRIVACY.md
```

### Messages, one by one
| Message | What I did | Confidence |
|---|---|---|
| 20-02, 20-03, 20-04 | Already done in Reports 1 and 2 (skipped). | High |
| 21-01 (top) | Already done in Report 3 (D-2 to D-7, menu option B merged). | High |
| 21-01 (bottom: Android 16 location screens) | New emulator check (C-27) on Android 14 and 16: remove location, tap Start, screenshot the system prompt, confirm it offers only "While using the app" / "Only this time" / "Don't allow" (never "All the time"), refuse, confirm the plain message and that no run starts. The app has never asked for background location: `ACCESS_BACKGROUND_LOCATION` is blocked in `app.config.ts`; a started run keeps going through a foreground service with its notification. Result: **PASS on Android 14 and 16** (run 50834460357); screenshots `hc-20-location-prompt.jpg`, `hc16-20-location-prompt.jpg`, `hc16-21-location-refused.jpg`. | High |
| 21-02 (Choose CSV file) | Done as C-28: a 48 px "Choose CSV file" button styled like the other buttons, shows "Chosen: results.csv" (or "No file chosen yet"); the native box is still there for the keyboard and screen readers; the file filter is wider so Android and Windows pickers show .csv files. E2e test clicks the button, picks a file through the real file chooser, checks the name and the 44 px minimum height. **Not on staging:** 21-08 says it reaches `main` with the Phase 7 merge, and staging waits for your approval. | High |
| 21-03 (plan) | Followed: Phase 6 signed off, Main Reviewer reviews in parallel, one APK (build 10) after approval. | High |
| 21-04 MR7-01 | Done exactly as in Part 1 (C-16, C-17): a gap in fixes makes the share **stale** (not ended); fixes accepted again until the planned end; viewers see the last position with "Last update n min ago"; the runner gets a notification after 2 minutes without a fix; the clean-up job deletes on the planned end only. pgTAP 060, mobile tests; one line of Codex test 056 updated (logged). | High |
| 21-04/21-05 MR7-02 | Accepted: Featured stays free-only. No change. | High |
| 21-05 MR7-03 | Done (C-18, C-19): on their own event, organisers see exact adults going, maybe and check-ins from one person. Counted race entries keep the floor of 5 and bands of 5; club and team dashboards keep the minimum of 5 (`club_snapshot` unchanged). pgTAP 061, Codex tests 058/059 assertions updated (logged), web e2e updated. Privacy draft has a new "Event insights for organisers" section. | High |
| 21-05 paywall, complimentary accounts | Phase 8. Nothing built. | High |
| 21-06 Personal Coach v1 | Built and **switched ON for the pilot** (C-20 to C-26). Details below. | High (built and tested); Medium (training content: draft for trainer review) |
| 21-07 C4 walk | Added to the phone test plan below (one continuous walk of at least 1.5 km, side by side with MapMyRun). | High |
| 21-07 short-walk pace | Done as C-29: pace now shows from **0.05 km** (was 100 m), live, on the saved run and in the runs list; walks saved earlier without a pace get it worked out from 50 m. Under 50 m it stays "–:–" on purpose: phone GPS is often 5 to 10 m out, so over 30 m the figure could be wrong by a third. Your 0.07 km race walk and 0.10 km walk now show pace (the 0.10 km one was stored just under 100 m, so the old rule hid it). The server's speed check keeps its own 100 m rule (anti-cheat, unchanged). | High (code, tests); Medium (why the 0.10 km walk hid it) |
| 21-07 map replay and view switch | **Not built.** Reported separately below. | High |
| 21-08 Phase 6 sign-off | Recorded in `CLAUDE.md` (decision row, 21 Dec), `docs/reports/INDEX.md` and a note at the top of `docs/reports/LATEST.md`, on this branch only; it reaches `main` with the merge. | High |
| D-8 | (a) as you said: the phone's step sensor stays on offer when Health Connect has no steps (C-15, already built). | High |

### Personal Coach v1 (21-06)
- **Screenshots** (Android 16 emulator, light and dark): `docs/reports/img/phase7/report4/` (activity notice, Coach notice, set-up, plan, feel, paused).
- **One rules table:** every number and sentence lives in `coach_rules` (`packages/shared/src/training/coachRules.ts`, version `coach-rules-v1-2026-12-21`, marked "Draft for trainer review"). That covers levels 1 to 6, the answers that place someone, BMI 30+ / age 60+ starting one level lower and moving more slowly, the 10% weekly cap, one change at a time, breaks (step back after 7 days, re-check after 14), day patterns with no two run days in a row, goal ceilings, the weight-loss pace guide (0.5 to 1 kg a week, alert above 1 kg a week for 2 weeks, low BMI 18.5), calories and the readiness questions. A trainer changes one file; the planner, the app and the trainer pack all follow it.
- **5 goals:** walk more, start running, first 5K (links to the 5K plan), run further, lose weight.
- **Phone only:** weight, answers and plan are stored on the phone (secure storage, left out of Android backups), never sent to the server. They are cleared on sign-out and with "Delete my Coach data", and can be exported as a text file through the share sheet. A pgTAP check confirms that no Coach table or weight column was added to the database (the old Phase 1 `profiles.weight_kg` column exists but the app never writes it).
- **Safety:** caveat before first use; readiness questions with a required "my doctor said yes" tick when any answer is yes; "Pain or unwell" pauses the plan and shows the 811 message; Resume starts one week back; a fast-loss alert; a "check with a doctor" note when a goal weight or the current weight is low for the height (body mass index under 18.5, never shown as a number), and the plan holds that week; race weeks take priority.
- **Activity notice:** a required tick at sign-up for **all** users (phone and website), and existing users tick it once on their next app open. It is recorded as consent `activity_terms` with its version, and a new version asks again (C-22, C-23; pgTAP 062).
- **Legal drafts:** "Health, fitness and Coach" in TERMS and "Personal Coach" in PRIVACY, both marked DRAFT for counsel review.
- **Trainer pack** with the six sample people, generated from the rules table (a test keeps it in sync): `docs/phase-7/coach/TRAINER-PACK.pdf` (15 pages, checked by eye).
- **Gate:** Premium feature, "free during the pilot" (`premium.features.coach` = premium, `coach.enabled` = true). The paywall is Phase 8.

### 21-07 map replay and view switch: separate item, not built
- **Why not now:** the animated 3D replay (camera following a tilted MapLibre view with 3D buildings) and a Light/Dark/Outdoors switch are new native map work that can only be judged properly on a real phone. Building them now would mean more emulator rounds before build 10 and new things to review, which is exactly the delay 21-08 rules out. Satellite stays out, as you said.
- **Suggestion:** build it right after build 10 is signed off, so it lands in the next test APK. It is about 1 to 2 days with tests: the replay works offline from the saved route and only the owner sees it, and the switch uses free OpenFreeMap styles.

### Tests and checks (today)
| Check | Result | Confidence |
|---|---|---|
| CI on `33b4738` (secret scan, lint, typecheck, unit tests, all pgTAP incl. 060, 061, 062, web e2e incl. sign-up tick, CSV button, export) | PASS (run 50806953467) | High |
| CI on `100a5a2` | 1 web test failed: the export now correctly lists the new consent; the test was updated (C-30) and passes on `33b4738` | High |
| Mobile unit tests | 446/446, 71 suites | High |
| Shared unit tests | 280/280 | High |
| Emulator run 50834460357 on `a17d1f7`: steps (Android 14, 16, 11), activity notice, Coach first use, set-up, plan, "How did that feel?", pain pause (Android 14 and 16), location prompt (Android 14 and 16) | **PASS, every check** (28 of 28) | High |
| Earlier emulator runs today (50805714948, 50815179848, 50824541482) | Failed in the new Coach section: two test-script mistakes (C-31) and **one real app bug** (C-32: the plan opened scrolled to the bottom, showing the weekly check-in instead of Week 1 and today's session). All fixed, with a unit test that fails on the old code | High |
| The other emulator flows that now include the activity-notice step (check-in run, report keyboard) | Not run since the change; they run in the full emulator check at the merge | High |
| One shared test run earlier today showed 1 failed / 274 passed; I did not capture which test, and 10 runs since then all passed | Unexplained, watching | Medium |

### Still open (for you or the trainer)
- **Emergency numbers** in the Coach (811 ambulance, 999 police, 990 fire) are marked unconfirmed in the rules table. Please confirm.
- **Coach training content** is a draft until a trainer reviews the pack.
- **Website:** existing users are asked for the activity notice in the app only, not on the website. New website sign-ups do tick it.
- **MR7-01 on HyperOS:** if HyperOS freezes the app completely, the 2-minute "no fix" alert fires only when the app wakes. The phone test below checks this.

### Real-phone test plan for the Phase 7 APK (build 10, after review and your approval)
```
Phone: Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0
A. Health Connect: Daily steps > Allow step access > Continue > Health Connect screen.
   Refuse once (plain message), then allow Steps. Note what today shows.
B. Sensor and the 15-minute reading (if A shows no steps, tap "Use this phone's step sensor instead"):
   1. Continue on the panel with the battery note; allow "Physical activity".
   2. Leave the defaults first: lock the phone, carry it as normal for 3 hours, do not open RunLime.
   3. Open Daily steps: note today's total and whether the "Background step readings have stopped" box shows.
   4. Settings > Apps > RunLime: Battery saver "No restrictions", Autostart on. Repeat 3 hours.
   5. Compare: with the defaults, did readings stop? With the change, did they keep going?
   6. "Turn steps off and clear": the box and the totals go away.
C4. Distance: ONE continuous walk of at least 1.5 km, RunLime and MapMyRun recording side by side
   from the same start to the same finish, no stops between. Note both distances and times.
L. Location prompt: Settings > Apps > RunLime > Permissions > Location > Don't allow. Open Run, tap Start.
   The prompt must offer only "While using the app" / "Only this time" / "Don't allow" (no "All the time").
   Tap Don't allow: a plain message, no run starts. Then allow "While using the app" and start a short run.
S. Live sharing: start a run with live sharing on, lock the phone for 5 minutes in a pocket.
   On a second phone with RunLime, the viewer sees the last position and "Last update n min ago",
   never "ended" before the planned end. Note whether the "no position for 2 minutes" alert came.
S2. No signal (MR7-05): start a run with live sharing on, then turn Location off in quick settings.
   The follower gets "Live sharing has no signal" within about 2 minutes. Turn Location back on.
H. Heart rate (MR7-06): turning on Daily steps or the plain workout import must NOT ask for heart rate;
   only the separate heart-rate option on the workout import asks for it.
R. Profile: Menu > your name. Dark title bar with a lime back arrow and light status-bar icons; under it a
   full-width dark band with the RunLime logo (no border, no box behind the shoe) and "Run • Discover • Belong"
   in grey. Same in light and dark mode. Screenshot it.
T. Circuit timer: Coach > Workout library > a strength circuit > Start timer. Nothing plays before Start; cues
   are spoken and written below; try Skip, Pause, Voice off, then Stop (nothing is saved).
E. Event plan: Coach > Train for an event. Pick a race (or type a date), distance, ability, days, a goal time.
   The plan shows weeks and phases; start today's session.
C. Plans: Coach > Plans. Pick a half-marathon plan; the event set-up opens filled in.
V. Season: Coach shows the current season card (Christmas Countdown in December). Join it, then leave it.
   On Home the chip says "Join …" before you join.
P. Short walk: walk about 60 to 100 m and stop. The pace shows a number, not –:–.
K. Coach: Menu > Coach. Read the caveat, set up a plan (try "lose weight" with your weight),
   tick a session "I did this", pick a feel, try "Pain or unwell" then Resume, export, then delete.
   Sign out and in: the Coach starts fresh (data stays on the phone only and is cleared on sign-out).
W. Website (after staging): Official results panel shows a clear "Choose CSV file" button and the file name.
Tell me the results (or send screenshots); I record them here and act on them.
```

### Decisions for you
```
D-9   Emergency numbers in the Coach: 811 (ambulance), 999 (police), 990 (fire). Correct for Trinidad and Tobago?
      (a) Yes, mark them confirmed.  (b) Change to: ____
D-10  Map replay and Light/Dark/Outdoors switch (21-07):
      (a) Recommended: build it right after build 10 is signed off, for the next test APK.
      (b) Build it now, before build 10 (adds emulator rounds and review; delays the APK).
      (c) Later (after the pilot).
D-11  Existing users and the activity notice on the website:
      (a) Recommended: app only for now (every pilot runner uses the app); add a website check in Phase 8.
      (b) Also ask on the website before the pilot.
```

### Next steps
1. Main Reviewer: finish the Phase 7 review on `claude/phase-7-integration` (rows C-16 to C-32).
2. Your answers to D-9 to D-11; a trainer's review of the pack.
3. After review and your approval: merge to `main`, full CI and emulator, staging deploy, ONE APK (build 10), phone test above.

---

## Report 3: 21 Dec 2026, 08:20 TT (message 2026-12-21-01: D-6, D-7, menu option B, the Redmi)

> Numbering: Report 2 (20 Dec, 21:30) already carried the C-11 re-test, so this one is Report 3. Message 2026-12-21-01
> is **not on the `owner-inbox` branch yet** (latest there: `acb6d39`, 20-04), so I worked from your chat summary of
> it. I'll read its bottom section once it is pushed and report anything I missed.

### Summary
- **Menu option B merged** from `main` (Phase 6 build 9), with no conflicts. **Phase 7 needed a Training shortcut, so I added one:** "Training" sits in the Home shortcuts row, next to Shoes. "Training and insights" stays in the side menu's Run group. This answers the 18-01 discoverability point (C-06). **High**
- **D-6 done:** with Health Connect connected but no step records today, the screen says "No steps recorded today in Health Connect" (text only). Seen on the Android 14 and 16 emulators (C-13). **High**
- **D-7 noted:** both stay, the 15-minute WorkManager reading and the reading on app open. No code change needed. **High**
- **Your Redmi (Android 16, HyperOS 3.0):**
  - **Android 16 permission screens** behave like the Android 14 emulator, checked on an Android 16 emulator: explanation first, then the Health Connect screen ("Don't allow" / "Allow" with a Steps toggle). Refuse, allow + read, and the off switch all PASS. **High**
  - **HyperOS guidance added (C-14):** when the 15-minute reading has given nothing for 45 minutes, or Android withheld the sensor, the steps screen says how to keep it going: Battery saver "No restrictions" and Autostart on. **High** that it is built and tested; **Low** for how HyperOS really behaves until the phone test.
  - **One gap found and fixed (C-15):** your phone has Health Connect, so the app chose it and never offered the step sensor. The 15-minute reading could therefore never run there. Now, if Health Connect has no steps today, the screen also offers "Use this phone's step sensor instead". See D-8. **High**
- **All green** on `3c0f493`: CI (pgTAP 1086/65 files, Playwright 46/46, unit, lint, typecheck, secret scan) and emulator run 50790947057 (Android 14, 16 and 11). **High**

### Commits since Report 2
```
3c0f493 Phase 7 C-14/C-15: HyperOS guidance when background step readings stop; sensor offered when Health Connect has no steps; Android 16 emulator step
a6054f3 Phase 7 C-06: Training shortcut on the Home shortcuts row (menu option B merged from main); map C-06/C-13
f280f47 Merge origin/main (menu option B d45f6b3/2dc4361, Phase 6 build 9 report) into claude/phase-7-integration
4edd606 Phase 7 D-6: 'No steps recorded today in Health Connect' instead of 'Today unavailable' (owner 2026-12-21-01)
```

### Your answers (21-01), and what I did with each
| # | Your answer | Done |
|---|---|---|
| D-1 | Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0, Health Connect built in | Android 16 emulator added to the steps check (PASS); HyperOS guidance (C-14); phone test plan below |
| D-2 | (a) readings on app open, partial days, no permanent notification | As built; no foreground service |
| D-3 | Themes hidden, out of Phase 7 | As built (C-03) |
| D-4 | Phone step test in the Phase 7 APK after review and approval | Test plan below; no separate build |
| D-5 | Main Reviewer reviews `claude/phase-7-integration` now | Branch and compare link in Report 2; the C-11 re-test is in Report 2 |
| D-6 | (a) "No steps recorded today in Health Connect" | Done (C-13); the sensor source keeps "Today unavailable" |
| D-7 | Keep both readings | As built |
| Menu B | Merge, re-test, Training shortcut if needed | Merged, all tests pass; Training shortcut added |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests | **429 / 429** (new: D-6 text, Training shortcut, HyperOS guidance shown and not shown, sensor offered when Health Connect has no steps, `readingsStopped` rules) | High |
| Shared unit tests | 28 files pass | High |
| Typecheck, lint, app boundaries | Pass; lint has the same 3 old warnings as `main` | High |
| CI on `3c0f493` (run 50790974171) | pgTAP **1086, PASS**; Playwright **46/46**; unit, lint, typecheck, secret scan pass | High |
| Kotlin compile + APK (run 50790947057) | Pass | High |
| Emulator Android 14 | **5/5 PASS** (explanation, Health Connect screen, refuse, allow + read with the D-6 text, off switch) | High |
| **Emulator Android 16** | **5/5 PASS**, same checks | High |
| Emulator Android 11, no Health Connect | Install panel PASS | High |
| HyperOS guidance and the 15-minute reading on a real phone | Not testable on emulators (no step counter); phone test below | — |

Android 16 screens (run 50790947057):

| Health Connect permission screen | Connected, no records (D-6) | Refused |
|---|---|---|
| ![Android 16 Health Connect](img/phase7/hc16-03-health-connect-screen.jpg) | ![Android 16 connected](img/phase7/hc16-06-connected-light.jpg) | ![Android 16 refused](img/phase7/hc16-04-refused.jpg) |

### Change log: changes to Codex's code since Report 2
| ID | File | What | Why |
|---|---|---|---|
| C-06 | `apps/mobile/app/(app)/index.tsx` (+ test) | "Training" in the Home shortcuts row | Menu option B; plans reachable in one tap |
| C-13 | `steps.tsx` (+ test) | "No steps recorded today in Health Connect" | D-6 (a) |
| C-14 | `RunLimeHealthModule.kt`, `stepSensor.ts`, `steps.tsx` (+ tests) | HyperOS guidance when background readings stop; the module records "started" when the reading is switched on | 21-01, Redmi |
| C-15 | `steps.tsx` (+ test) | Offer the phone's sensor when Health Connect has no steps today | The 15-minute reading could never be chosen on a phone with Health Connect |

### Real-phone test plan for the Phase 7 APK (after review and your approval)
```
Phone: Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0
A. Health Connect: Daily steps > Allow step access > Continue > Health Connect screen.
   Refuse once (plain message), then allow Steps. Note what today shows.
B. Sensor and the 15-minute reading (if A shows no steps, tap "Use this phone's step sensor instead"):
   1. Continue on the panel with the battery note; allow "Physical activity".
   2. Leave the defaults first: lock the phone, carry it as normal for 3 hours, do not open RunLime.
   3. Open Daily steps: note today's total and whether the "Background step readings have stopped" box shows.
   4. Settings > Apps > RunLime: Battery saver "No restrictions", Autostart on. Repeat 3 hours.
   5. Compare: with the defaults, did readings stop? With the change, did they keep going?
   6. "Turn steps off and clear": the box and the totals go away.
C. Tell me the results (or send screenshots); I record them here and act on them.
```

### Decisions for you
```
D-8  On a phone with Health Connect, should the steps screen also offer the phone's own step sensor
     when Health Connect has no steps today (built now, C-15)?
     (a) Recommended: yes, as built. Without it the 15-minute reading can never run on your Redmi,
         and some phones write no steps into Health Connect at all.
     (b) No: Health Connect only when it is there; the sensor only on phones without it.
     Note: Android 16's Health Connect screen says it includes "data tracked and stored on this
     device", so your Redmi may record steps into Health Connect by itself. The phone test (A)
     will show which.
```

### Next steps
1. Read 21-01's bottom section when it is on `owner-inbox`; act on anything not covered here.
2. Main Reviewer findings as new map rows (C-16 onward), with tests.
3. Your answer to D-8.
4. Still waiting for approval: merge to `main`, staging, APK, phone test.

---

## Report 2: 20 Dec 2026, 21:30 TT (your answers to Report 1; C-11 re-test)

### Summary
- **C-11 emulator re-test: PASS.** Run 50704428627 on Android 14 passes every step. RunLime explains first, Health Connect shows its permission screen, refusing gives a plain message, allowing on that screen connects and reads steps, and the off switch clears them. On Android 11 without Health Connect, the install panel shows. **High**
- **Fixed on the way (C-12):** after Health Connect's first-use "Get started" screen, the request never answered, so the screen stuck on "Checking…" and blocked every later try. Now the answer is read from what is granted 4 s after RunLime is back on screen. **High**
- **`main` merged in again** (`1acb0e4`: the Phase 6 auto-pause fix `fe51341` and its report). No conflicts. **Full CI green** on `1acb0e4`: pgTAP 1086 assertions in 65 files, Playwright 46/46, unit, lint, typecheck. **High**
- **Your answers recorded** in the map (section 9, "Owner answers to Report 1"). **High**
- **Main Reviewer:** the branch is ready for review against `main`. **High**

### Commits since Report 1
```
1acb0e4 Merge origin/main (Phase 6 auto-pause fix fe51341, report 09ac2fa) into claude/phase-7-integration
861c779 docs(phase-7): owner answers to Report 1 (D-1..D-5, C-06 menu option B) in the map
3ae3388 test(emulator): phase7-steps revokes Health Connect grants after sign-in so refuse and allow are real
eaade3d Phase 7 C-12: a Health Connect request that never answers settles instead of hanging
617ed8d docs(phase-7): PHASE7-LATEST.md report 1
```

### Your answers, and what I did with each
| # | Your answer | Done |
|---|---|---|
| D-1 | Redmi Android version follows separately | Waiting. The real-phone check needs it |
| D-2 | Option (a): readings when the app opens, "partial" days, no permanent notification | **No code change needed.** The app already takes a reading each time it opens; there is no foreground service or permanent notification. The 15-minute WorkManager reading you approved in 20-04 stays. If the Redmi holds it back, totals still come out right from the app-open readings, with the uncertain days marked partial. **Tell me if you want WorkManager removed altogether** |
| D-3 | Themes hidden, out of Phase 7 | Stays as built (C-03); no database change |
| D-4 | Real-phone test in the Phase 7 test APK after review and approval | Noted; no separate build |
| D-5 | Main Reviewer reviews now | Branch below; the C-11 result is in this report |
| C-06 | Phase 6 does menu option B (Home shortcuts row) | **Not on `main` yet** (checked at `09ac2fa`). When it lands I merge it, then decide on a Training shortcut and say so here. Today "Training and insights" is in the Run group of the side menu, and the race page links to the race plan |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests | **422 / 422** (3 new: a hung Health Connect request settles as allowed or refused; a real answer wins) | High |
| Shared unit tests | 28 files pass | High |
| Typecheck, lint | Pass; lint has the same 3 old warnings as `main` | High |
| CI on `1acb0e4` (run 50705318463) | pgTAP **1086, PASS**; Playwright **46/46**; unit, lint, typecheck, secret scan pass | High |
| Emulator run 50676032513 (after C-11) | The request now survives the Health Connect screen ("Checking…" shown instead of nothing), but it **hung after "Get started"** → fixed in C-12 | High |
| Emulator run 50701256205 (after C-12) | Hung request settled and steps connected; allow and refuse **not truly tested**, because the sign-in step had already granted the permissions (my script, not the app) | High |
| **Emulator run 50704428627** (script revokes the grants first) | **Android 14: 5/5 PASS** (explanation, Health Connect screen, refuse, allow + read, off switch). **Android 11: install panel PASS** | High |
| Background location | Still not requested (0 mentions on both emulators) | High |
| Step sensor and 15-minute reading | **Not testable on an emulator** (no step counter on either image). Real phone after D-4 | High |

Screenshots (run 50704428627), in `docs/reports/img/phase7/`:

| Android 14, light | Android 14, dark |
|---|---|
| ![explain](img/phase7/hc-02-health-explain-light.jpg) | ![explain dark](img/phase7/hc-02-health-explain-dark.jpg) |
| ![Health Connect screen](img/phase7/hc-03-health-connect-screen.jpg) | ![refused](img/phase7/hc-04-refused.jpg) |
| ![connected](img/phase7/hc-06-connected-light.jpg) | ![connected dark](img/phase7/hc-06-connected-dark.jpg) |
| ![install, Android 11](img/phase7/nohc-02-install-light.jpg) | ![install dark, Android 11](img/phase7/nohc-02-install-dark.jpg) |

### Change log: changes to Codex's code since Report 1
| ID | File | What | Why |
|---|---|---|---|
| C-12 | `apps/mobile/src/lib/healthReader.ts` (+ tests) | A Health Connect request that never answers settles from what is granted, 4 s after RunLime is back on screen | Emulator: stuck on "Checking…" after Health Connect's "Get started" |

### Decisions for you
```
D-6  With Health Connect connected but no step records for a day (for example, nothing writes
     steps to Health Connect yet), the screen says "Today unavailable". That is how Codex built it
     and it is honest, but it can look like an error.
     (a) Recommended: say "No steps recorded today in Health Connect" instead (text only).
     (b) Keep "Today unavailable".
     (c) Show 0 (not recommended: it can't tell "no steps" from "nothing connected").

D-7  D-2 check: keep the approved 15-minute WorkManager reading AND the reading on app open
     (recommended, what is built), or remove WorkManager and read only when the app opens?
```

### For the Main Reviewer
```
Branch: claude/phase-7-integration
Compare: https://github.com/NickPittsTT/RunLime/compare/main...claude/phase-7-integration
Plan and change log: docs/phase-7/INTEGRATION-MAP.md (section 10: every change to Codex code)
Report: docs/reports/PHASE7-LATEST.md
```

### Next steps
1. Merge the Phase 6 menu option B when it lands on `main`; decide on a Training shortcut; re-run all tests.
2. Main Reviewer findings as new map rows (C-13 onward), each with tests.
3. Your answers to D-6 and D-7; the Redmi's Android version (D-1).
4. Still waiting for approval: merge to `main`, staging, APK, real-phone test.

---

## Report 1: 20 Dec 2026, 16:30 TT (inbox 2026-12-20-02, -03, -04)

### Summary
- **Daily steps fix is built** (Health Connect via Jetpack on Android 9+, and the phone's step sensor as the fallback,
  with the 15-minute background reading you approved). The Kotlin module **compiles** in GitHub Actions and the app
  **installs and runs** on Android 14 and Android 11 emulators. **High**
- **The emulator found a real bug**, which I fixed: the Health Connect screen sends RunLime to the "background", and
  the steps and workouts screens then cancelled their own request, so nothing showed after you allowed or refused
  (C-11). Re-test running (see Tests). **High**
- **`main` merged in** after the Phase 6 timer fix landed (`32ea88d`), with no conflicts. All tests re-run and pass. **High**
- **Full CI is green** on `321f9d6`: pgTAP 1086 assertions in 65 files (Phase 7 migrations included), Playwright 46/46,
  Security Advisor, lint, typecheck, unit tests and the secret scan. **High**
- **One Phase 7 layout problem fixed** (C-10): Codex's "Event insights" box pushed the C3 "Confirm the new pin" panel off a
  phone screen; 4 Playwright tests failed until I moved the box. **High**
- **Not possible on an emulator:** the step-sensor path. Neither emulator image has a step counter, so the sensor and the
  15-minute background reading still need a real phone (decision D-1, D-4). **High**

### Commits since the last report (first report: all commits on this branch)
```
a3a8ba5 Phase 7 C-11: keep the Health Connect answer when its screen covers the app
321f9d6 Phase 7 C-10: event insights below the C3 'Confirm the new pin' panel
a26f035 Phase 7 docs: C-07 integration checklist, C-08 privacy draft step sensor, post-pilot live link in BACKLOG
ec5a2cc Merge origin/main (Phase 6 timer fix 32ea88d, profile header, Vite pin) into claude/phase-7-integration
5faec31 Phase 7 C-03 ProfileStyle showcase badge only; C-04 Personal Coach hidden guard test
f651a2d Phase 7 steps: sensor offer only on phones with a step counter; emulator check flow phase7-steps
4b51d04 feat(steps): Health Connect on Android 9+ and the phone's step sensor as fallback (C-01, C-02)
deb199e feat(shared): daily steps from the phone's step counter, by TT day (C-02)
a013984 Merge the integration map into the integration branch
bff832d Merge codex/phase-7-logic (frozen at 1245f18) into the Phase 7 integration branch
```

### What changed
1. **Branch** created from `main` (`26738fa`), then Codex's frozen branch (`1245f18`) and the map merged in, both with no
   conflicts. Later `main` (`88209b3`) merged in at `ec5a2cc`, also with no conflicts.
2. **Daily steps (20-02 §4, 20-04 §2):**
   - **Health Connect** through the Jetpack library (`androidx.health.connect:connect-client` 1.1.0). It works on
     Android 9 and later when the Health Connect app is there; Android 14+ has it built in. Before, it was Android 14 only.
   - **If Health Connect is missing:** a panel offers "Install Health Connect" (Play Store) or, if the phone has one,
     "Use this phone's step sensor".
   - **Step sensor fallback:** about every 15 minutes, WorkManager takes one reading of the phone's step counter, only
     while steps are on, with no location. The readings stay on the phone (app storage excluded from backup, 31 days).
     Daily totals are worked out on the phone by TT day; days with a restart or a gap are marked "partial".
   - **In context:** an explanation panel shows before any system screen. The sensor panel shows the **battery note**:
     "Battery: while steps are on, RunLime takes a step reading about every 15 minutes in the background. It uses very
     little battery and no location. Turn steps off on this screen to stop it at once."
   - **Off switch:** "Turn steps off and clear" cancels the background reading at once and deletes the readings.
     Sign-out, switching account and account deletion do the same.
   - Steps stay personal: nothing is uploaded, never on profiles, leaderboards or badges (a test checks the sensor code
     never loads the server client).
3. **ProfileStyle (20-02 §6):** showcase badge only, as a plain line with a lime edge. The "Run • Discover • Belong"
   tagline and the dark panel are gone, so the Phase 6 header is the only tagline. The theme picker is hidden too: see D-3.
4. **Personal Coach (20-02 §1):** still hidden. A new test fails if any screen or menu reaches the coach.
5. **Docs:** integration checklist updated to 20-03 (C-07); legal draft `docs/legal/drafts/phase-7/PRIVACY.md` now
   describes the step sensor, the 15-minute reading, on-phone storage and deletion (C-08, draft for counsel);
   `BACKLOG.md` has the post-pilot time-limited live link (20-02 §3).
6. **CI tooling:** `android-ui-check.yml` has a new flow, `phase7-steps`. It builds the APK on GitHub with Gradle
   against a throwaway Supabase on the runner, with sample data only. No Expo build, no staging, no new secrets. It is
   never distributed.

### New Android permissions (from the APK on the emulator)
| Permission | Why |
|---|---|
| `health.READ_STEPS`, `READ_EXERCISE`, `READ_DISTANCE`, `READ_HEART_RATE` | Health Connect reads (already in Codex's build) |
| `ACTIVITY_RECOGNITION` | The step sensor ("Physical activity"); already in the APK via expo-sensors |
| `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, `FOREGROUND_SERVICE` | Added by WorkManager, so the 15-minute reading survives a restart |
| Background location | **Not requested** (checked: 0 mentions) |

### Tests and results
| Check | Result | Confidence |
|---|---|---|
| Mobile unit tests (jest) | **419 / 419 pass**, 70 suites (was 397 before Phase 7 steps work) | High |
| Shared unit tests (vitest) | **257 pass**, 28 files (9 new step-sensor tests) | High |
| Typecheck, lint, app boundary check | Pass; lint has the same 3 old warnings as `main` | High |
| pgTAP (CI run 50674522278) | **1086 assertions, 65 files, PASS** | High |
| Web end-to-end, Playwright on Cloudflare runtime (same run) | **46 / 46 pass** (4 failed before C-10, run 50673442800) | High |
| Security Advisor (same run) | Pass | High |
| Kotlin compile + APK build (run 50673135997) | **Pass** | High |
| Emulator Android 14 (run 50673135997) | Explanation panel PASS; Health Connect screen opens PASS; **after refusing or allowing, nothing shown: FAIL** (fixed in C-11, new tests fail without the fix) | High |
| Emulator Android 11, no Health Connect (same run) | Install panel PASS; no step counter on the image, so the sensor path cannot run | High |
| Emulator re-test after C-11 | Running; result in the next report | — |
| Real phone (Redmi) | Not done: needs an APK and your Android version (D-1, D-4) | — |

### Change log: changes to Codex's code (full table: map section 10)
| ID | File | What | Why |
|---|---|---|---|
| C-01 | `apps/mobile/modules/runlime-health/android/**` | Jetpack Health Connect, step sensor, WorkManager reading | 20-02 §4, 20-04 §2 |
| C-02 | `healthReader.ts`, `steps.tsx`, `stepPrefs.ts`, new `stepSensor.ts` (app and shared) | Source choice, explanation panels, battery note, off switch, partial days | 20-02 §4 |
| C-03 | `ProfileStyle.tsx` | Showcase badge only; no tagline, no dark panel, no theme picker | 20-02 §6 |
| C-04 | new `CoachHidden.test.ts` | Fails if anything reaches the Personal Coach | 20-02 §1 |
| C-05 | migrations | Not needed: `main` added no migration | Map section 4 |
| C-07 | `INTEGRATION-CHECKLIST.md` | In line with 20-03 | 20-03 |
| C-08 | legal draft `PRIVACY.md` | Step sensor text | 20-02 §4 |
| C-09 | `steps.tsx` | Offer the sensor only on a phone that has one | A phone with neither would schedule a reading that can never work |
| C-10 | admin and organiser event pages | "Event insights" moved below the C3 pin panel | 4 Playwright C3 tests failed |
| C-11 | `health.tsx`, `steps.tsx` | Keep the Health Connect answer while its screen covers the app | Emulator bug |
| C-06 | `index.tsx` menu | **Waiting** for your Phase 6 menu change (20-01 §2), which is not on `main` yet | 20-01 §2 |

### Decisions for you
```
D-1  Your Redmi's Android version: Settings > About phone > Android version. Please send me the number.
     Why: Health Connect needs Android 9+; on Android 9-13 it must be installed from Play; 14+ has it built in.

D-2  If the 15-minute background reading gets no data on the Redmi (Android can hold back sensor
     events from apps in the background), which fallback?
     (a) Recommended: readings only when the app opens and when steps are on. The phone's counter
         keeps counting since the last restart, so totals stay right; only the split between days
         is less exact, and those days are marked "partial". No change to battery or notifications.
     (b) A foreground service with a permanent "Counting steps" notification while steps are on.
         More exact days, but an always-on notification and more battery.

D-3  Profile themes: with the dark panel gone the theme picker had no visible effect, so I hid it
     (the stored theme is not changed; no database change).
     Recommended: keep it hidden and leave themes out of Phase 7. Alternative: remove themes fully
     in a later migration.

D-4  Real-phone test of the step sensor needs an APK. Recommended: no separate build; include it in
     the Phase 7 test APK after the Main Reviewer's review and your approval (Expo builds: 8 of 15
     used this month as of 14 Dec).

D-5  Main Reviewer review: recommended to start now on the integration branch (diff against main),
     once the emulator re-test passes. Branch: claude/phase-7-integration
```

### Next steps
1. Read the emulator re-test after C-11 (Android 14 allow and refuse) and report it.
2. Merge the Phase 6 menu change when it lands on `main` (C-06), then re-run all tests.
3. Main Reviewer findings, when they come, as new map rows.
4. Still not done until approval: merge to `main`, staging, APK, real-phone test.
