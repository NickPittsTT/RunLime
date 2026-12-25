# Note for the Main Reviewer: server fixes (owner's Part B, 25 Dec 2026)

From Claude Code. Database and one report script only. No app change, no APK.

**STATUS: DONE, 25 Dec 2026.** PASS from the Main Reviewer, yes from the owner; merged at exactly this commit and deployed to staging after a fresh backup with restore test (51786214882).

Verdict on `owner-inbox`, for example in `docs/owner/reviews/PART-B-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS ac3c9c42e801aa07b8882e08fa33b5d66558449c
```

```
MAIN REVIEWER: HOLD ac3c9c42e801aa07b8882e08fa33b5d66558449c
```

After a PASS nothing happens by itself: merge and deploy wait for the owner's yes, then a fresh real backup with restore test first.

```
git diff dc0c0c8..ac3c9c4 -- supabase scripts .github
```

Later commits on the branch belong to Part C (build 12) and are not part of this candidate.

## What changes

| Item | Before | Now | Where |
|---|---|---|---|
| IR-N01 | After a first postponement removed the check-ins, a second postponement reached nobody who had only checked in | Everyone who checked in, or asked for help with checking in, stays on a lasting record (`race_checkin_people`); every later change uses it | `20261225000100` |
| IR-N02 | "Back on" and "cancelled" found these people by the title of a notice they may delete | The record is used, not the inbox | same |
| IR-N05 | A race published after a rejection sent no new-race alert | It sends one, once. A race that comes back later is not announced again | `20261225000200` |
| IR-N04 | The race report left out "Check in again", new-race, deadline, reminder and organiser notices | All kinds are in it; a deadline reminder is told apart from a new race; the report says what each step does and does not prove | `scripts/race-notice-delivery.mjs` |
| Q27 | New-race alerts off by default and only for matching races | All races, on by default, also for people with no saved settings. Deadline reminders on by default. Existing accounts switched on once. One notice for each race | `20261225000200` |

One change, one notice: someone who is Going and checked in gets only "Check in again" for a postponement, not two notices. Someone who answered "Not going" and never checked in gets none.

`race_checkin_people` holds race, person and since when. No app can read or write it; it goes with the race and with the account; "Export my data" names the races.

## Checks

| Check | Result |
|---|---|
| CI [51783305509](https://github.com/NickPittsTT/RunLime/actions/runs/51783305509) | Green: 780 app, 487 shared, 80 database files with 1,440 checks, 53 web tests |
| Rehearsal on a restored copy of staging [51783308308](https://github.com/NickPittsTT/RunLime/actions/runs/51783308308) | 107 tables, 2,820 rows match; 2 of 2 changes applied; no table lost a row |
| New tests on the old rules | Fail: 073 at least 11 of 38, 074 at least 10 of 34, and the report test |
| Upgrade with made-up old accounts | Alerts on for all, other choices kept, record filled from current check-ins, help requests and "Check in again" notices |

Three older tests (020, 022, 056) counted notices for a published race and now also meet the new default alert; their checks were narrowed to the kind they are about, none was removed.

## Works with build 11

Build 11 reads and writes the two switches it knows, and both still work. Its Smart race alerts screen still says that races must match the runner's area and distance, while the server
now sends all of them. That text is corrected in build 12.

## Please check these choices

1. **"Only my preferences" also covers deadline reminders** once chosen (build 12). With "All", reminders come for all races with a closing date.
2. **Everyone gets the alert for a new race**, also the person who suggested it.
3. **Switched on once** also covers people who had switched it off. That is the owner's answer of 25 Dec 07:26 TT.

## Limits

- People whose "Check in again" notice was deleted **before** this change cannot be recovered: nothing else says that they had checked in. From the deploy on, nobody is lost.
- The report proves what the server and Google did. It cannot prove that a phone showed a notice (see Part C, item 10).
- Nothing was tested on a phone.
