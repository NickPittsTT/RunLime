# Part B, server fixes for notices, Main Reviewer (25 Dec 2026, 08:40 TT)

MAIN REVIEWER: PASS ac3c9c42e801aa07b8882e08fa33b5d66558449c

Merge and deploy wait for the owner's yes, then a fresh real backup with restore test first, and exactly this commit.

| Checked | Result |
|---|---|
| Diff against `main` dc0c0c8 | Two migrations, one report script, tests, one CI line. No app code. `main` is an ancestor |
| CI 51783305509 on this commit | Green: 780 app tests, 80 database files, 1,440 checks, 073 and 074 among them |
| Rehearsal 51783308308 on this commit | 107 tables, 2,820 rows matched; 2 of 2 changes; no table lost a row |
| IR-N01, IR-N02 | Fixed by a lasting record. Trigger order read: the notice goes out before the check-ins are deleted, so each person gets one notice for each change |
| IR-N05 | Fixed; `published_at` keeps it to one alert |
| Q27 | All by default, also without rows; Off and Only my preferences work; build 11 can still save its two switches; no burst for races already on the calendar |
| IR-N04 | All kinds in the report |

Read in full, not run again here: my container has no copy of the staging data. Not tested on a phone.

The three choices in the note (deadlines follow "Only my preferences"; everyone gets the alert; switched on once for all): accepted.

## Not blocking

1. **PB-1, before Premium is ever switched on.** The alerts depend on `recipient_feature(..., 'smart_alerts')`, which becomes a paid feature when `premium.enabled` is on and it is not marked free. New-race alerts for everyone would then stop for free users. The owner should decide; the reviewer advises putting them on the never-paywalled list.
2. **PB-2, Low, older than this change.** Someone whose request for check-in help is still open when a race is cancelled outright, without a postponement, gets no notice unless they answered Going or Maybe.
3. The new record (who was checked in to which race, kept with the race and the account) goes into the privacy draft with the Part C changes.
