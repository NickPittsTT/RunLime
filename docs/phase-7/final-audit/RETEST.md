Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 7 reproduction and retest notes

The original [test record](AUDIT.md#test-record-and-limits) includes initial failures and environmental limits. The observations below were repeated from the same isolated copy of [f081a73](https://github.com/NickPittsTT/RunLime/tree/f081a73a7ade888392406fcafc1335325c13216d) for this hand-off. The review branch contains documentation only. The temporary probes were external to the repository. The inputs below describe how to reconstruct them. No live data, credentials or physical emergency calls are needed.

## Repeated observations

The two local probes ran with `node --require tsx/cjs ../verify.cjs` and `node --require tsx/cjs ../coach-check.cjs`. Both exited 0. Their exit status means the observations were collected. Compare behaviour with the closure criteria before marking a finding resolved.

### FA-01 | Pain during an event-only plan

Start with empty Coach data. Begin a beginner 5 km event plan on 4 January 2027 for 20 June 2027 with three training days. Record a synthetic outing on 4 January with the answer `pain`. Read both the session answer and the event stage on that TT date. The stored answer was pain and the event stage was active. Recheck scheduled starts, voice, reminders and progression across relaunch, including a cancelled or re-dated race and a concurrent goal.

### FA-02 and FA-03 | Event session grid

Use the same dates, every distance and ability in the checked-in event rules and each days value from 3 through 6. Leave optional targets and recent minutes unset. For each plan, compare the first week's session count to the chosen days. Add the minutes of every non-strength session and compare with the headline minutes. Separately inspect the generated workout for every recovery session across the entire plan.

- 100 plans generated. First-week session count exceeded selected days in 75. Non-strength minutes exceeded 110% of the headline in 12.
- 380 recovery sessions included a run or easy step. Verify the visible and spoken meaning of each step. Do not interpret this as 380 participants.
- Eight back-to-back entries appeared across the grid. This count is a trainer review point, not eight confirmed defects.

Beginner 5 km | Headline minutes | Minutes excluding strength | Session minutes in order
---|---|---|---
3 days | 75 | 75 | 26, 20 strength, 26, 23
4 days | 75 | 74 | 17, 17, 20 strength, 17, 23
5 days | 75 | 83 | 15, 15, 20 strength, 15, 15, 23
6 days | 75 | 98 | 15, 15, 15, 15, 15, 23

Confirm the intended distinction between running days and total availability with Nicholas and the trainer. Test the agreed rule against the actual prescribed sessions.

### FA-15 | Coach storage

Use a fresh in-memory key/value map implementing the three asynchronous SecureStore methods. Write a repeated ASCII character 115,200 times to one fixture key and read it. Repeat with 115,201 characters. The first read returned 115,200 characters. The second returned no value with one residual entry.

With a separate empty map, use the real Coach storage and serialisation functions. Start with empty Coach data and append one 15-minute whole-body strength log marked easy per day for 1,200 days starting 1 January 2023. Use each UTC midnight in milliseconds for the log ID. Save and reload the same mock account. The serialised record had 137,122 characters, 1,200 saved entries and zero restored entries. Thirteen chunks remained in the map. A physical-device limit was not measured. Retest interrupted replacement and migration of existing records as well as capacity.

### FA-19 and FA-20 | Watch and milestone meaning

- Watch import used an empty sample list, band edges 110 and 130, a 600 m walk with start/end 1 and 300 and a 2,100 m run with start/end 299 and 901. Only the run survived. Confirm the intended rule for distinct overlapping activities.
- Start two empty Coach records. Set the resume instant to 08:00 TT on 4 January 2027 in one and 16:00 TT on the same date in the other. Add the same manual 20-minute strength entry dated 4 January, marked easy, without a GPS outing. The first-outing-after-resume measure returned 1 and 0 respectively. The manual log supplies a date only. Verify that an unknown time cannot establish an order of events.

## Mobile suite at hand-off

Ran `pnpm --filter @runlime/mobile test --runInBand` again with the default timeout after the other checks finished. Exit 0, 96 of 96 suites and 647 of 647 tests passed in 127.113 seconds. Both the Home and Emergency suites passed. The isolated dependency copy still included the repository's corrected location patch. The prior timeout remains relevant to timing stability. This does not close the synthetic findings, validate a signed build or substitute for a clean locked install.

Shared, lint, typecheck, database and other results in the audit are from the original review. They were not rerun for this documentation-only hand-off. No database or device approval is implied.
