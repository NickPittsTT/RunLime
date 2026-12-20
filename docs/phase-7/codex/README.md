Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 7 · Version 2 and owner decisions · 19 December 2026

Branch `codex/phase-7-logic`. Independent review only. Main Reviewer review and Nicholas's approval are pending.
[Integration checklist and main sync log](INTEGRATION.md) · [Independent review response](RESPONSE-CX.md) ·
[First 5K](FIRST-5K.md) · [Premium and goals assessment](PREMIUM-AND-GOALS.md) · [Health declaration](PLAY-HEALTH.md).

## Review 005 · habits-draft-2

Starting SHA 68759675ae90b7d19c015c4cb6a37878ca2f9956. Two remote checks confirmed main 9491b9dfa48884142a9338573acf5a1ec6397d84 already included, 12 ahead and 0 behind. No merge needed. This section supersedes the earlier submissions below. [Independent response](RESPONSE-CX.md) covers the current 20 open items.

- [Trainer examples and sign-off](COACH-REVIEW.md) and [platform matrix](PARITY.md) cover synthetic evaluation only. Shared coach.ts restricts the review inputs to the existing example range and protects Sunday to Monday rest. CoachReview.tsx binds rest confirmation to the TT week. coachSource.ts requires owner, revision and coverage evidence independent of row counts. planStore.ts signals local changes. Test fixtures simulate a second device. No production provider, enrolment or activation. No measurement, step, calorie or health import reuse.
- Shared review/plans.ts uses uncertain coverage for past unlinked slots. PlanLink and shared tests distinguish unknown from missed. Steps exercises disconnect while a goal write is pending.
- ClubTools now uses ranges and withholds stale or legacy summaries. Apply 20261219000200_phase7_club_ranges.sql after 20261219000100. It replaces club_snapshot only, with no new settings or tables. Test 059 checks club, team and event thresholds and withdrawal. Exact inherited boards, public totals, account isolation and comparison risks remain under review.
- [Integration checklist](INTEGRATION.md) retains independent, Main Reviewer and Nicholas approval gates. Certified trainer assessment and certified lawyer review of every policy remain required. Only unpublished drafts changed. All pilot access stays free. No new dependencies, permissions, builds or services.

### Verification from repository root

| Exact command | Result |
|---|---|
| `pnpm --filter @runlime/mobile exec jest --runInBand CoachReview PlanLink` | Exit 0, initial 17 tests across two suites. Later additions included in the full run. |
| `pnpm --filter @runlime/shared test` | Exit 0, 248 tests in 27 files. |
| `pnpm --filter @runlime/mobile exec jest --runInBand Phase7 Steps` | Exit 0, 22 tests across two suites. |
| `pnpm test --force --concurrency=1` | Exit 0, four uncached tasks. 663 passed including 397 mobile in 67 suites, 248 shared, 17 UI tokens and 1 shim. React act warnings remain. |
| `pnpm --filter @runlime/shared typecheck` | Exit 0. |
| `apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0` | Exit 0, React version detection advisory only. |
| `pnpm typecheck --force` | Exit 0 twice, four uncached tasks each. |
| `pnpm lint --force` | Exit 0, both uncached tasks, three existing mobile warnings in CompleteProfile.test.tsx and http.test.ts. |
| `pnpm --filter @runlime/mobile exec jest --runInBand --verbose HomeScreen.test.tsx` | Exit 0, 16 passed in 24.971 s. Menu case 3.123 s, opens a race 0.431 s. |
| `pnpm db:test` | Exit 1, Supabase CLI missing. No migration or pgTAP assertions executed. |
| `pnpm e2e --list` | Exit 0, 45 tests discovered in 23 files. No browser assertions. |

The earlier concurrent HomeScreen failure is preserved below. This serial suite passed HomeScreen in 19.943 seconds, with unchanged assertions and timeouts. The menu case mocks Date.now and restores it only at the end. A timeout could affect the following case. The cause of the earlier failure is unconfirmed. Reproduce under load before release. No web BUILD_ID, adb, Xcode or Maestro. No device or infrastructure verification. Review mocks cannot establish real multi-device consistency.

## Feature 15 and review 004 · staged submission

Branch baseline 0c7e636b206d76590b091c609951c8e693679e93. Two remote checks found main 9491b9dfa48884142a9338573acf5a1ec6397d84 already included, 11 ahead and 0 behind. No main merge required. No PR or release. The later 19 December directive supersedes the development deferral in the earlier hand-backs below. The independent register has 18 open findings. [Updated dispositions and assigned checks](RESPONSE-CX.md) cover them all without claiming closure.

- [Certified trainer review pack](COACH-REVIEW.md) includes versioned examples and the approval checklist. Shared training/coach.ts and its index export implement habits-draft-1. apps/mobile/src/components/CoachReview.tsx is a private in-memory component outside Expo routing. coachSource.ts minimises the explicit one-preview query, planStore.ts gives current local race plans priority. No measurement or device health inputs. No new backend, storage, dependency, billing or feature switch for Coach. No pilot or production activation.
- Shared review/plans.ts and mobile trainingHistory.ts flag uncertain history. Mobile livePosition.ts checks late fixes. Steps guards pending saves. health.tsx, healthReader.ts and both RunLimeHealthModule implementations separate basic workouts from optional heart rate. Recheck matching binaries before use.
- New 20261219000100_phase7_privacy.sql changes event_tools and club_snapshot only. No new table or setting. Reuses clubs.leaderboard_min_members with a floor of five. EventTools.tsx shows ranges. See 058_phase7_privacy.test.sql and e2e/web/events.spec.ts. Existing public aggregate paths still need separate assessment.
- [Parity](PARITY.md), [health worksheet](PLAY-HEALTH.md), [privacy draft](../../legal/drafts/phase-7/PRIVACY.md) and [terms draft](../../legal/drafts/phase-7/TERMS.md) updated. Certified lawyer review of every policy remains pending. No published terms changed. Keep free pilot access and race-only competition. See [integration gates](INTEGRATION.md).

### Commands and results from repository root

| Exact command | Result |
|---|---|
| `pnpm --filter @runlime/mobile exec jest --runInBand CoachReview HealthReader Steps PlanLink` | Exit 0, initial focused run 18 tests in four suites. Later cases included in the full run. |
| `pnpm test --force` | First run exit 1 during concurrent checks. HomeScreen menu and cleanup timed out, then the race test encountered an unmounted screen. Mobile 385 passed, two failed. All other packages passed. |
| `pnpm test --force --concurrency=1` | Exit 0, four uncached tasks. All 651 passed. Mobile 387 in 67 suites, shared 246 in 27 files, UI tokens 17 and shim 1. React act warnings. No changes to HomeScreen or timeouts. |
| `pnpm --filter @runlime/shared typecheck` | Exit 0. |
| `apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0` | Exit 0, React version detection advisory only. |
| `pnpm typecheck --force` | Exit 0 twice, four uncached tasks each. |
| `pnpm lint --force` | Exit 0, both uncached tasks. Three inherited mobile test warnings, CompleteProfile.test.tsx:29 and http.test.ts:62,64. |
| `pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform android` | Exit 0, RunLimeHealthModule discovered. |
| `pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform apple` | Exit 0, RunLimeHealth discovered. |
| `pnpm db:test` | Exit 1, Supabase CLI missing. No database assertions ran. |
| `pnpm e2e --list` | Exit 0, 45 tests in 23 files discovered only. |

No web BUILD_ID or authorised build. No adb, Maestro or Xcode. OS mocks and autolinking cannot establish native compilation, permission behaviour or device parity. No live data, external processor, signed binary, migration execution, browser assertion, screenshot or restore exercise. The inherited tracker, registration, outbox, deletion and privileged controls still require Main Reviewer coordination.

## Privacy review hand-back

[Assessment and participation acknowledgment](PRIVACY-REVIEW.md) · [Field and transfer inventory](DATA-INVENTORY.md) · [Integration gates](INTEGRATION.md)

For independent and Main Reviewer review. Documentation only. Assessed 11d155c635840327cd176b2a332cd1ea7fbc2b3a. Remote main 9491b9dfa48884142a9338573acf5a1ec6397d84 already included, 10 ahead and 0 behind at review start and recheck. No merge needed. Hold pilot sign-off.

| Command from repository root | Result on assessed code |
|---|---|
| `pnpm test --force` | Exit 0. Four uncached tasks, 630 passed. Mobile 376 in 66 suites, shared 236 in 26 files, UI tokens 17 and shim 1. React act and delayed Jest shutdown warnings. |
| `pnpm --filter @runlime/shared typecheck` | Exit 0. |
| `apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0` | Exit 0. React version detection advisory, no lint findings. |
| `pnpm typecheck --force` | Exit 0. Four uncached tasks passed. |
| `pnpm lint --force` | Exit 0. Both uncached tasks passed. Three existing mobile test warnings in CompleteProfile.test.tsx:29 and http.test.ts:62,64. |
| `pnpm db:test` | Exit 1. Supabase CLI absent. No database assertions ran. |
| `pnpm e2e --list` | Exit 0. Discovered 45 tests in 23 files. No browser assertions ran. |

Existing synthetic tests include RunTracker, SignOut, CompleteProfile, PilotNotice, Phase7 and PlanLink. These do not verify every privacy requirement. No web build available, no adb, Maestro or Xcode tooling, no device, actual processor, backup, live role or store tests. No build or external changes authorised. The open checks in the assessment remain required.

## Historical Feature 15 assessment before authorisation

[Personal Coach proposal](PERSONAL-COACH.md) covers goal-based activity, optional measurements, safeguards, platform tests and decisions for professional review. At this earlier stage no Feature 15 implementation or collection was authorised.

The documentation-only follow-up rechecked 0330f1e against main 9491b9d. No merge required. The following results verify the existing Phase 7 code. The original proposal predated this staged implementation.

| Command | Follow-up result |
| --- | --- |
| pnpm test --force | Exit 0, 4 uncached tasks. 376 mobile, 236 shared, 17 UI tokens and 1 shim passed. 630 total. |
| pnpm typecheck --force | Exit 0, 4 uncached tasks passed. |
| pnpm --filter @runlime/shared typecheck | Exit 0. |
| pnpm lint --force | Exit 0, 2 uncached tasks. Three existing warnings, no errors. |
| apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0 | Exit 0, React version detection notice. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform android | Exit 0, tt.runlime.health.RunLimeHealthModule discovered. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform apple | Exit 0, RunLimeHealth discovered. |
| pnpm db:test | Exit 1. Supabase CLI unavailable. No database assertions ran. |
| pnpm e2e events.spec.ts --list | Exit 0. Two tests discovered. No production BUILD_ID. Browser assertions remain blocked. |

Native verification still requires the Android and Apple tooling and devices listed in PARITY. No independent finding closed by this follow-up.

## Daily activity

Open Training → Daily steps and goal. No race or recording is required. Choose a positive whole number and grant read access separately from watch workouts. The screen reads platform aggregates by TT day. Weekly groups start on Monday. Missing days are unknown, zero requires a real aggregate, progress stops at 100% and partial periods are marked. A failed refresh drops the old display. The time shown is the last local check. The app cannot determine when a watch last synced.

The window defaults to 30 days, including today. Longer history would need separate permission review. Refresh runs on opening the connected screen, returning to it, TT midnight and by default every five minutes while visible. Neither a background service nor GPS provides steps. No estimated distance, reminders, badge, telemetry, coaching or server history. OS source priority and overlapping phone/watch totals need hardware comparison. Apple conceals read denial. A missing result is never converted to zero.

Only the account-scoped goal and connection choice use SecureStore. The summaries stay in memory. Disconnect clears the local choice and goal. Sign-out and account deletion request cleanup. OS permission revocation remains a separate device action. See PLAY-HEALTH for read types and the unsigned iOS capability blocker.

## Feature map

Mobile routes live in apps/mobile/app/(app), components and libraries in apps/mobile/src.
Four-digit migration suffixes complete 2026121400 under supabase/migrations. The additive 20261218000100_phase7_review.sql updates access, alert and Featured RPCs and adds two public step settings. No health data table.
The shared package exports @runlime/shared/training through src/training/index.ts.
Use the review variants for the four modules. Their boundary and replay tests live in packages/shared/test/training/review.

| Feature | Build and entry points | Data, setting and verification |
| --- | --- | --- |
| 1 · Calendar plans | review/plans.ts, race-training.tsx, planStore.ts. Dated 5, 10 or 21.1 km plans, partial weeks, taper and replay from actual recorded running time. | Device secure storage per account until removal or sign-out. plans.test.ts. |
| 2 · Guided sessions | review/workouts.ts, training.tsx, guided.ts, tracker.ts and voiceCoach.ts. Intervals, tempo and nine weeks of three timed outings. | Active recording state, existing audio preferences. workouts.test.ts, VoiceCoach.test.ts and Phase7.test.tsx. |
| 3 · Pace | review/racePacePlan.ts and RaceDetailView → race-training. Fixed pre-heat target or comparable tracked race. | User enters extra percentage from the heat guide. Complete supplied heights are honoured. Existing two-coordinate routes use even pace. racePacePlan.test.ts. |
| 4 · Personal stats | review/stats.ts, review/estimates.ts and advanced.tsx. Trends, historical pace thirds, year totals, TT weekly streak with Sunday grace and estimates. | trainingHistory.ts and runSync.ts read own available history, up to 500 remote runs. stats.test.ts and Phase7.test.tsx. |
| 5 · Access | training/access.ts, Feature.tsx, entitlements.ts, premium and settings routes, website EventTools. | 1200 phase7_access, access.test.ts and 056. No billing. See pilot rules below. |
| 6 · App wiring | Home menu → Training, calendar race → preparation, run.tsx → guided progress. | Phase7, RunTracker, StopRun and LockScreenStats suites. Hardware checks pending. |
| 7 · Live position | LiveSharing.tsx, livePosition.ts, live.tsx, tracker and session cleanup. Signed-in selected followers only. | 1300 live_sharing. live.max_contacts 5, live.max_minutes 240, live.interval_seconds 12, live.stale_seconds 45. Phase7 and 056. |
| 8 · Alerts | smart-alerts.tsx and EventTools.tsx. Area AND distance on publication and at registration closing. | 1400 notification_kinds and 1500 phase7_community. Both preferences off by default, smart.deadline_hours 48. Existing inbox and push delivery, cron every 15 minutes. 056 and events.spec.ts. |
| 9 · Watch | health.tsx, watch.ts and modules/runlime-health. Android 14+ and iOS HealthKit adapters for foreground exercise, distance and heart-rate reads. | 1500 health.lookback_days 14 and health.band_edges [100,120,140,160]. Phase7 tests overlapping sessions and sample counts. Native compilation pending. |
| 10 · Personalisation | FinisherCard.tsx, ProfileStyle.tsx, profile and person routes. Card designs, palette themes and one earned badge. | 1600 presentation. Profile visibility and badge hiding apply. FinisherCard, Phase7 and 056. |
| 11 · Community and website | ClubTools.tsx, club/[id], apps/web/src/components/events/EventTools.tsx in admin and organiser editors, calendar/RaceList.tsx. | 1500 club.announcement_minutes 60, club.announcement_length 400, existing clubs.leaderboard_min_members. 1700 organiser_tools, featured.duration_days 7 and featured.transfer_instructions empty. Phase7, 056 and events.spec.ts. |
| 12 · Music | Music.tsx on the run screen. Choose a player each time. | Deep links only. Phase7 tests app choice. Installed player handling needs device checks. |
| 13 · L7 | docs/legal/drafts/phase-7/PRIVACY.md and TERMS.md. | Unpublished. Check the proposed text against deletion timing, permissions, transfers and final product decisions before publication. |
| 14 · Daily activity | steps.tsx, healthReader.ts, stepPrefs.ts, local Kotlin and Swift modules and shared training/steps.ts. | steps.history_days 30 and steps.refresh_seconds 300. steps.test.ts, Steps and HealthReader. Platform totals unverified. |

## Pilot, privacy and limits

Keep `premium.enabled` false. All candidates are accessible, including those labelled
“Premium (free during the pilot)”. Each `premium.features.<id>` row takes free or premium.
First 5K, Featured and music default to free. The access tests exercise all candidate IDs and hostile settings
on permanently free features. Safety and live sharing, basic tracking, basic voice, lock-screen stats, basic race alerts,
boards, badges, privacy, deletion, download, basic steps, goal and step history stay free. The existing Premium screen is dormant.
History, analysis, unlimited reminders, GPX and sponsor-free keys reserve future decisions. No existing free service is curtailed.

The service stores one live fix per runner. The link alone grants no access. Stopping removes the local sender
and requests server deletion. Offline, the last fix can remain readable until stale. Expired rows are unreadable and
scheduled for removal every minute. Verify physical deletion, logging and backups locally. Both new tables use RLS
with no direct client grants or permissive policies. Authenticated functions check the caller. Test 056 covers denial and permitted calls.

Watch results stay in screen memory. Heart-rate bands count readings from the same source, without inferring exertion.
Only race_activity supplies competitive race totals. Club summaries require enough opted-in racers. Workplace standings reuse
the existing team board by total or per member. Organisers see RSVP, check-in and race aggregates. A Featured request
needs admin approval. The pilot amount is always zero. No consumer setting can activate a business charge. Cancel a request or live placement, then submit again for approval. Expired placements can be renewed. There is no payment flow. See CX-19/20 for the proposed review process.

Riegel estimates use recorded seconds × (target distance / source distance)^1.06. Require a synced race and check-in,
equal moving and elapsed time, counted or approved speed, 3–42.195 km, at most 90 days old, distance ratio at most two
and at least 155 seconds/km for source and prediction. These filters cannot establish maximum effort.
Offline history may be incomplete. Tempo and interval dates have timed steps within the planned duration. Easy and long dates use a single timer.

## Confirmed decisions · 19 December

The owner accepted CX-02, CX-04, CX-05 and CX-08 in docs/chatgpt-week/phase-7-owner-decisions-2026-12-19.md on chatgpt/owner-week-2026-12-14. The four product choices are settled. Independent review and the other release gates remain open.

### Recorded duration and changed dates

From a race plan, start today's session and save it as a run. The active recording carries the local plan key, revision and original slot date. Saving links its ID. Selecting a different workout, discarding or saving as a walk does not link a run. For a moved outing choose **Link saved run** against the original slot. Unlink to correct a mistake. The app recalculates on return from the tracker, foreground and TT midnight. A failed link save can be corrected manually. A replaced plan rejects links for its previous revision. Older saved inputs open with no links and require manual matching.

- A slot can have one run and a run can occupy one slot within a plan. Multiple plans independently account for the same personal running history. References live with the plan in device secure storage. There is no upload of links. Removing a plan, replacing it or signing out clears its links. Removing a run removes its load when history refreshes. A dangling link shows unknown until unlinked.
- Eligible input is a saved RunLime run from the plan's start date up to the day before the race, through today. Use the recorded TT start day even across midnight. The plan groups dates into its existing race-aligned blocks. The streak uses separate Monday–Sunday weeks. Only validated moving seconds count. Elapsed time checks plausibility and never supplies missing moving time. Positive distance, valid timestamps, elapsed and moving time bounds and the existing 155 seconds/km speed floor apply. Rejected records, walks, imported summaries, daily steps and the race itself do not feed running load.
- Exact IDs count once. Conflicting measurements for one ID are withheld. For overlapping intervals take the earliest start, breaking ties by ID, and omit later overlaps. This can undercount distinct recordings. Unlinked runs consume their actual block's budget once, without marking a slot complete. A moved run consumes time only on the recorded day. It removes the original target from pending sessions. The app offers no second start on a day with an observed run.
- A linked run below its replayed target is partial. A past slot without a link is missed if history is available. Missing linked records or duration give unknown and zero credited seconds. Offline or truncated history can undercount. Unconfirmed past slots then show unknown. The existing history query covers at most 500 remote runs plus pending local runs. Replays can change with late sync. These are duration comparisons, independent of effort or physiological load.
- Actual time plus the remaining projected slots determines the next ceiling. Projected time is never reported as recorded. Extra running reduces remaining targets proportionally when needed. No recovery of missed minutes by extending another outing. Growth is capped at the original schedule and defaults to 8% on full blocks, with no growth on incomplete evidence. The shortened opening uses baseline-normalised exposure. A blank block applies the existing 70% restart once across consecutive blank blocks. The final taper defaults to half. No new catch-up dates.

Verification example from review/plans.test.ts uses a 14-minute baseline. A 100-second partial outing and one missed outing produce at most 108 seconds of targets in the next block. A run of 480 seconds linked to a 504-second Thursday target remains partial when recorded the following Monday. Its 480 seconds count in Monday's block only. A separate 504-second early run completes the target without an extra start.

### Programme, pace and streak

First 5K remains a timed progression. Repeat a week or remove the last run and its preceding walk without changing the opening and closing walks. Qualified coach review and device cue testing are pending.

Race preparation shows the entered target or the source race date, distance and moving time. Elevation reallocates the pre-heat total. Heat can change that total. The displayed split times are differences between rounded cumulative timestamps, including the last partial kilometre. A route without complete heights displays even pace. Only synthetic profiles were available. Verify real permitted course provenance before release. No effort-based prediction was added.

The latest consecutive completed active weeks remain visible through Sunday TT. The first qualifying run or walk adds the current week once. Only an empty completed week breaks the streak. Longest streak counts active weeks only.

## Verification for 19 December

Node 22.24.0 and pnpm 10.28.0. Two remote checks confirmed main 9491b9d was already included and the review branch started at 047a639. No merge required. No new native dependency, permission, server field or migration. The commands below are from the 19 December update. Earlier logs are retained by date.

All three uncached commands exited 0. **630 unit tests passed.** Selected output follows.

```text
pnpm test --force
decode-uri-component:test: # pass 1
@runlime/ui-tokens:test:       Tests  17 passed (17)
@runlime/shared:test:       Tests  236 passed (236)
@runlime/mobile:test: Test Suites: 66 passed, 66 total
@runlime/mobile:test: Tests:       376 passed, 376 total
 Tasks:    4 successful, 4 total
Cached:    0 cached, 4 total

pnpm typecheck --force
 Tasks:    4 successful, 4 total
Cached:    0 cached, 4 total

pnpm lint --force
@runlime/mobile:lint: ✖ 3 problems (0 errors, 3 warnings)
 Tasks:    2 successful, 2 total
Cached:    0 cached, 2 total

```

Three existing lint warnings remain in CompleteProfile.test.tsx and http.test.ts. React act and delayed Jest shutdown warnings remain in the wider suite.

| Additional command | Result |
| --- | --- |
| pnpm --filter @runlime/shared test | Exit 0. 236 tests in 26 files. An earlier assertion wrongly expected 480 seconds to complete 504 seconds. Corrected the fixture expectation to partial and added a separate complete early move. |
| pnpm --filter @runlime/shared typecheck | Exit 0, tsc --noEmit. |
| apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0 | Exit 0. Root React version detection warning. No findings. |
| pnpm --filter @runlime/mobile test --runInBand PlanLink.test.tsx Phase7.test.tsx StopRun.test.ts | Exit 0. 33 passed in three suites. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform android | Exit 0. tt.runlime.health.RunLimeHealthModule discovered. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform apple | Exit 0. RunLimeHealth pod discovered. |
| adb devices | Exit 127. No adb. |
| xcodebuild -version | Exit 127. No Xcode. |
| xcrun simctl list devices | Exit 127. No xcrun. |
| maestro --version | Exit 127. No Maestro. |
| pnpm db:test | Exit 1. supabase: not found. No pgTAP execution. |
| pnpm e2e events.spec.ts --list | Exit 0. Two desktop tests found. |
| pnpm e2e events.spec.ts | Exit 1 before assertions. The local server retry confirmed a missing production build in .next. No new build or configuration. |

An earlier focused and full run passed the assertions but exited 1 after the new save test inherited a deliberately hanging location-service mock. The test now resolves its own mock and awaits background cleanup. The original hanging-service test remains in place. No tests were skipped. The remaining device, real-course, coach, database, browser, legal and approval checks are in [INTEGRATION](INTEGRATION.md). Native discovery and simulated mobile interactions cannot establish parity on hardware.

## Verification for 18 December

Node 22.24.0, pnpm 10.28.0. Fresh remote checks before work and hand-back found main at 9491b9d already included. No merge required. The only new migration follows 1700. Platform probes and focused test commands are in [PARITY](PARITY.md).

Final unit total **613 passed**. These commands exited 0. Selected output follows.

```text
pnpm test --force
decode-uri-component:test: # pass 1
@runlime/ui-tokens:test:       Tests  17 passed (17)
@runlime/shared:test:       Tests  225 passed (225)
@runlime/mobile:test: Test Suites: 65 passed, 65 total
@runlime/mobile:test: Tests:       370 passed, 370 total
 Tasks:    4 successful, 4 total
Cached:    0 cached, 4 total

pnpm typecheck --force
 Tasks:    4 successful, 4 total
Cached:    0 cached, 4 total

pnpm lint --force
@runlime/mobile:lint: ✖ 3 problems (0 errors, 3 warnings)
 Tasks:    2 successful, 2 total
Cached:    0 cached, 2 total

pnpm --filter @runlime/shared test
 Test Files  26 passed (26)
      Tests  225 passed (225)

pnpm --filter @runlime/shared typecheck
> tsc --noEmit

apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0
Warning: React version was set to "detect" in eslint-plugin-react settings, but the "react" package is not installed. Assuming latest React version for linting.
```

An initial lint failure for an unnamed test camera was fixed and all gates rerun. Three existing lint warnings in CompleteProfile and http tests, React act warnings and delayed Jest shutdown remain. No test disabled.

- `pnpm db:test` exited 1 with `sh: 1: supabase: not found`. Docker reported no local images or running containers. No migrations or pgTAP assertions ran.
- `pnpm e2e events.spec.ts --list` exited 0, two desktop tests in one file. `pnpm e2e events.spec.ts` exited 1 before assertions. The retry with local server binding confirmed “Could not find a production build in the '.next' directory.” No web build, configuration or credentials added.
- Android and Apple autolinking passed. Neither native implementation has been compiled, signed or verified on hardware. No pilot readiness claim.

## Historical verification for 14 December

Node 22.24.0 and pnpm 10.28.0. Selected output from the final root commands follows. All exited 0.

```text
pnpm test
@runlime/shared:test:  Test Files  25 passed (25)
@runlime/shared:test:       Tests  221 passed (221)
@runlime/ui-tokens:test:       Tests  17 passed (17)
decode-uri-component:test: ℹ pass 1
@runlime/mobile:test: Test Suites: 62 passed, 62 total
@runlime/mobile:test: Tests:       358 passed, 358 total
 Tasks:    4 successful, 4 total

pnpm typecheck
 Tasks:    4 successful, 4 total

pnpm lint
@runlime/mobile:lint: ✖ 3 problems (0 errors, 3 warnings)
 Tasks:    2 successful, 2 total

apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0
Warning: React version was set to "detect" in eslint-plugin-react settings, but the "react" package is not installed. Assuming latest React version for linting.

pnpm --filter @runlime/mobile test --runInBand Phase7.test.tsx
Test Suites: 1 passed, 1 total
Tests:       9 passed, 9 total
```

597 unit tests. Turbo reused three test tasks. Previous standalone commands passed with
`pnpm --filter @runlime/shared test` (221), `pnpm --filter @runlime/ui-tokens test` (17),
`pnpm --filter decode-uri-component test` (1) and `pnpm --filter @runlime/mobile test --maxWorkers=2`
(356 before two more screen tests, worker shutdown warning). The first combined run exited 1 after assertions
because Expo lazily loaded fetch during Jest teardown. jest.setup.js now resolves that getter during setup.
The final run still reported React act warnings and delayed Jest shutdown. No test was disabled.
Mobile lint warnings are in CompleteProfile.test.tsx and http.test.ts. Shared has no package lint script.
`pnpm --filter @runlime/shared typecheck`, `pnpm --filter @runlime/mobile typecheck` and
`pnpm --filter @runlime/web typecheck` passed.

| Additional command | Result and remaining work |
| --- | --- |
| pnpm db:test | Exit 1, supabase: not found. No local pgTAP execution. Run the whole suite including supabase/tests/056_phase7.test.sql. |
| pnpm e2e events.spec.ts --list | Two tests discovered. |
| pnpm e2e events.spec.ts | Exit 1 before assertions. Playwright could not start the production web server without a build. |
| pnpm --filter @runlime/web build | Exit 1. The retry compiled but page data needed NEXT_PUBLIC_SUPABASE_URL. No environment changes made. |
| pnpm --filter @runlime/mobile exec expo-modules-autolinking resolve --platform android | Resolved tt.runlime.health.RunLimeHealthModule. No Android SDK or device here. Kotlin, Maestro, native permissions, live GPS, screenshots and audio verification outstanding. |

No release recommendation until the outstanding checks and reviews are complete.
