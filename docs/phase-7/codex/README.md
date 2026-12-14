Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 7 · Version 2 hand-back · 14 December 2026

Branch `codex/phase-7-logic`. Independent review only. Main Reviewer review and Nicholas's approval are pending.
[Integration checklist and main sync log](INTEGRATION.md) · [Independent review response](RESPONSE-CX.md) ·
[First 5K](FIRST-5K.md) · [Premium and goals assessment](PREMIUM-AND-GOALS.md) · [Health declaration](PLAY-HEALTH.md).

## Feature map

Mobile routes live in apps/mobile/app/(app), components and libraries in apps/mobile/src.
Migration numbers below complete the prefix 2026121400 under supabase/migrations.
The shared package exports @runlime/shared/training through src/training/index.ts.
Use the review variants for the four modules. Their boundary and replay tests live in packages/shared/test/training/review.

| Feature | Build and entry points | Data, setting and verification |
| --- | --- | --- |
| 1 · Calendar plans | review/plans.ts, race-training.tsx, planStore.ts. Dated 5, 10 or 21.1 km plans, partial weeks, taper and missed-date replay. | Device secure storage per account until removal or sign-out. plans.test.ts. |
| 2 · Guided sessions | review/workouts.ts, training.tsx, guided.ts, tracker.ts and voiceCoach.ts. Intervals, tempo and nine weeks of three timed outings. | Active recording state, existing audio preferences. workouts.test.ts, VoiceCoach.test.ts and Phase7.test.tsx. |
| 3 · Pace | review/racePacePlan.ts and RaceDetailView → race-training. Fixed pre-heat target or comparable tracked race. | User enters extra percentage from the heat guide. Calendar routes lack height, so splits display the even-pace fallback. racePacePlan.test.ts. |
| 4 · Personal stats | review/stats.ts, review/estimates.ts and advanced.tsx. Trends, historical pace thirds, year totals, strict weekly streak and estimates. | trainingHistory.ts and runSync.ts read own available history, up to 500 remote runs. stats.test.ts and Phase7.test.tsx. |
| 5 · Access | training/access.ts, Feature.tsx, entitlements.ts, premium and settings routes, website EventTools. | 1200 phase7_access, access.test.ts and 056. No billing. See pilot rules below. |
| 6 · App wiring | Home menu → Training, calendar race → preparation, run.tsx → guided progress. | Phase7, RunTracker, StopRun and LockScreenStats suites. Hardware checks pending. |
| 7 · Live position | LiveSharing.tsx, livePosition.ts, live.tsx, tracker and session cleanup. Signed-in selected followers only. | 1300 live_sharing. live.max_contacts 5, live.max_minutes 240, live.interval_seconds 12, live.stale_seconds 45. Phase7 and 056. |
| 8 · Alerts | smart-alerts.tsx and EventTools.tsx. Area AND distance on publication and at registration closing. | 1400 notification_kinds and 1500 phase7_community. Both preferences off by default, smart.deadline_hours 48. Existing inbox and push delivery, cron every 15 minutes. 056 and events.spec.ts. |
| 9 · Watch | health.tsx, watch.ts and modules/runlime-health. Android 14+ foreground exercise, distance and heart-rate reads only. | 1500 health.lookback_days 14 and health.band_edges [100,120,140,160]. Phase7 tests exact-session duplicates and sample counts. Native compilation pending. |
| 10 · Personalisation | FinisherCard.tsx, ProfileStyle.tsx, profile and person routes. Card designs, palette themes and one earned badge. | 1600 presentation. Profile visibility and badge hiding apply. FinisherCard, Phase7 and 056. |
| 11 · Community and website | ClubTools.tsx, club/[id], apps/web/src/components/events/EventTools.tsx in admin and organiser editors, calendar/RaceList.tsx. | 1500 club.announcement_minutes 60, club.announcement_length 400, existing clubs.leaderboard_min_members. 1700 organiser_tools, featured.duration_days 7 and featured.transfer_instructions empty. Phase7, 056 and events.spec.ts. |
| 12 · Music | Music.tsx on the run screen. Choose a player each time. | Deep links only. Phase7 tests app choice. Installed player handling needs device checks. |
| 13 · L7 | docs/legal/drafts/phase-7/PRIVACY.md and TERMS.md. | Unpublished. Check the proposed text against deletion timing, permissions, transfers and final product decisions before publication. |

## Pilot, privacy and limits

Keep `premium.enabled` false. All candidates are accessible, including those labelled
“Premium (free during the pilot)”. Each `premium.features.<id>` row takes free or premium.
First 5K, Featured and music default to free. The access tests exercise all candidate IDs and hostile settings
on permanently free features. Safety and live sharing, basic tracking, basic voice, lock-screen stats, basic race alerts,
boards, badges, privacy, deletion and download stay free. The existing Premium screen is dormant.
History, analysis, unlimited reminders, GPX and sponsor-free keys reserve future decisions. No existing free service is curtailed.

The service stores one live fix per runner. The link alone grants no access. Stopping removes the local sender
and requests server deletion. Offline, the last fix can remain readable until stale. Expired rows are unreadable and
scheduled for removal every minute. Verify physical deletion, logging and backups locally. Both new tables use RLS
with no direct client grants or permissive policies. Authenticated functions check the caller. Test 056 covers denial and permitted calls.

Watch results stay in screen memory. Heart-rate bands count readings from the same source, without inferring exertion.
Only race_activity supplies competitive race totals. Club summaries require enough opted-in racers. Workplace standings reuse
the existing team board by total or per member. Organisers see RSVP, check-in and race aggregates. A Featured request
needs admin approval. The pilot amount is zero. A future paid listing would require separate approval, website bank transfer
instructions and manual confirmation. Existing pricing.organiser_featured_ttd and payments.cancel_refund_after_live_percent
apply to that dormant path. One order per event. No money moves through this code.

Riegel estimates use recorded seconds × (target distance / source distance)^1.06. Require a synced race and check-in,
equal moving and elapsed time, counted or approved speed, 3–42.195 km, at most 90 days old, distance ratio at most two
and at least 155 seconds/km for source and prediction. These filters cannot establish maximum effort.
Offline history may be incomplete. Today's dated plan starts a single timed run. Multi-step examples are selected separately.

## Questions for Nicholas

1. Should a short run credit a whole planned session, or should linked durations and moved sessions be specified?
2. Is a timed walk-run progression towards 5 km the intended First 5K outcome, subject to coach review?
3. Should hills redistribute a fixed target, or is a separate effort model wanted?
4. Should an unfinished current week have a grace period? The displayed streak currently requires activity this week.

## Verification on the review branch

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
