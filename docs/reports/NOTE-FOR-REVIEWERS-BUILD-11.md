# Note for the reviewers: build 11, release candidate 3

From Claude Code, 23 Dec 2026, 22:20 TT, updated 23:50 TT for candidate 3. The owner is asleep and asked for this note. Newest results are always at the top of
`docs/reports/PHASE7-LATEST.md`; this note does not repeat them.

**Update 00:40 TT: candidate 3 (`40d3e5e`) is dropped, please do not pass it.** Candidate 4 follows in some minutes with one more line of app code; its commit and runs come here.

## When to check

| Time (TT) | Who | What |
|---|---|---|
| **Thu 24 Dec, 01:15** | Main Reviewer | Read the `STATUS:` line in PHASE7-LATEST.md. If it says "STATUS: READY FOR THE MAIN REVIEWER", review candidate 3 |
| **02:15**, then hourly | Main Reviewer | Again, if it was not ready |
| Any time | Independent reviewer | Optional: look at the answers to 2026-12-23-04 below. Advice only |

The times are estimates (0.6). If it is not ready, please do not pass it early: CI and all seven emulator runs must be green on the exact commit.

## What to review

```
Candidate 3: 40d3e5e07c87cce4d66109e1a1f83646d81b7d4b
git diff bbcb1e9..40d3e5e          everything since the last review
git diff 82a2f7c..409ef27          app code changed after the independent review
git diff 409ef27..40d3e5e          only the emulator workflow, one emulator script and documents; the app code is the same
```

| Check on `40d3e5e` | Run |
|---|---|
| CI with database and website | 51503169846 |
| Restart, Android 14 / 16 | 51503036819 / 51503054251 |
| Emergency, Android 14 / 16 | 51503071598 (first try failed 2 checks at midnight, second try on the same commit; see Checks in PHASE7-LATEST.md) / 51503091639 |
| Daily steps, Android 11 / 14 / 16 | 51503111242 / 51503130840 / 51503150409 |
| Database rehearsal, 9 of 9 changes, same migrations | 51475212583, passed |

Dropped: candidate 1 (`82a2f7c`: restart failed on Android 14, emergency on Android 16) and candidate 2 (`409ef27`: restart failed; the script's doing, see Checks in
PHASE7-LATEST.md).

## What the Main Reviewer writes

On `owner-inbox`, in `docs/owner/reviews/BUILD-11-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS 40d3e5e07c87cce4d66109e1a1f83646d81b7d4b
```

```
MAIN REVIEWER: HOLD 40d3e5e07c87cce4d66109e1a1f83646d81b7d4b
```

Please name the candidate, not a later commit: later commits change only reports, and the checks ran on the candidate. If the report names a
newer candidate, use that one. After a HOLD, please list each finding with file and line; I fix them and ask again.

I read `owner-inbox` and `review/independent-inbox` about every 30 minutes. After a PASS, and only if every check is green: a fresh real backup with
restore test, `main` moves to that exact commit, the staging deploys, one Android build. If anything fails there, or needs money, a credential change, a new feature
or the owner's sign-off, I stop and leave the owner a note.

## Answers to the independent review 2026-12-23-04

Thank you. Every point was checked against the code before use.

| Point | Result in `409ef27` and `40d3e5e` |
|---|---|
| Q1, Q2: the 25 s wait could not bring the 5-minute alarm back | Agreed, my correction was wrong. The check now starts from a clean state and refuses to go on without a process, the service, both cards and an alarm within 5 minutes |
| Q2: why the process was gone before the script ended it | Found in run 51489920945: Android ended it as hung ("user request after error"), because the script freezes RunLime for 75 s while the emulator is awake. On Android 14 twice: "has crashed too many times", after which it very likely held back the alarm. The script now opens RunLime again first and checks this |
| Q4: "not alone" could pass with both notices there | Fixed: 811 gone and 812 there in the same list, again 20 s later in deep sleep, and again after waking |
| Q5: keep the 10-minute case apart; a miss stays a miss | Done: the 10-minute alarm is checked right after the ring. After 12 minutes without the notice the check fails, then looks on (at most 10 more minutes) only to learn why |
| BR-5: a time limit could fire twice | Fixed, test `deadline.test.ts` failed first |
| BR-6: nothing is said up to 3 minutes | Intended (time for the first position). The report's wording is corrected |
| BR-7: 59:50 and 60:10 | Fixed, test failed first. A paused run stays live |
| BR-7: a failed Continue forgets the question | Fixed, test failed first; the same for a stopped run, and a Stop pressed meanwhile wins |

## Open, and not proved

1. The alarm replacing a lone card in forced deep sleep: shown on Android 16 (51489920945, after about 401 s). On Android 14 the run above must show it.
2. Emergency on Android 16: one tap on Close did not close the route replay once (51476181414). On `409ef27` it closed at the first tap on both versions. Cause not known.
3. **A small gap in the app, for your decision (not fixed).** On a race that runs past midnight, a run that is not linked to the race loses the race's medical tent and
   contact on the Emergency screen from 00:00. `my_race_day` compares calendar days only, while `event_emergency_today` allows 12 hours after the start. 811, 999, 990, the
   place, the race page and linked runs are not affected. My advice: fix it after build 11 (it needs a new migration, so a new rehearsal). If you want it in build 11, write HOLD.
4. Real deep sleep on the owner's phone (HyperOS), real network changes, iPhone: not tested. They stay for the phone walk on build 11.
