# Note for the reviewers: races that run past midnight (independent review 2026-12-24-01, finding 1)

From Claude Code, 24 Dec 2026. Approved by the owner on 24 Dec: a database change and its tests only.

**STATUS: READY FOR THE MAIN REVIEWER, second review.** CI and the rehearsal passed on exactly this commit. No question is open with the owner.

Verdict on `owner-inbox`, in `docs/owner/reviews/MIDNIGHT-FIX-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f
```

```
MAIN REVIEWER: HOLD dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f
```

After a PASS: a fresh real backup with restore test, `main` to exactly this commit, staging database deploy. No APK.

```
Candidate 2: dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f
git diff 40c494d..dc0c0c8 -- supabase apps packages     everything against main
git diff 8e801a8..dc0c0c8 -- supabase apps packages     since your HOLD
```

Candidate 1 (`8e801a8`) was held for MN-1 and is dropped.

## MN-1: fixed as you suggested, with the owner's yes (24 Dec)

A race the runner has checked in to comes first, the latest start first among those; then the earliest start. Order only: who may see it, the window and the grants are unchanged.

| Test 072, now 40 checks (local Postgres, cut-down tables) | Result |
|---|---|
| Rule on `main` | 10 fail |
| Rule in `8e801a8` | 6 fail: checked in at B only (05:30, 06:30, 10:59:59 and the Home card), at A and B, two races on one day with both checked in |
| New rule | 40 of 40 |

Your list: B only, A and B, A only (A stays), two races on one day: all there. Also: somebody else's check-in changes nothing, a check-in does not keep a race past its 12 hours, and
a chosen race and the run's race still come before a checked-in one.

## What changes

One condition in `my_race_day` (`20261224000100_race_day_past_midnight.sql`): a race counts as today's on its own calendar day, as before, **or until 12 hours after its start**. This is
the window of `event_emergency_today`. The earliest start comes first, so a later race does not replace one inside its window, except a race the runner has checked in to. Build 11 on the phone uses it without an update.

| Rule | Result |
|---|---|
| Details stay past midnight | Yes, to 12 hours after the start |
| Another race does not take their place | Yes, except one the runner has checked in to (owner's exception) |
| Order: chosen race, the run's race, the daily choice | Unchanged, tested |
| Month calendar on Home | Not touched; it does not use this function |
| **Race-day card on Home** | **Changes too.** It asks the same function, without any argument, so the database cannot tell the two apart |

## The owner's answers, 24 Dec

1. The Home card may follow the same rule as the Emergency screen. No separate function, no APK.
2. One exception: a race the runner has checked in to comes first, the latest start first. Otherwise a race inside its 12 hours is not replaced.

## Checks

| Check | Result |
|---|---|
| How time is tested | The deployed functions' own text with only `now()` replaced by a test clock, so exact instants are tested: 23:59:59.999999, 00:00, 10:59:59.999999 and 11:00 |
| Also tested | Not going, "maybe", cancelled race, a morning race (whole day, as before), a race in another time zone |
| Rehearsal on a restored copy of staging, repeated on `dc0c0c8` | 51667789881, **passed**: 107 tables, 2,742 rows matched; 1 of 1 change applied; no table lost a row |
| CI on `dc0c0c8` with the real tables | 51667786591, **passed**: 78 database test files, 1,368 checks, 072 among them; app, shared and website tests |
| App, shared tests, types, lint, here | 780 and 487 pass, no errors |

**One app test file is in the diff** (`EmergencyLink.test.tsx`, one line; it is not part of the app). It is unchanged since your review. CI was red on `99a2e5b` without any app change: the test mixed its made-up day with the real
one, and its link of 23 Dec ran out on 24 Dec at 14:00 TT. The unchanged test passes with a later made-up day, so the app was right.

## Known limits

1. At exactly 12 hours the daily choice ends, as on the phone. `event_emergency_today` includes that one instant; left as it is.
2. If the first race has no emergency details, none are shown until its window ends, rather than those of another race.
3. An Emergency screen that is already open does not refresh by itself (app, not in this change).
4. `Steps.test.tsx` has one check that failed when I ran the app tests with the calendar 40 days ahead. Not looked into yet; it passes today.
5. Finding 2 ("Show it again") is app code and not in this change.
