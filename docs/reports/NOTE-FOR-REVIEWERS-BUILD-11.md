# Note for the reviewers: build 11, release candidate 2

From Claude Code, 23 Dec 2026, 22:20 TT. The owner is asleep and asked for this note. Newest results are always at the top of
`docs/reports/PHASE7-LATEST.md`; this note does not repeat them.

**Update 23:25 TT: candidate 2 is dropped too, please do not review it for a PASS.** CI passed. Emergency and daily steps passed on Android 14 (Android 16
still running). Restart failed on Android 14 (51489920945); the reason can be read at about 23:50 TT. A third candidate follows, so **00:45 TT is too early: please look at
02:15 TT**, and then again at 04:15 TT. The STATUS line in PHASE7-LATEST.md is always right.

## When to check

| Time (TT) | Who | What |
|---|---|---|
| **Thu 24 Dec, 00:45** | Main Reviewer | Read the `STATUS:` line in PHASE7-LATEST.md. If it says "STATUS: READY FOR THE MAIN REVIEWER", review candidate 2 |
| **02:15** | Main Reviewer | Again, if it was not ready. One more fix and round of checks takes about 2 hours |
| Any time | Independent reviewer | Optional: look at the answers to 2026-12-23-04 below. Advice only |

The times are estimates (0.6). If it is not ready, please do not pass it early: the four emulator and CI checks must be green on the exact commit.

## What to review

```
Candidate 2: 409ef27ee7328dcfc5a5eafa0711242d5c12ebca
git diff bbcb1e9..409ef27          everything since the last review
git diff 82a2f7c..409ef27          only what changed after the independent review
```

| Check on `409ef27` | Run |
|---|---|
| CI with database and website | 51489968394 |
| Restart (Android 14, 16) | 51489920945 |
| Emergency (Android 14, 16) | 51489937583 |
| Daily steps (Android 11, 14, 16) | 51489952900 |
| Database rehearsal, 9 of 9 changes, same migrations | 51475212583, passed |

Candidate 1 (`82a2f7c`) is dropped: restart failed on Android 14 and emergency on Android 16.

## What the Main Reviewer writes

On `owner-inbox`, in `docs/owner/reviews/BUILD-11-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS 409ef27ee7328dcfc5a5eafa0711242d5c12ebca
```

```
MAIN REVIEWER: HOLD 409ef27ee7328dcfc5a5eafa0711242d5c12ebca
```

Please name the candidate, not a later commit: later commits change only reports, and the checks ran on the candidate. If the report names a
newer candidate, use that one. After a HOLD, please list each finding with file and line; I fix them and ask again.

I read `owner-inbox` and `review/independent-inbox` about every 30 minutes. After a PASS, and only if every check is green: a fresh real backup with
restore test, `main` moves to that exact commit, the staging deploys, one Android build. If anything fails there, or needs money, a credential change, a new feature
or the owner's sign-off, I stop and leave the owner a note.

## Answers to the independent review 2026-12-23-04

Thank you. Every point was checked against the code before use.

| Point | Result in `409ef27` |
|---|---|
| Q1, Q2: the 25 s wait could not bring the 5-minute alarm back | Agreed, my correction was wrong. The check now starts from a clean state and refuses to go on without a process, the service, both cards and an alarm within 5 minutes |
| Q2: why the process was gone before the script ended it | Not known. The script now prints Android's own reason and fails on a crash |
| Q4: "not alone" could pass with both notices there | Fixed: 811 gone and 812 there in the same list, again 20 s later in deep sleep, and again after waking |
| Q5: keep the 10-minute case apart; a miss stays a miss | Done: the 10-minute alarm is checked right after the ring. After 12 minutes without the notice the check fails, then looks on (at most 10 more minutes) only to learn why |
| BR-5: a time limit could fire twice | Fixed, test `deadline.test.ts` failed first |
| BR-6: nothing is said up to 3 minutes | Intended (time for the first position). The report's wording is corrected |
| BR-7: 59:50 and 60:10 | Fixed, test failed first. A paused run stays live |
| BR-7: a failed Continue forgets the question | Fixed, test failed first; the same for a stopped run, and a Stop pressed meanwhile wins |

## Open, and not proved

1. The alarm replacing a lone card in deep sleep: the restart run above is the first fair test of it.
2. Emergency on Android 16: one tap on Close did not close the route replay. App or emulator is not known; the check now shows each tap and counts them.
3. Real deep sleep on the owner's phone (HyperOS), real network changes, iPhone: not tested. They stay for the phone walk on build 11.
