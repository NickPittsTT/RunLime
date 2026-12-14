Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Phase 7 training logic

Review branch `codex/phase-7-logic` starts at `phase-6` commit `c1ef269eee014313ff69405368962e880ffa3270`.
All four modules are private training tools under `packages/shared/src/training/` with matching Vitest suites.
Nothing is connected to the app. No package changes, storage, randomness or external calls.
Pass dates as YYYY-MM-DD in Trinidad and Tobago or ISO timestamps with an offset.
The calendar converts instants to America/Port_of_Spain before counting days.

## Behaviour and limits

1. **Plans.** `generatePlan` counts back from race day in seven-day blocks. The first may be partial.
   The race takes one running slot. Training load uses seconds and excludes the race itself.
   With no positive recent weekly minutes, start at 18 minutes per outing for beginners or 28 for intermediate runners.
   The weekly ceiling is 35, 45 or 60 minutes per outing for 5, 10 or 21.1 km respectively.
   Longer outings have 1.5 times the ordinary weight. Intermediate plans alternate intervals and tempo.
   Growth defaults to 8% per full week, capped at 10%, with half the previous volume in the last week.
   Under 21 days, `raceReady` means easy outings only before the race. The default horizon is 730 days.
   Call `adaptPlan(original, completedDates, today)` with the original schedule each time.
   A completion means the prescribed duration was done. Partial records and unscheduled outings are outside this model.
   A missed full week restarts at 70% of budget once per gap. A partial opening week sets no baseline.
   Reduced sessions become easy. Past targets stay visible and missed outings never move to another day.
2. **Workouts.** See [First 5K](FIRST-5K.md) for the original 27 outings. Interval and tempo examples are also included.
   Start with a zero tick. Feed the returned workout into `nextCue` with cumulative active seconds and metres.
   The engine interpolates between readings and rejects backwards movement and jumps above the tracker speed limit.
   A long gap can cross several starts. Speak only current cues, dropping stale starts and combining simultaneous events.
   Halfway uses the step's own unit. Only timed steps longer than 30 seconds get a countdown.
   Distance steps have no reliable time remaining. The engine has no calendar or week boundaries.
3. **Race pace.** Give `racePacePlan` a target in seconds or one eligible tracked run and today's date.
   Course length comes from great-circle segments. Elevation is in metres. Missing even one height sets
   `evenSplits` and uses even pace throughout. The final part kilometre is proportional.
   Weight spare time above the speed floor by segment length and grade, adding 4% per percentage point uphill
   and subtracting 2% downhill, bounded at +30% and −15%. This heuristic redistributes time within the target.
   Heat increases the total using the existing heat guide's band midpoint or a supplied percentage.
   Retain fractional seconds until display. Sparse points, GPS noise and unmeasured bends can affect estimates.
4. **Personal stats.** `personalStats` uses Monday weeks and calendar months, with empty periods and absolute changes
   from the previous period. The current period can be incomplete. A blank current week gives a zero current streak.
   Year totals and streaks include walks. Pace zones divide all observed run averages into thirds, keeping ties together.
   A single run can fill only one zone. Invalid records fail validation. Future, rejected and impossibly fast records are skipped.
   Slow positive paces are allowed. No race credit, rankings or badges arise from any of these calculations.

### Prediction method

Peter Riegel's distance–time power law gives T₂ = T₁ × (D₂ / D₁)^1.06.
Use moving seconds for tracked runs marked counted or approved, 3,000 through 42,195 metres,
at most 90 local days old, including today. The default fastest allowed pace is 155 seconds/km
for both source and estimate. Settings can override these limits. The fastest eligible estimate
for each distance wins. No eligible run gives a null estimate. These estimates assume comparable effort.
An easy outing, a pause or a large distance change can make them unreliable. They never award a tracked PB.

## Claude Code integration checklist

- After Main Reviewer review and Nicholas's approval, add shared exports, package entry points and app adapters.
  Validate saved plans and workout state on read. Pass in owner settings for load, horizon, speed, heat bands and prediction limits.
  Move remaining draft programme constants to settings where configurable.
- Link the calendar race picker to a plan and dated sessions. Add completion matching and missed-session previews.
  Add workout selection, progress and pause/resume screens. Reuse voice coach 6.28, including quiet start,
  mute, pause, auto-pause, one message at a time and catch-up on reopening.
- Supply course points, elevation and the existing heat card. Show even-pace and heat flags beside cumulative splits.
  Add private trends, zones, estimates with source dates and year summaries. Accept only the signed-in runner's data.
- Add private persistence, owner-only RLS, export and deletion, migrations, pgTAP tests, device and end-to-end tests,
  and light and dark screenshots. Keep race-only board and badge logic untouched.
- Follow 2026-12-13-08. Give each candidate a server-enforced `premium.features.<id>` setting of `free` or `premium`.
  Keep `premium.enabled` off during the pilot. Everything stays free with the label “Premium (free during the pilot)”
  for candidates. Show no prices. Keep billing at planning stage and add no credentials or product IDs.
  Enforce and test permanent free access for leaderboards, badges, basic tracking, safety including live sharing,
  privacy, data download, lock-screen stats and basic race alerts.

## Questions for Nicholas

- Approve the nine-week programme and final 5 km outing, or offer a timed alternative for runners without GPS?
- Should partial completions count by actual minutes? This needs more data than a completion date.
- Keep the current-week streak strict, or carry last week's streak until Sunday ends?
- Are the draft load, heat and prediction defaults suitable for the pilot? Should race pace estimates use only comparable distances?

## Verification

Tested code commit `751ef11704a1d577d4cb419b4290eb726e5158b5` with pnpm 10.28.0.
The final shared checks used Node 22.24.0 per .nvmrc. Commands ran at the repository root.
Copied output below includes 25 new tests across four files.

```text
$ pnpm --filter @runlime/shared test

> @runlime/shared@0.0.0 test /workspace/RunLime/packages/shared
> vitest run


 RUN  v4.1.12 /workspace/RunLime/packages/shared


 Test Files  20 passed (20)
      Tests  202 passed (202)
   Start at  10:43:02
   Duration  6.71s (transform 870ms, setup 0ms, import 2.07s, tests 1.10s, environment 5ms)


$ pnpm --filter @runlime/shared typecheck
> @runlime/shared@0.0.0 typecheck /workspace/RunLime/packages/shared
> tsc --noEmit

$ pnpm lint
@runlime/mobile:lint: ✖ 3 problems (0 errors, 3 warnings)
 Tasks:    2 successful, 2 total
Cached:    2 cached, 2 total
$ apps/mobile/node_modules/.bin/eslint --config apps/mobile/eslint.config.js packages/shared/src/training packages/shared/test/training --max-warnings 0
Warning: React version was set to "detect" in eslint-plugin-react settings, but the "react" package is not installed. Assuming latest React version for linting.
```

All four commands exited 0. Shared has no lint script. The root task covers web and mobile.
The three existing mobile warnings are in CompleteProfile.test.tsx and http.test.ts.
The direct check covered every new TypeScript file and reported no lint findings.
The React detection message comes from loading the mobile configuration at the root.

### Wider workspace tests

The default `pnpm test` runs (including the final retry) on Node 24 and Node 22 returned exit 1. All 329 mobile assertions passed,
but Jest reported three late ExpoModulesCoreJSLogger messages after tests finished.
The following two commands covered all four test packages and both exited 0.
Jest warned about a worker needing forced shutdown. No tests were skipped or changed to handle this.

```text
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
Time:        25.16 s, estimated 29 s
Ran all test suites.
```

No database, end-to-end, device, speech playback or live service checks were run.

The remote phase-6 branch advanced to 2d01307 during the work. This review branch retains
the tip at creation. Check later Phase 6 changes for compatibility at integration.
