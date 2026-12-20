Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# 19 December · Submission for independent re-review

## Review 005 follow-up · baseline 68759675ae90b7d19c015c4cb6a37878ca2f9956

The independent register has 20 open findings. No reviewer dispositions changed here. This section supersedes earlier implementation details. [Trainer and legal checks](COACH-REVIEW.md) remain pending.

| CX | Submitted evidence | Remaining authority or test |
|---|---|---|
| 02 | Shared review/plans.ts now uses the full uncertainty flag when describing unlinked past slots. Conflicts or incomplete evidence show unknown, while a confirmed empty period can show missed. Shared replay and PlanLink UI tests cover the distinction. | Independent replay, account isolation and device evidence. |
| 30, 24 | coachSource.ts requires verified full-window coverage and a stable owner revision in addition to exact counts. CoachReview.tsx watches local race changes and a simulated second device, cancels pending requests and discards stale results. Synthetic tests cover a deletion, late revision, another race and pending sync. Manual preview does not request history. | No real cross-device provider. Main Reviewer to scope owner-bound storage, reliable coverage and coordinated race priority. Require independent tests of actual two-device and offline behaviour. |
| 31, 04 | habits-draft-2 restricts synthetic inputs to the example range and protects Sunday to Monday rest even after moves or conflicting activity. Both the previous and new trainer fixtures are available in Git. | Certified trainer to review bounds, recovery, mixed activity and First 5K. Clinical review where needed. No activation. |
| 25, 10 | Additive club_snapshot migration returns lower bounds for ranges after checking participation and distance contributors. ClubTools rejects exact legacy responses and resets on club change. SQL 059 adds role, threshold, event, combined totals and withdrawal examples. | Database tests not executed. Main Reviewer to reconcile exact inherited leaderboard and RSVP outputs, comparison over time and small-group disclosure. Range changes can still reveal information. |
| 27, 11, 14, 16 | Steps.test.tsx proves a queued mock write cannot restore a removed goal. Earlier optional heart access and stale location guards remain. | Native grant, live position, expiry, provider overlap and hardware verification remain pending. |
| 21, 22, 23, 26, 28, 29 | Unpublished legal drafts updated. No inherited tracker, acceptance, deletion, privileged authority or analytics changes. | Main Reviewer to assign inherited remediation and prove actual rights, role and processor controls. Certified lawyer to review every legal policy. |
| 09, 18, 20 | No billing, new course data or feature gates. | Future commercial authority and verified course provenance need separate owner decisions. |

## Review 004 follow-up · baseline 0c7e636

The independent status register lists 18 open findings. No closure claimed. Earlier dated sections below are historical. The owner now authorises staged Coach development under review, with activation withheld. See [trainer pack](COACH-REVIEW.md) and [privacy evidence](PRIVACY-REVIEW.md).

| CX | Change or remaining decision | Owner and evidence still needed |
|---|---|---|
| 02 | Race replay marks invalid, conflicting, overlapping and review/excluded evidence uncertain to withhold growth. Review and excluded rows receive no credit. The mobile adapter flags rejected or ambiguous history. Existing calendar, links and timed programme remain. | Independent reviewer to replay actual-load fixtures and interrupted account switches. The unowned outbox still blocks assurance. |
| 04 | First 5K and Coach rules are separate. | Certified trainer to review both, then device cue tests. |
| 09, 20 | Free pilot unchanged. No paid grants, reconciliation, transfers or billing activated. | Owner to scope future authority, invalidation, reconciliation and lifecycle testing separately. |
| 10 | Add migration 20261219000100 and suite 058 after 057. | Database reviewer to execute all migrations, policies, jobs and pgTAP in isolation. |
| 11 | livePosition rejects stale, invalid and future-skewed fixes on device and rechecks expiry after awaiting identity. Phase7 tests cover offline close, late response and different account. | Device and database reviewers to prove offline expiry, revocation, recipient screen clearing and physical purge. |
| 14, 16 | Separate basic and heart-inclusive workout actions on both platforms, retained temporary view with overlap treatment. | Owner to confirm overlap policy. Verify signed HealthKit capability, supported Android provider, sample counts and real device parity. |
| 18 | No verified course height source supplied. | Owner to supply an authorised course and provenance for comparison. |
| 21 | Draft privacy and terms updated only. | Certified lawyer to review every policy, platform declarations and lifecycle evidence. |
| 22, 23, 24 | Coach omits body information, avoids the local outbox and uses one account-bound, abortable history query per explicit choice. No new pilot entry point. | Main Reviewer to scope inherited tracker grants and derived uploads, consent version enforcement, session-bound outbox, exports and cleanup. Require two-account, failure, recovery and deletion tests before activation. |
| 25 | Event insights suppress each cell below five distinct accounts or the higher configured club minimum. Remaining values use five-wide bands. Club snapshot floor cannot drop below five. SQL 058 covers lone large party and threshold, web events spec checks withheld cells. | Main Reviewer to review threshold, existing public RSVP counts, profile totals, default race links, difference attacks and role tests. Bucketing provides no guarantee of anonymity. |
| 26, 28 | No expansion of service roles or deletion authority. | Main Reviewer to commission trusted removal, chat and object reconciliation, restore exercise, recent authentication, privileged role/MFA matrix and key management evidence. |
| 27 | No heart request or samples for basic workout viewing. New native method prevents fallback to older bundled readers. Step goal saves invalidate obsolete refreshes and cannot restore UI state after disconnect. | Native reviewers to race revocation against pending reads and writes, verify empty results and monitor storage, networking and telemetry. |
| 29 | No Coach route, usage event, push or logging. | Owner and Main Reviewer to approve usage defaults and review inherited alerts, map traffic, logs, opt-out and processor retention using synthetic markers. |

## Earlier submission

Baseline 047a63939d37c1f5a3354bb4ada2dba046da71f2. The decisions in docs/chatgpt-week/phase-7-owner-decisions-2026-12-19.md resolve the four product questions. FIXED identifies an implementation submitted for verification. All 17 findings remain on the independent register pending reviewer action. No coach, platform, legal, database or integration approval is implied.

| Finding | Disposition and evidence | Independent checks |
| --- | --- | --- |
| CX-02 | **FIXED**. Shared review/plans.ts replays TT-dated, validated moving seconds. planStore and tracker attach a saved run ID to a versioned, account-specific slot. Manual link and unlink support moved outings. Shared review/plans.test.ts covers partial and missing durations, duplicate and overlapping records, changed days, sparse history, weekly limits, taper and excess off-plan load. PlanLink.test.tsx and StopRun.test.ts cover start, save, correction, account separation and replacement. | Replay the worked cases in README on both devices. Verify offline sync, deletion, interrupted saves and a moved run that spans TT midnight. Assess conservative overlap and restart choices. |
| CX-04 | **FIXED** for the requested product behaviour. The original timed progression remains. Shorten removes one run and adjacent walk, keeping both five-minute walks. Repeat and skip never queue catch-up outings. review/workouts.test.ts checks all 27 variants. Phase7.test.tsx exercises shortening, restoring and repeating. | Qualified coaching review and recorded device cue checks remain open. No guaranteed 5 km finish or safety validation. |
| CX-05 | **FIXED** for fixed-target pacing. The split engine exposes the pre-heat time. The review wrapper records source evidence and differences between rounded cumulative times. review/racePacePlan.test.ts checks climbs, descents, missing heights, fractional heat, final partial km and totals. PlanLink.test.tsx checks visible target and fallback. | Compare a permitted real course with known heights. No verified real elevation data was available. Effort-based forecasts remain outside this phase. |
| CX-08 | **FIXED**. The streak scan ignores only the unfinished empty TT week. A qualifying run or walk includes it immediately. review/stats.test.ts covers duplicate outings, Sunday and Monday TT midnight, New Year, leap day, future and rejected outings, gaps and empty history. | Verify local midnight refresh and resume on Android and iPhone with device zones other than TT. |

The following dated submissions preserve the audit history. The four decisions above supersede earlier disputed positions. CX-09 to CX-21 still need independent disposition.

# Historical response · 18 December

Baseline 0ca6a19. Read against CX-REVIEW-003 and CX-STATUS on chatgpt/owner-week-2026-12-14.
These are submissions for verification. The independent register is unchanged. CX-01, 03, 06 and 07 remain static closures only. Feature 14 has separate acceptance checks in [PARITY](PARITY.md).

| ID | Change or disposition | Evidence still required |
| --- | --- | --- |
| CX-02 | Kept dated adherence and explicit warning. The input supplies dates and cannot measure actual completed load. | Owner and Main Reviewer to specify actual duration, linkage and rescheduling before changing this contract. |
| CX-04 | The bounded timed schedule and all 27 outings remain in FIRST-5K. The app promises no fixed final distance. | Qualified coach and owner review of outcome and name. |
| CX-05 | Pace remains fixed before heat. Both target sources explain redistribution, with an explicit elevation fallback. | Accept this model or specify effort modelling. |
| CX-08 | Current Monday–Sunday TT week starts at zero until an outing. Wording and boundary tests retained. | Owner decision on grace period. |
| CX-09 | Removed the client active grant entirely. Its lifetime is zero. Feature uses public policy at mount and resume. Private settings are filtered before caching. Missing policy defaults to pilot access. Once enabled, missing candidates default closed. Protected IDs always open. No subscriber grants exist on either platform. | access.test.ts exercises missing keys, revocation and protected IDs. Offline public flags can be stale and local controls cannot enforce purchases. Before any paid release require verified user-bound, expiring server grants, cache invalidation and restore tests. |
| CX-10 | Added 057_phase7_review.test.sql for ACLs, role restrictions, blocking, expiry job, account deletion, recipient eligibility, push claims, duplicate requests and MFA. | Local Supabase unavailable. Execute the full baseline and 056/057 against a fresh disposable stack. No security sign-off. |
| CX-11 | livePosition serialises opens, invalidates pending starts, binds fixes to the current account and link, and checks late completions. Explicit stop reports failed confirmation. Local stop never waits for the network. Viewer clears on background. | Phase7 tests pending open, competing start, account change and late fix. Verify 057, device termination, offline stop, cron, backup retention and no location logging. |
| CX-12 | RaceMap follows changed coordinates with jumpTo. Pause and resume following let a viewer pan without rebuilding the map. | LiveMap tests a mocked mounted camera. Check gestures on both devices. |
| CX-13 | 20261218000100 evaluates recipient_feature for each matching account. No scheduler or publisher grant. Basic alerts unchanged. | 057 uses a transaction-only two-recipient fixture, publication and two deadline calls. Verify delivery, settings changes and push routing. |
| CX-14 | Health Connect and HealthKit local adapters are discoverable. Separate optional permission paths and mocked checks. | Native compilation and all hardware acceptance tests blocked. See PARITY. |
| CX-15 | Descriptive bands, reading counts, positive integer samples and strictly increasing integer edges. No personalised interpretation. | Phase7 tests boundaries and malformed values. Check native reading quality and rounding. |
| CX-16 | View-only. Each import rebuilds summaries. Longest workout wins overlaps, then sample count and distance. Adjacent workouts remain separate. This can suppress genuine overlapping outings. No durable merge or awards. | Accept temporary viewing and overlap policy or specify durable private provenance and deletion. Compare late sync on real sources. |
| CX-17 | Plan selection now constructs timed warm-up, run and cool-down for tempo, and alternating run/recovery blocks for intervals. Total duration preserved. Easy and long use the planned timer. | Phase7 mapping and existing coach tests. Review timing and cues with coach and on device. |
| CX-18 | raceDetailSchema preserves a complete supplied third coordinate in metres separately from map pairs. Race preparation passes it into the existing splitter. Partial profiles give even pace with a visible explanation. | RaceAndSuggest fixture and shared hill, heat and rounding tests. Current editor supplies pairs. Verify real authorised course data and provenance before claiming hill support. |
| CX-19 | Featured RPCs and website allow only free placements. Independent of consumer flags and recipient status. No activation path or payment instructions. Verified organisation members, accepted event editors and MFA admins use existing can_edit_event. Approval requires MFA admin. | Execute 057 and browser tests. Any fee activation requires a separately authorised change. |
| CX-20 | One current free order per event. Locked request rejects duplicates. Cancel or expire, then renew with a fresh reference and approval. Existing audit trigger records state transitions. No transfer actions accepted. | For unexpected funds, freeze the request. A finance reviewer must match bank reference, amount, time and payer to an order and flag duplicates or unmatched receipts. A second authorised reviewer must approve return to the verified source and record bank evidence and reconciliation. This is a proposed manual policy only. No paid launch until cancellation, refund deadlines, access and audit retention are approved and tested. |
| CX-21 | Updated unpublished drafts for viewport disclosure, backup uncertainty, provider overlap, device storage, optional access and zero-fee orders. | Verify inventory and retention in the deployed architecture before any publication. Counsel and Nicholas must approve. |

# Historical response to CX-REVIEW-002 and CX-STATUS · 14 December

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
