# Midnight race-day fix, Main Reviewer (24 Dec 2026, 17:20 TT)

MAIN REVIEWER: HOLD 8e801a8fe9507914fe65a2dd284f460d7814a7f8

The original fault is fixed. One new wrong answer has to go first.

## MN-1 (Medium): a runner checked in at the next race still gets last night's race

`supabase/migrations/20261224000100_race_day_past_midnight.sql:26`, `order by e.starts_at limit 1`

Going to race A at 23:00 and race B at 06:00 the next day, checked in at B, 06:30, no linked run (before the start, after the finish, or with the link switched off):

| Rule | Daily choice at 06:30 |
|---|---|
| `main` today | B |
| Candidate | **A**, until 11:00 |

The Emergency screen then shows A's medical tent and contact to someone standing at B. Check-in needs GPS at the start area, so it is the best evidence of where the runner is. `main` gets this case right, so it is a regression. Test 072 has no check-in at the second race. Reproduced on Postgres 16 with the function's own text and cut-down tables.

**Suggested change**, order only: a race the runner has checked in to comes first, the latest start first among those; then the earliest start.

```sql
order by case when exists (select 1 from public.check_ins c where c.event_id = e.id and c.user_id = auth.uid())
              then e.starts_at end desc nulls last, e.starts_at
limit 1
```

Run here: not checked in anywhere, or in A only: A until 11:00, then B. In A and B, or in B only: B from the check-in.

Add to 072, failing on 8e801a8 first: checked in at B only; at A and B; at A only (A stays); two races on one day.

It needs the owner's yes, because his rule was that another race never replaces one inside its window. The exception is his own check-in at the other race.

## Checked and accepted

| Check | Result |
|---|---|
| Diff against `main` | Only the day condition; columns, who may see it and grants unchanged. The app test line is test-only |
| CI 51649905555 on this commit | Green: 78 files, 1,354 database checks, 072 among them |
| Rehearsal 51649088113 | 107 tables, 2,741 rows matched; 1 of 1 change; no table lost a row. Ran on 99a2e5b, same migration. Repeat it for the new candidate |
| Midnight, 12 hours, time zone, cancelled, not going | Covered and passing |

Known limits 1 to 5 in the note: accepted. Limit 4 (`Steps.test.tsx`, 40 days ahead): look into it with build 12.

Not blocking the owner's build 11 testing. Nothing is to be merged on this HOLD.
