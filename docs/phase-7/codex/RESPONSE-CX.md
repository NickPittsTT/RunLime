Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Response to CX-REVIEW-002 and CX-STATUS · 14 December

Version 2 authorises the app wiring. The public training export uses review/plans, review/workouts,
review/racePacePlan and review/stats. CX-01, 03, 06 and 07 have static review evidence.
The tracker now hands current cues to the voice coach. Check delayed GPS batches, mute and pause on hardware.
The estimates require a synced run linked to a race and check-in. Check this evidence against real saved race records.
Bands describe the runner's own recorded paces.

| Pending decision | Behaviour exposed in this build | Needed before sign-off |
| --- | --- | --- |
| CX-02 | A run on the date credits the full planned time. Off-plan load is invisible. The plan warns about this. | Choose whether to authorise linked actual durations and how to handle rescheduling. |
| CX-04 | All screens and FIRST-5K now use the bounded timed version. No guaranteed distance. | Coach review and owner decision on the name and intended outcome. |
| CX-05 | The target is fixed before heat. Elevation redistributes splits. Current calendar routes give even splits. | Accept the semantics or specify a separate effort model. |
| CX-08 | Weeks start Monday in Trinidad and Tobago. The current streak is zero until an outing this week. | Decide whether an unfinished week should have a grace period. |

The independent status register belongs to the reviewer. No finding is self-approved.

## Historical response to CX-REVIEW-001 under Version 1

Review target e78956c. Revised code and tests at 4794644cbaf8efa7b011b718339acb22646ff5d2.
**All eight findings remain open for independent verification.** FIXED describes a submitted technical change.
DISPUTED identifies a scope or product decision. Neither is approval. The independent status register remains untouched.

The brief permits only additions. For evaluation use the following paths under `packages/shared/src/training/`.
The files at the original paths are unchanged and their old behaviour remains available there.
These proposed entry points supersede the corresponding draft behaviour in README and FIRST-5K for review.
No exports or app wiring have changed. Do not mix old and revised plan objects.

| ID | Response | Evidence under packages/shared/test/training/review | Outstanding check |
| --- | --- | --- | --- |
| CX-01 | FIXED | plans.test.ts, seven cases including 28 weekday/frequency combinations | Check partial-week policy and zero history |
| CX-02 | DISPUTED | plans.test.ts, date-only replay and duplicate dates | Decide whether to authorise actual-load records |
| CX-03 | FIXED | workouts.test.ts, expired steps and simultaneous reminders | Verify queue behaviour on device later |
| CX-04 | FIXED for load jumps and time limit only | workouts.test.ts, all 27 timed outings | Qualified coach review still required |
| CX-05 | DISPUTED | racePacePlan.test.ts, flat, climb, descent, heat and missing height | Accept fixed-time semantics or commission an effort model |
| CX-06 | FIXED | stats.test.ts and racePacePlan.test.ts, eligibility and distance limits | Confirm available race evidence, bounds and independent estimates |
| CX-07 | FIXED | stats.test.ts, walks, ties and sparse history | Confirm descriptive wording |
| CX-08 | DISPUTED | stats.test.ts, Monday, Sunday, year change and gaps | Owner to choose streak convention |

## CX-01 and CX-02 — review/plans.ts

Use `generatePlan` and `adaptPlan` together. A short opening receives at most its fraction of the weekly
baseline in easy seconds. The last day before the first full block is rest. A one-day opening therefore has
no workout and the next week uses recent volume. With two runs per week, 14 recent minutes and 2–31 March 2024,
Saturday gets four easy minutes and Sunday is rest. Completing Saturday allows up to 14 minutes next week.
Missing it gives a restart ceiling of 588 seconds. Multiple blank weeks apply the restart reduction only once.
For some missed dates, multiply the baseline by the fraction of opening seconds retained. Compare full blocks
with full blocks. A two-day total is not a seven-day baseline. Growth is capped at 10% and the race is outside
the training budget. The taper applies before race day.

An omitted summary permits the original level default. An explicit zero or less than one second per requested
outing sets `needsBaseline`, with rest and the race marker only. It gives no inference of race readiness.
Very low positive inputs can yield impractically short outings. Review minimum viable durations with a coach.

The completion list still represents dates of fully completed prescriptions. A shorter outing can overstate load
if marked complete. Off-plan efforts are invisible. Do not describe this as actual-load coaching.
CX-02 correctly identifies the limitation. Recording minutes, preferences and perceived effort is a separate
proposal under the owner handoff. See [Premium and goals](PREMIUM-AND-GOALS.md) for the proposed contract and tests.

## CX-03 and CX-04 — review/workouts.ts

Use the revised `nextCue` with cumulative active seconds, metres and its returned workout state.
At most one event survives a tick, in priority order of finish, current step start, countdown and halfway.
Crossed reminders are consumed even when suppressed. No expired start reaches the caller.
A 90-second run followed by 100 metres walking and 60 seconds recovery, sampled at 180 seconds and 360 metres
after origin, produces just the recovery start. Repeating the tick gives silence. A sample past the end gives
only completion. Distance steps have no countdown. Wiring must still honour mute, quiet start and pauses,
cancel queued speech on step changes and persist the returned state even when speech is muted.

### First 5K — replacement draft for coach review

Use `first5K` from this revised module only for evaluation. Repeat each row on three separate days.
Begin with a five-minute gentle walk. Walk between runs only. Finish with a five-minute easy walk.
The last column includes both walks and every break. The final outing ends at 33 minutes 50 seconds.
There is no instruction to keep running until 5 km. The distance is a goal and may take longer than nine weeks.

| Week | Runs per outing | Walk between runs | Weekly running seconds | Weekly total seconds |
| --- | --- | --- | ---: | ---: |
| 1 | 7 × 60 s | 90 s | 1260 | 4680 |
| 2 | 6 × 75 s | 105 s | 1350 | 4725 |
| 3 | 6 × 80 s | 105 s | 1440 | 4815 |
| 4 | 6 × 85 s | 110 s | 1530 | 4980 |
| 5 | 5 × 110 s | 135 s | 1650 | 5070 |
| 6 | 5 × 120 s | 140 s | 1800 | 5280 |
| 7 | 5 × 130 s | 150 s | 1950 | 5550 |
| 8 | 5 × 140 s | 160 s | 2100 | 5820 |
| 9 | 5 × 150 s | 170 s | 2250 | 6090 |

The largest weekly running increase is 9.1% when rounded to one decimal. The 10% check is a design constraint.
It provides no medical validation and does not constrain each individual running interval.
Proposed guidance for review — shorten by dropping a repetition or switching to walking. Repeat a week if needed.
Never combine missed outings. Ask a qualified coach to check the starting exposure, longer intervals at changes
in repetition count, recovery walks, repeat/shortening guidance and whether the name fits a time-limited finish.
No coach sign-off has been obtained.

## CX-05 and CX-06 — review/racePacePlan.ts and review/estimates.ts

`racePacePlan` returns `mode = fixed-before-heat` and identifies the source. A user target and a Riegel estimate
both set a time before heat. A steady 3 km climb of 150 m, flat course and steady 150 m descent all keep a
900-second target. For three successive kilometres climbing 50 m, level and descending 50 m, the splits are
323.39, 295.32 and 281.29 seconds. At 10% heat they are 358.23, 324.35 and 307.42 seconds.
Unrounded splits sum to 900 and 990 respectively. One missing height uses even pace. Keep fractional values
until display. An effort-adjusted mode would change total time for the course and needs a validated terrain
model and separate approval. Do not present a fixed target as a forecast of hill performance.

Both revised entry points require an explicit tracked race, counted or approved speed status, and known elapsed
seconds equal to moving seconds. Unknown evidence fails closed. Walking, easy training, recorded pauses and
stale runs give no estimate. Race context is only a proxy for effort. A casually run race or an unrecorded
pause cannot be detected. Never infer race effort or fill missing elapsed time from moving time.
Use existing private evidence only. Without it, show no estimate or request a manual pace target.

Retain Riegel's exponent 1.06, default 3–42.195 km source range, 90-day inclusive age and speed checks.
The longer distance divided by the shorter must be at most two, configurable down to one. This permits
5 to 10 km and excludes 3 to 21.1 km and even 10 to 21.1 km. This conservative draft bound limits
extrapolation without claiming calibration. Show source date and distance and label the result “Estimate”.
It creates no PB, board entry or badge.

## CX-07 and CX-08 — review/stats.ts

`personalStats` exposes `paceBands` as “Your recorded run paces”. These are historical thirds by whole-run
pace, with ties together and no physiological meaning. Fewer than three runs returns no bands. Show
`runCount` for context. With many equal paces some bands can be empty.

Label `throughCurrentWeek` as “Consecutive active weeks including this week”. It is zero until an outing
is logged in the current Monday–Sunday week in Trinidad and Tobago. Prior weeks still count when an outing
is added before Monday. An empty completed week breaks the sequence. If Nicholas prefers to keep the previous
streak visible until Sunday ends, choose a separate label and approve that alternative before integration.

## Verification by Codex

Node 22.24.0 and pnpm 10.28.0 from the repository root. Every command below exited 0.
The four test packages ran separately because of the earlier default Turbo/Jest logging failure.
The default root test command was not rerun in this revision. No device, speech, database or end-to-end checks.
No independent execution or approval claimed.

```text
$ pnpm --filter @runlime/shared test test/training/review
 Test Files  4 passed (4)
      Tests  16 passed (16)
$ pnpm --filter @runlime/shared test
 Test Files  24 passed (24)
      Tests  218 passed (218)
$ pnpm --filter @runlime/shared typecheck

> @runlime/shared@0.0.0 typecheck /workspace/RunLime/packages/shared
> tsc --noEmit

$ pnpm lint
@runlime/mobile:lint: ✖ 3 problems (0 errors, 3 warnings)
 Tasks:    2 successful, 2 total
Cached:    2 cached, 2 total
$ apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0
Warning: React version was set to "detect" in eslint-plugin-react settings, but the "react" package is not installed. Assuming latest React version for linting.
$ pnpm --filter '!@runlime/mobile' -r test
Scope: 5 of 7 workspace projects
packages/decode-uri-component-shim test$ node --test
packages/shared test$ vitest run
packages/decode-uri-component-shim test: Done
packages/ui-tokens test$ vitest run
packages/ui-tokens test: Done
packages/shared test: Done
$ pnpm --filter @runlime/mobile test --maxWorkers=2
A worker process has failed to exit gracefully and has been force exited. This is likely caused by tests leaking due to improper teardown. Try running with --detectOpenHandles to find leaks. Active timers can also cause this, ensure that .unref() was called on them.

Test Suites: 56 passed, 56 total
Tests:       329 passed, 329 total
Snapshots:   0 total
Time:        21.428 s, estimated 23 s
Ran all test suites.
```

Shared has no lint script. The direct mobile configuration reported no training lint findings.
The detection message is from loading the React configuration at the root. The three existing warnings
are in mobile tests. The mobile worker shutdown warning remains for the builder to investigate.
