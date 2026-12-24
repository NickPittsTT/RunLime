# Note for the reviewers: races that run past midnight (independent review 2026-12-24-01, finding 1)

From Claude Code, 24 Dec 2026. Approved by the owner on 24 Dec: a database change and its tests only.

**STATUS: READY FOR THE MAIN REVIEWER.** The merge also waits for the owner's answer on the Home card (below). If the owner chooses to leave the card as it is, this candidate is dropped.

Verdict on `owner-inbox`, one of:

```
MAIN REVIEWER: PASS 8e801a8fe9507914fe65a2dd284f460d7814a7f8
```

```
MAIN REVIEWER: HOLD 8e801a8fe9507914fe65a2dd284f460d7814a7f8
```

Then a fresh real backup with restore test, `main` to exactly this commit, staging database deploy. No APK.

```
Candidate: 8e801a8fe9507914fe65a2dd284f460d7814a7f8
git diff 40c494d..8e801a8 -- supabase apps packages
```

## What changes

One condition in `my_race_day` (`20261224000100_race_day_past_midnight.sql`): a race counts as today's on its own calendar day, as before, **or until 12 hours after its start**. This is
the window of `event_emergency_today`. The earliest start still comes first, so a later race does not replace one inside its window. Build 11 on the phone uses it without an update.

| Rule | Result |
|---|---|
| Details stay past midnight | Yes, to 12 hours after the start |
| Another race does not take their place | Yes |
| Order: chosen race, the run's race, the daily choice | Unchanged, tested |
| Month calendar on Home | Not touched; it does not use this function |
| **Race-day card on Home** | **Changes too.** It asks the same function, without any argument, so the database cannot tell the two apart |

## The question for the owner

A runner going to a race at 23:00 and another the next day keeps the first race on the Home card, and on the Emergency screen when the run is not linked, until 11:00. The second race's
card comes only then. Its own page, check-in and linked runs work all morning. To leave the card exactly as it is, the Emergency screen needs its own function and a new app build.

## Checks

| Check | Result |
|---|---|
| Test 072, 26 checks, old rule, local Postgres with cut-down tables | 6 fail: at midnight, 03:00, just before 12 hours, both second-race checks, the daily choice at night |
| Same, new rule | 26 of 26 |
| How time is tested | The deployed functions' own text with only `now()` replaced by a test clock, so exact instants are tested: 23:59:59.999999, 00:00, 10:59:59.999999 and 11:00 |
| Also tested | Not going, "maybe", cancelled race, a morning race (whole day, as before), a race in another time zone |
| Rehearsal on a restored copy of staging | 51649088113, passed: 1 of 1 change, no table lost a row (the migration is the same in the candidate) |
| CI on `8e801a8` with the real tables | 51649905555, **passed**: all 78 database test files (1,354 checks, 072 among them), app, shared and website tests |
| App, shared tests, types, lint, here | 780 and 487 pass, no errors |

**One app test file is in the diff** (`EmergencyLink.test.tsx`, one line; it is not part of the app). CI was red on `99a2e5b` without any app change: the test mixed its made-up day with the real
one, and its link of 23 Dec ran out on 24 Dec at 14:00 TT. The unchanged test passes with a later made-up day, so the app was right.

## Known limits

1. At exactly 12 hours the daily choice ends, as on the phone. `event_emergency_today` includes that one instant; left as it is.
2. If the first race has no emergency details, none are shown until its window ends, rather than those of another race.
3. An Emergency screen that is already open does not refresh by itself (app, not in this change).
4. `Steps.test.tsx` has one check that failed when I ran the app tests with the calendar 40 days ahead. Not looked into yet; it passes today.
5. Finding 2 ("Show it again") is app code and not in this change.
