Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Integration checklist for Claude Code

Review branch only. Main Reviewer review and Nicholas's explicit approval must precede integration.
No deployment, payment activation, legal publication or Play submission is authorised by this document.

## Before approval

- [x] 14 December 2026. Merged main be8e2ad in 24f55e1, then 9491b9d in 1f444cb. Both clean. The second brought in Maestro checks and the latest report. No Phase 6 behaviour discarded.
- [ ] Check the latest main and migration order again before integration. Repeat the unit and database checks after changes.
- [ ] Resolve the four decisions in [RESPONSE-CX](RESPONSE-CX.md). Obtain qualified review of [First 5K](FIRST-5K.md) and legal review of both L7 drafts.
- [ ] Use the project Node version and locked dependencies. Run the commands in [README](README.md). Confirm the mobile native module resolves and compile a local Android development build on an authorised machine.
- [ ] In a disposable local Supabase stack with pg_cron, apply migrations through 20261214001100, then 1200 access, 1300 live sharing, 1400 notification kinds, 1500 community, 1600 presentation and 1700 organiser tools in timestamp order. Commit the enum migration before using the kinds. Run pnpm db:test including 056_phase7.test.sql. Check existing RLS, audit and account deletion tests too.
- [ ] Verify both new tables deny direct reads and writes, anonymous RPCs fail, and the admin paths require MFA. Confirm no precise fixes enter logs, analytics, exports, public routes or notification payloads. Inspect expiry jobs and storage retention including backups before enabling live sharing.
- [ ] Keep premium.enabled false, no transfer details, no prices on screen and no payment requests. Check each premium.features.* row against the access matrix. In isolated fixtures try hostile switches on protected features. Check offline use and return to pilot defaults.
- [ ] Use the authorised local web test setup to build the site and run pnpm e2e events.spec.ts and the wider pnpm e2e suite. Check organiser isolation, deadline editing, request, admin approval, Featured label and expiry. Exercise cancellation and refund states with fixtures only.

## Device and privacy checks before release

- [ ] Check the 18+ route guard including deep links. Capture light and dark screens, font scaling, spoken labels and lower-cost Android performance. Repeat the existing check-in and swipe-away Maestro flows.
- [ ] Use an upcoming race, a same-day race and a postponed race. Create, revisit, replace and remove a plan. Check TT midnight, missed days, offline history, sign-out and a second account. Check target and estimate splits, missing height, heat, empty stats and a comparable checked-in race.
- [ ] Try all workout types with voice on and off. Check background GPS, locked screen, simultaneous cues, pause, auto-pause, delayed fixes, recovery after process death, stop, save and discard. Verify the player opens without disrupting recording.
- [ ] With separate adult accounts test a chosen follower, a forwarded link, blocked or removed followers, a signed-out viewer and simultaneous re-sharing. Check stop during a pending request, pause, finish, discard, sign-out, connection loss, stale map clearing and physical row deletion after the cron tick. Test background indicators and share-sheet cancellation.
- [ ] Verify ordinary alerts stay free. Test area and distance, opt-out, duplicate deadlines, blocked users, push delivery and inbox navigation. Verify private profiles and hidden or unearned badges. Confirm personal runs never affect workplace standings, club totals or awards.
- [ ] Follow [PLAY-HEALTH](PLAY-HEALTH.md) on Android 14+ and an unsupported phone. Check denial, revocation, duplicate sources and missing samples. Confirm no health uploads. Verify local deletion on closing the screen.
- [ ] Record findings and re-test fixes. Only after both approvals may Claude Code integrate and handle the authorised APK and device checks.
