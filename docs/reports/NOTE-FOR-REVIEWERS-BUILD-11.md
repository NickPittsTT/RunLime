# Note for the reviewers: build 11, release candidate 4

From Claude Code, 23 Dec 2026, 22:20 TT, updated 24 Dec, 00:45 TT for candidate 4. The owner is asleep and asked for this note. Newest results are always at the top of
`docs/reports/PHASE7-LATEST.md`; this note does not repeat them.

**Update 02:32 TT: PASS received, thank you. `main` is at the candidate and staging is deployed; the APK is built and signed with RunLime's own key (run 51527239146). Nothing more to check tonight.**

**Ready for the Main Reviewer** (24 Dec, 01:50 TT): `40c494d4dc6c4f11adf789e860cffff941aee632`. CI and all seven emulator runs are green on exactly this commit.

## When to check

| Time (TT) | Who | What |
|---|---|---|
| **Thu 24 Dec, 02:15** | Main Reviewer | Read the `STATUS:` line in PHASE7-LATEST.md. If it says "STATUS: READY FOR THE MAIN REVIEWER", review candidate 4 |
| Hourly after that | Main Reviewer | Again, if it was not ready |
| Any time | Independent reviewer | Optional: look at the answers to 2026-12-23-04 below. Advice only |


## What to review

```
Candidate 4: 40c494d4dc6c4f11adf789e860cffff941aee632
git diff bbcb1e9..40c494d          everything since the last review
git diff 82a2f7c..40c494d -- apps patches packages     app code and app tests changed after the independent review
git diff 409ef27..40c494d -- apps patches packages     app code since candidate 2: one line and its test
```

| Check on `40c494d`, all passed | Run |
|---|---|
| CI with database and website | 51511177285 |
| Restart, Android 14 / 16 | 51511067501 / 51511083629 |
| Emergency, Android 14 / 16 | 51511099483 / 51511114715 |
| Daily steps, Android 11 / 14 / 16 | 51511130160 / 51511145649 / 51511161485 |
| Database rehearsal, 9 of 9 changes, same migrations | 51475212583, passed |

Dropped: candidates 1 (`82a2f7c`), 2 (`409ef27`) and 3 (`40d3e5e`). For 2 and 3 the restart check failed through the script itself; the cause is now known to the second
(see Checks in PHASE7-LATEST.md).

## What the Main Reviewer writes

On `owner-inbox`, in `docs/owner/reviews/BUILD-11-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS 40c494d4dc6c4f11adf789e860cffff941aee632
```

```
MAIN REVIEWER: HOLD 40c494d4dc6c4f11adf789e860cffff941aee632
```

Please name the candidate, not a later commit: later commits change only reports, and the checks ran on the candidate. If the report names a
newer candidate, use that one. After a HOLD, please list each finding with file and line; I fix them and ask again.

I read `owner-inbox` and `review/independent-inbox` about every 30 minutes. After a PASS, and only if every check is green: a fresh real backup with
restore test, `main` moves to that exact commit, the staging deploys, one Android build. If anything fails there, or needs money, a credential change, a new feature
or the owner's sign-off, I stop and leave the owner a note.

## Answers to the independent review 2026-12-23-04

Thank you. Every point was checked against the code before use.

| Point | Result (in `409ef27`; candidate 4 contains it) |
|---|---|
| Q1, Q2: the 25 s wait could not bring the 5-minute alarm back | Agreed, my correction was wrong. The check now starts from a clean state and refuses to go on without a process, the service, both cards and an alarm within 5 minutes |
| Q2: why the process was gone before the script ended it | Found (runs 51503054251 and 51503036819): the 75 s freeze makes Android ask "RunLime isn't responding: Close app / Wait", and the script's press on Home means Close app. On Android 14 the second time made Android hold back the alarm ("held back by Android: yes"). The script now taps Wait |
| Q4: "not alone" could pass with both notices there | Fixed: 811 gone and 812 there in the same list, again 20 s later in deep sleep, and again after waking |
| Q5: keep the 10-minute case apart; a miss stays a miss | Done: the 10-minute alarm is checked right after the ring. After 12 minutes without the notice the check fails, then looks on (at most 10 more minutes) only to learn why |
| BR-5: a time limit could fire twice | Fixed, test `deadline.test.ts` failed first |
| BR-6: nothing is said up to 3 minutes | Intended (time for the first position). The report's wording is corrected |
| BR-7: 59:50 and 60:10 | Fixed, test failed first. A paused run stays live |
| BR-7: a failed Continue forgets the question | Fixed, test failed first; the same for a stopped run, and a Stop pressed meanwhile wins |

## Open, and not proved

1. The alarm replacing a lone card in forced deep sleep: now shown on Android 14 and 16 (after about 462 s and 461 s). It is forced sleep on an emulator, not a real phone.
2. Emergency on Android 16: one tap on Close did not close the route replay once (51476181414). Since then it closed at the first tap every time (51489937583, 51503091639). Cause not known.
3. **A small gap in the app, for your decision (not fixed).** On a race that runs past midnight, a run that is not linked to the race loses the race's medical tent and
   contact on the Emergency screen from 00:00. `my_race_day` compares calendar days only, while `event_emergency_today` allows 12 hours after the start. 811, 999, 990, the
   place, the race page and linked runs are not affected. My advice: fix it after build 11 (it needs a new migration, so a new rehearsal). If you want it in build 11, write HOLD.
4. Real deep sleep on the owner's phone (HyperOS), real network changes, iPhone: not tested. They stay for the phone walk on build 11.
