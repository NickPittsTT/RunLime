Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Integration checklist for Claude Code

Review branch only. Main Reviewer review and Nicholas's explicit approval must precede integration.
No deployment, payment activation, legal publication or Play submission is authorised by this document.

## Review 005 · activation remains blocked

- [ ] Independent reviewer to replay all 20 open items on the new SHA. See [review response](RESPONSE-CX.md). Recheck uncertain past slots, two simulated devices, pending writes and withdrawal. Keep the HomeScreen failure and all reruns in the record.
- [ ] Apply 20261219000200_phase7_club_ranges.sql after 20261219000100_phase7_privacy.sql. Run the full local database suite including 058 and 059 with existing roles and pg_cron. Check compatibility with prior clients, opt-outs, high thresholds, missing distances, repeated observations and exact totals on other surfaces.
- [ ] Review the [updated examples](COACH-REVIEW.md) with the certified trainer. Confirm safe bounds, day-to-day rest, week rollover and suitability independently. Require clinician advice where appropriate. Certified lawyer reviews every policy and any new optional choice. Nothing published.
- [ ] No live Coach provider, route or activation. Require Main Reviewer scope for CX-24, a verified owner-bound history source and cross-device schedule coordination. Test real offline and delayed changes after authorisation. No measurements, health reuse or paid restrictions.
- [ ] Verify both phone platforms and actual native integration before sign-off. Only Claude Code integrates after approval.

## Mandatory privacy gate

- [x] Submitted [static assessment](PRIVACY-REVIEW.md), [inventory](DATA-INVENTORY.md) and [local test evidence](README.md) for independent review. No legal or implementation changes.
- [ ] Main Reviewer and Nicholas to scope inherited fixes PR1–5, decide tracker data minimisation, sharing defaults and retention. Keep Feature 15 activation and new sensitive processing on hold.
- [ ] Verify PR1–8 using the assessment matrix. Attach isolated database, API, storage, web, Android and signed iOS evidence, including offline withdrawal, session change, export, file deletion and restore. Resolve residual gaps and obtain independent re-review.
- [ ] Confirm processor terms, transfer locations, privacy contact, rights and incident drill. Reconcile actual notices and store declarations with counsel. Obtain separate professional review of participation wording. No blanket waiver.
- [ ] Record independent CX dispositions, Main Reviewer review and Nicholas's explicit approval before integration. Keep pilot access free and privacy sign-off pending.

## Personal Coach scope boundary

- [x] Recorded [Feature 15 feasibility](PERSONAL-COACH.md) and repeated the existing Phase 7 verification in README. The later owner directive permits the [staged review component](COACH-REVIEW.md).
- [ ] Refer tracker-derived calorie fields and the local versus server export boundary to the privacy reviewer. Check the inherited Android-only device label in runSync.ts against an actual iOS upload using authorised fixtures.
- [ ] Review [CX-REVIEW-004 response](RESPONSE-CX.md) and run all existing database tests plus 058 after applying 20261219000100_phase7_privacy.sql followed by 20261219000200_phase7_club_ranges.sql. Verify contributor floor and ranges with different roles, the web events spec and unaffected free Featured controls.
- [ ] Require matching Android and Apple native modules for readWorkouts. Confirm basic viewing never requests or reads heart rate. Verify revoked access, queued step disconnects and live expiry on devices.
- [ ] Keep CoachReview outside navigation. Require trainer sign-off on habits-draft-2, First 5K and race plans, certified lawyer review of every legal policy, Main Reviewer scope review, resolved isolation, coverage and privacy gates, independent verification and explicit owner approval before activation.
- [ ] No body data, health reuse or additional permissions. Check race conflicts, app switcher, account changes, interrupted fetches, incomplete outboxes and TT boundaries on both platforms. Keep all pilot features free.

## 19 December owner decisions

- [x] Checked main 9491b9d and branch 047a639 before development. Main was already included. No migration, new permission, billing logic or dependency added in this update.
- [x] Implemented the four confirmed product choices. Review the [evidence and dispositions](RESPONSE-CX.md) and [test output](README.md). The independent reviewer owns CX-STATUS.
- [ ] On Android and iPhone create a plan, launch a timed session, pause, stop early and save. Reopen it and check actual moving seconds. Test discard, recovery, saving as a walk, missed days, offline sync, linking a moved run, unlinking, deletion, replacement and sign-out. Ensure a run cannot occupy two slots or create a second target and that steps never count.
- [ ] Check the shortened and repeated First 5K cues, mute and locked screen. Obtain qualified coach review before release.
- [ ] Compare a real authorised route with and without height. Verify time source and distance, heat percentage, cumulative rounding and identical pre-heat finish over different gradients.
- [ ] Keep a streak through Sunday 23:59 TT, then cross Monday midnight with and without activity. Test a device abroad, app resume and duplicate sync. Recheck the 18 December platform and privacy gates below.

## 18 December update

- [x] Checked both remotes twice. main 9491b9d is an ancestor of 0ca6a19. No merge or conflict resolution needed.
- [x] Prepared the [platform matrix](PARITY.md), [responses by finding](RESPONSE-CX.md), new native source, legal drafts and regression cases. Independent verification is pending.
- [ ] Read the 18 December directives on chatgpt/owner-week-2026-12-14. Review the exact submitted SHA. Check all 17 open items, including owner decisions and platform blockers.
- [ ] Obtain separate approval before enabling HealthKit capability, signing or account configuration. Verify the read string, signed entitlement and permission scope against PLAY-HEALTH. Keep the Android pilot schedule unless Nicholas changes it.
- [ ] Test Daily steps without starting GPS. Check zero, missing and partial totals, goals, TT midnight, Monday and leap dates, duplicate phone/watch sources, no network, regrant, foreground refresh, kill and restart, sign-out, deletion and a second account. Inspect network, telemetry, logs, storage, backups and OS previews. Compare both providers with platform totals before marking parity.
- [ ] Run the platform-specific checklist on real phones, including the inherited iPhone lock-screen limitation, silent mode and foreground location. Check Safari and Android web controls. Report unresolved differences for owner acceptance.

## Before approval

- [x] 14 December 2026. Merged main be8e2ad in 24f55e1, then 9491b9d in 1f444cb. Both clean. The second brought in Maestro checks and the latest report. No Phase 6 behaviour discarded.
- [ ] Check the latest main and migration order again before integration. Repeat the unit and database checks after changes.
- [ ] Independently verify the four decisions in [RESPONSE-CX](RESPONSE-CX.md). Obtain qualified review of [First 5K](FIRST-5K.md) and legal review of both L7 drafts.
- [ ] Use the project Node version and locked dependencies. Run the commands in [README](README.md). Confirm the mobile native module resolves and compile a local Android development build on an authorised machine.
- [ ] In a disposable local Supabase stack with pg_cron, apply migrations through 20261214001100, then 1200 access, 1300 live sharing, 1400 notification kinds, 1500 community, 1600 presentation and 1700 organiser tools, followed by 20261218000100_phase7_review.sql. Check steps.history_days=30 and steps.refresh_seconds=300. Commit the enum migration before using the kinds. Run pnpm db:test including 056_phase7.test.sql and 057_phase7_review.test.sql. Check existing RLS, audit and account deletion tests too.
- [ ] Verify both new tables deny direct reads and writes, anonymous RPCs fail, and the admin paths require MFA. Confirm no precise fixes enter logs, analytics, exports, public routes or notification payloads. Inspect expiry jobs and storage retention including backups before enabling live sharing.
- [ ] Keep premium.enabled false, no transfer details, no prices on screen and no payment requests. Check each premium.features.* row against the access matrix. In isolated fixtures try hostile switches on protected features. Check offline use and return to pilot defaults.
- [ ] Use the authorised local web test setup to build the site and run pnpm e2e events.spec.ts and the wider pnpm e2e suite. Check organiser isolation, deadline editing, request, admin approval, Featured label and expiry. Check cancellation, renewal, rejection of paid actions and duplicate requests using fixtures.

## Device and privacy checks before release

- [ ] Check the 18+ route guard including deep links. Capture light and dark screens, font scaling, spoken labels and lower-cost Android performance. Repeat the existing check-in and swipe-away Maestro flows.
- [ ] Use an upcoming race, a same-day race and a postponed race. Create, revisit, replace and remove a plan. Check TT midnight, missed days, offline history, sign-out and a second account. Check target and estimate splits, missing height, heat, empty stats and a comparable checked-in race.
- [ ] Try all workout types with voice on and off. Check background GPS, locked screen, simultaneous cues, pause, auto-pause, delayed fixes, recovery after process death, stop, save and discard. Verify the player opens without disrupting recording.
- [ ] With separate adult accounts test a chosen follower, a forwarded link, blocked or removed followers, a signed-out viewer and simultaneous re-sharing. Check stop during a pending request, pause, finish, discard, sign-out, connection loss, stale map clearing and physical row deletion after the cron tick. Test background indicators and share-sheet cancellation.
- [ ] Verify ordinary alerts stay free. Test area and distance, opt-out, duplicate deadlines, blocked users, push delivery and inbox navigation. Verify private profiles and hidden or unearned badges. Confirm personal runs never affect workplace standings, club totals or awards.
- [ ] Follow [PLAY-HEALTH](PLAY-HEALTH.md) on Android 14+, an authorised HealthKit iPhone and unsupported phones. Check denial, revocation, duplicate sources and missing samples. Confirm no health uploads. Verify local deletion on closing the screen.
- [ ] Record findings and re-test fixes. Only after both approvals may Claude Code integrate and handle the authorised APK and device checks.
