Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# RunLime | Phase 7 final-scope audit

**DRAFT for Nicholas, Main Reviewer, certified trainer and Trinidad and Tobago counsel.** For internal review. No release, legal or clinical approval. No feature proposals.

**Recommendation — hold wider pilot participation and public release.** Keep evaluation to controlled internal checks with synthetic data until the priority findings below are remedied and independently retested. Do not rely on the emergency screen for assistance during testing. No incident, unauthorised disclosure or injury was established.

## Scope and evidence

Reviewed [main at f081a73](https://github.com/NickPittsTT/RunLime/tree/f081a73a7ade888392406fcafc1335325c13216d). The separately compared integration tip 48603b9 was ten commits ahead, differing in documentation, screenshots and test tooling. This report concerns the code on main. An ancestor relationship confirms inclusion of the earlier logic branch. It does not establish launch approval, signing, policy versions, migration state or operation on a phone.

I traced high-impact paths across the 15 features, related emergency and weather flows, inherited account and privacy logic, web, shared rules, Android and iOS source, SQL migrations, tests and policy sources. This is a risk-based code audit, not a guarantee that every line, binary, dependency or configuration is defect-free. I used no production data. Tests used an isolated archive. I made no repository changes.

**Reading the findings.** P1 means fix or demonstrate a verified control before outside participants use the affected path. P2 means resolve before sign-off. A reproduced result uses synthetic data against the named code. A source finding follows the implementation without claiming a device observation. A verification gap means evidence is still needed. IDs FA refer to this review. CX refers to the earlier independent reviews.

Paths below use M for `apps/mobile`, A for `apps/mobile/app/(app)`, T for `packages/shared/src/training`, W for `apps/web/src`, S for `supabase/migrations` and L for `docs/legal`. SQL numbers identify migration filenames.

## P1 | Training and emergency safety

### FA-01 · A report of pain can leave the race plan active

**Reproduced for an event-only plan.** A synthetic saved outing recorded pain on 4 January 2027. The event stage remained active. Themed progression was reviewed in source. M/src/lib/coachStore.ts 296–302, 323–355, 386–403. A/event-plan.tsx 98–106, 149–162, 204–206. M/src/components/Journey.tsx 98–121. L/drafts/phase-7/TERMS.md 29–31.

A pain response pauses the goal state when it exists. The race plan checks its own cancellation field instead. An event can exist without a goal state. The themed view can display a pain warning while still offering start and advance. This conflicts with the promise that Coach pauses the plan. A caveat alone also permits entry to event setup without the goal questionnaire.

**Close when** a trainer-approved pause covers every applicable plan path and survives relaunch, switching plans and race rescheduling. Check an event-only account, a goal plus event and a themed programme, after a GPS outing and a timer. Only an explicit appropriate resume should restore guidance. Confirm when readiness screening is required.

### FA-02 · A planned recovery walk gives a running instruction

**Reproduced.** T/eventPlan.ts 225–235 and 261–285. T/coachRules.ts 484. A/event-plan.tsx 121–124. A/run.tsx 499.

In a grid of 100 plans, 380 recovery sessions produced a middle step of type `easy`, labelled “Easy run” and mapped to “Ease off. Run easy.” The tracker separately chooses walking. This is a conflict in generated instructions. Physical audio was not played.

**Close when** every recovery workout remains a walk in history, display, speech and haptics, including after pause and resume. Test all distances, both platforms and muted mode.

### FA-03 · Training days and minutes exceed the choices shown

**Reproduced.** T/eventPlan.ts 112–128, 164–223. A/event-plan.tsx 63–89, 157. T test `packages/shared/test/training/eventPlan.test.ts` checks the weekly budget, which can differ from the sum.

For 4 January to 20 June 2027, five distances × five abilities × 3–6 days, 75 of 100 first weeks had more session dates than the selected days. A beginner 5 km plan for three days showed 75 minutes but scheduled 26 + 20 strength + 26 + 23 across four dates. At six days, the same 75-minute figure yielded 98 minutes even excluding strength. Twelve first weeks exceeded the budget by over 10% excluding strength. These are synthetic counts, not population rates. The 10% comparison is a diagnostic, not a medical threshold.

**Close when** selected availability has one clear meaning, the sum of prescribed time matches the displayed basis and actual sessions respect reviewed growth, lighter weeks and rest. Repeat the grid with short lead time, midweek starts, tune-ups, low recent activity and changed race dates. Confirm advanced marathon pair eligibility with the trainer. Eight paired sessions appeared in this grid, not in the original themed outlines.

### FA-04 · Emergency messages can describe an old or mismatched position as current

**Source.** M/src/lib/emergency.ts 81–124. A/emergency.tsx 24–29, 79–92, 120. packages/shared/src/location/index.ts 100–109. Android EmergencyActivity.kt 216–249.

The app initially accepts a fix up to ten minutes old. A new coordinate can arrive while the previous address lookup is pending. The old answer can then label the new point. The screen shows a time and accuracy, but the outgoing message says “this is where I am” without them. With no new fix the position can age further.

**Close when** each address is bound to the matching fix, superseded replies are ignored, and a stale position is clearly identified with time and uncertainty in both display and message. Check delayed GPS, movement during lookup, offline use and lock-screen return with simulated positions only.

### FA-05 · Stopping live sharing offline can leave the last position readable

**Source.** M/src/lib/livePosition.ts 19–24, 55–63, 76–101. M/src/components/LiveSharing.tsx 34–48. M/src/lib/tracker.ts 454, 471, 527. S/20261221000100 25–42.

Local state is cleared before server closure is confirmed. A failed close has no durable retry here. Manual stop can warn about unconfirmed closure, while end-of-run calls discard the result. The server intentionally keeps an authorised follower's last fix readable through gaps until expiry. The L7 draft describes up to four hours. Also, after awaiting the signal check, the send path can restore an old share via the fallback to its earlier snapshot. That race needs a controlled concurrency test.

**Close when** local transmission stops immediately, pending closure is visible and retried for the right account, and an older continuation cannot restart it. Test stop, end, sign-out and expiry during signal loss with synthetic runner and follower sessions. Preserve the intended gap behaviour while a share is actually active.

### FA-06 · Emergency sharing and ordinary live links have different audiences

**Source.** M/src/lib/emergency.ts 130–149. A/emergency.tsx 53–60, 108–120. packages/shared/src/location/index.ts 100–109. L/privacy-policy.md 50, 66. L/drafts/phase-7/PRIVACY.md 13–17, 75–79.

The emergency action selects up to the configured follower limit, prioritising previous contacts, before showing names. The combined message includes a readable position and Google Maps URL when a fix exists. Anyone receiving the message can read that snapshot even though the live link checks follower eligibility. Dismissing the emergency share sheet leaves sharing on. The base policy denies precise sharing and the L7 link statement omits this exception.

**Close when** recipient selection, independent snapshot disclosure, cancellation and expiry are explained consistently at the decision point. Reconcile the intended one-tap behaviour with safety and legal review. Verify zero, one and over-limit followers, existing shares, cancellation, blocked contacts and forwarded messages without sending real coordinates.

## P1 | Consent, privacy and retention

### FA-07 · The legal version accepted can differ from the current document

**Source.** W/app/complete-profile/page.tsx 18–30 and CompleteProfileForm.tsx 35–75. S/20261030000200 112–146. M/app/complete-profile.tsx 39–62, 117–145. S/20261221000400 20–55.

Web falls back to the literal “unpublished” when legal rows are unavailable. The signup function checks non-empty versions, without matching the current published text. Mobile blocks missing base versions, a useful difference. Activity notice settings can be absent, and activity acceptance is a second operation. Web ignores the returned error and mobile suppresses rejection. The separate activity RPC does check the version when called.

**Close when** legal and required notice versions are verified against displayed, current text and an interrupted second write cannot be mistaken for completed acceptance. Cover missing settings, version change while reading, network loss and retry on both surfaces. Counsel must decide whether separate optional health permissions and purposes need separate consents.

### FA-08 · A previous account can suppress the next person's notice

**Source.** M/src/lib/pilot.ts 22–50 and activityNotice.ts 15–47. M/src/state/session.tsx 85–104. A/index.tsx around 121. L/drafts/phase-6/pilot-notice.md 1–3.

Both helpers remember a single process-wide Boolean, including after a response saying no notice is needed. Production account changes do not reset those flags. Error and offline paths return no requirement. A home screen prompt does not prove each account accepted before participating.

**Close when** account, version and revocation determine eligibility. Test two adults on one phone without restarting, notice changes, expired sessions, direct routes and first use offline. Preserve access to emergency help and basic offline safety. Agree the permitted offline scope with counsel.

### FA-09 · Shared-device cleanup differs by how a session ends

**Source.** M/src/state/session.tsx 85–104 vs 123–149. M/src/lib/runPrefs.ts 1–31, coachStore.ts 16, 106–124. A/coach.tsx 475–479. L/drafts/phase-7/PRIVACY.md 63.

Explicit sign-out attempts to remove Coach, plans and tracker preferences. A direct account transition clears a smaller set. Tracker kg uses a device-wide AsyncStorage key. Account-specific Coach keys help isolate reads but do not fulfil the promise of removal. Coach deletion resets the screen before the asynchronous erase succeeds. Pending runs now have owner-bound upload handling, a real improvement over earlier evidence.

**Close when** every transition removes or isolates the old account's sensitive state, confirms deletion or shows a retry, and keeps only the intended owner-bound offline queue. Check sign-out failure, expiry, account switch, reinstall, local deletion and deletion from another device.

### FA-10 · Step sampling can outlive the user's choice

**Source.** A/steps.tsx 147–168, 183–188. M/src/lib/stepPrefs.ts 27–34. M/modules/runlime-health/android/src/main/java/tt/runlime/health/RunLimeHealthModule.kt 183–196.

The Android connect path starts periodic sampling before saving preferences and before its final stale-operation check. Failed saving or a delayed permission response can leave work scheduled without a matching visible state. The off path suppresses native stop failure and may still announce success. The native owner and work name are shared by the installation.

**Close when** stale operations cannot start work, partial setup rolls back, and stop verifies both work and readings before claiming success. Test permission interruption, account changes, failed persistence, reboot and Redmi battery restrictions. Separately verify Health Connect and Apple Health revocation.

### FA-11 · Leaving a challenge can leave participation visible

**Source.** A/journey.tsx 31–55, 93–112. S/20261221001000 23–67. L/drafts/phase-7/PRIVACY.md 61–65.

Leave removes local participation and hides the friends controls. A failed server unshare is discarded. Eligible mutual followers may still see the join until removal or month turnover. The draft promises removal on leave and separately says the server holds only activity consent, despite the optional membership record.

**Close when** visibility withdrawal is confirmed or remains visibly pending with retry independent of local membership. Test offline leave, reconnect, deleting Coach, month rollover, mutual unfollow and account deletion.

### FA-12 · Sensitive exports can remain in the app cache

**Source.** A/your-data.tsx 23–33. A/coach.tsx 261–273. supabase/functions/export-user-data/index.ts 15–26, 38–40.

The account export deletes a previous copy before writing, then leaves the new JSON after sharing. It includes decrypted emergency contact information and potentially signed photo links valid for 24 hours. Coach deletes its temporary copy only on success. A private cache reduces exposure but is still a retained copy.

**Close when** both flows clean temporary files on completion, error, cancellation and interrupted restart. Recheck identity before presenting the file and consider recent authentication. Explain that user-saved copies are separate. Verify using synthetic exports only.

### FA-13 · Immediate deletion is stronger than the implementation proves

**Source.** W/app/delete-account/actions.ts 9–20. A/delete-account.tsx 35–48. S/20261011000200 220–235. L/account-deletion.md 14–23. M/src/lib/runDb.ts 159–173.

Web catches cleanup failures for profile photos, shared images, chat and feedback and continues with account deletion. Database deletion alone cannot confirm removal of external objects. Mobile orders cleanup differently. Other devices, waiting runs, prior exports, backup restoration and signed links need separate evidence. The policy promises immediate removal with specified exceptions.

**Close when** failed cleanup remains traceable and retryable after account removal. Demonstrate a synthetic partial failure and reconciliation across storage, database, devices, retention exceptions and restored backups. Distinguish immediate access revocation from final physical purge in notices.

### FA-14 · Retention limits differ from storage behaviour

**Source.** M/src/lib/coachWeather.ts 59–80, 145–155. M/src/lib/emergency.ts 24–57. S/20261221001100 56–71. L/drafts/phase-7/PRIVACY.md 57, 75–81.

The hour and 12-hour checks decide whether to use a forecast. They do not erase the rough coordinates and timestamp in AsyncStorage. The rain cleanup cancels scheduled items and clears background configuration but leaves the cache. The public emergency contact can be available on race day or through 12 hours after the start. A 14-hour phone copy can outlive that window. When resolving an implicit race, the error fallback checks the optional argument rather than the resolved race ID, so another race's saved contact can appear.

**Close when** the app verifies race identity and calendar eligibility even offline, visibly dates the fallback, removes or expires retained copies as promised and tests a changed race, race cancellation, midnight, sign-out and deleted Coach data. Document the actual public contact window and obtain organiser authority for it.

### FA-15 · Large Coach histories can disappear on reopening

**Reproduced at the storage layer.** M/src/lib/chunkedSecureStore.ts 11–60, coachStore.ts 65–72 and 106–124, planStore.ts 5–28.

A synthetic 115,200-character value round-tripped. A 115,201-character write succeeded but reading it returned null and left one chunk in the mock. The writer accepts more than 64 chunks of 1,800 characters. The reader considers the count corrupt and removes data. Replacement also erases the previous value before writing all new parts. Coach maps absent or malformed content to an empty plan. The exercise used an in-memory store, not a claim about an affected runner.

**Close when** capacity is checked before replacement, the last good copy survives interruption, and an unreadable record produces an explicit recovery state. Test growing logs, non-ASCII inputs, interrupted writes, corrupt counts and complete deletion.

### FA-16 · The legal package does not cover the product users see

**Source.** L/README.md 5–22, scripts/sync-legal.ts 12–22, .github/workflows/deploy-database.yml 87, W/lib/legal.ts 14–27, W/components/LegalBanner.tsx 4–13, M/src/lib/legalLinks.ts 4–15.

The publishing script reads the top-level policy sources only. Neither the Phase 7 additions nor the consolidated lawyer pack automatically reaches those pages. The deployment workflow uses the publish flag. A draft may therefore be visible under a draft banner and still omit the new provisions. The 14 December feature summary calls Phase 7 unbuilt. Do not send that pack alone for final review.

**Close when** counsel has one reconciled set with no internal questions embedded in runner text, matching owner-approved version IDs and consent wording. Review the rendered pages and acceptance records together before relying on any draft. No documents were published or amended in this audit.

## P2 | Accuracy, privacy and consistency

### FA-17 · Tracker weight and Coach measurements need distinct disclosures

M/src/lib/runPrefs.ts 1–30, tracker.ts 435–446, runSync.ts 76–89. S/20261011000200 31–38, 66. L/privacy-policy.md 34–36. The visible tracker uses local weight and sends derived calories, basis and outing steps with its payload. Coach has separate local measurements. The legacy profile model still allows a weight and health timestamp. No current automatic transmission of raw Coach kg was established. Determine whether legacy data exists using authorised aggregate evidence, decide whether to retire that path, document minimisation, storage, retention and account export separately. Verify no raw measurements in logs, support attachments, analytics or screen previews. Escalate before testing if real records are found outside the stated purpose.

### FA-18 · Long history can look complete when it is truncated

M/src/lib/runSync.ts 159–167, trainingHistory.ts 20–38, A/advanced.tsx 8–26. The list stops at 500 server records. Advanced stats reads the offline flag but does not surface the limited-history signal. Annual totals, longest streak and pace bands can be partial even online. A separate totals endpoint does not automatically correct these calculations. Compare with 501+ synthetic outings across years. Label partial history or calculate on the full eligible set.

### FA-19 · Overlap filtering can discard a distinct workout

M/src/lib/watch.ts 5–20, A/health.tsx 28–57. Synthetic walk [1,300] and run [299,901] in the same time units yielded only the run. This follows the current longest-session rule and is disclosed in the addendum. It can hide almost entirely separate workouts, not just device duplicates. Confirm intended overlap semantics before changing them. Test touching intervals, late sync, different activities, source selection and optional heart records. No source records were altered.

### FA-20 · Return and completion messages can misstate what was done

M/src/lib/coachStore.ts 236–261, 353–355. M/src/lib/coachJourney.ts 17–34, 118–138. M/src/components/Journey.tsx 98–121. Manual entries become noon TT for comparisons. For the same synthetic manual strength log, a resume at 08:00 TT produced a return count of one and a resume at 16:00 produced zero. A morning return can count a prior same-day entry as later, and an afternoon return can miss a later manual activity. Joined seasons count when their dates end. The themed finish path can count completion without recorded sessions. Confirm whether these are user attestations, elapsed time or verified accomplishments. Withhold unsupported claims, preserve planned rest and test same-day return, empty seasons, manual completion and repeat screens.

### FA-21 · Audience, usage and retention assurances still need evidence

S/20261211000800 6–22, S/20261219000200 3–20, S/20261221000200 9–20. M/src/lib/usage.ts 22–49, 61–77. L/privacy-policy.md 43, 53–58. Profile totals include all tracked distance for eligible viewers. Club bands and minimums help. The organiser's exact attendance counts are a later owner decision, independent of the club threshold. Check combinations of small cohorts and public totals. Usage is device-scoped and defaults on. An opt-out clears counts but a failing in-flight send can put counts back. Verify that reversal, logout and opt-in later cannot revive earlier activity. Require evidence on privileged access, log redaction and restore handling. No hosted configuration was inspected.

### FA-22 · Platform assurances remain incomplete

M/app.config.ts 31–36, 74–87, M/modules/runlime-health/ios/RunLimeHealthModule.swift 12–24 and 48–74, docs/phase-7/codex/INTEGRATION.md 47. A permission explanation and linked HealthKit framework are present. I found no signed HealthKit entitlement evidence in the reviewed project. This is a release gate for iOS health access, not proof of a failed production build. Android has a separate lock-screen activity and step-sensor worker. An iOS equivalent cannot be assumed. Verify signed devices and narrow the public claims until demonstrated. Do not change capabilities or credentials as part of this audit.

## Legal and documentation review

**All nine sync inputs have draft versions.** Privacy uses 2026-12-14-draft8, Terms 2026-10-18-draft5, Refunds 2026-10-17-draft2, Moderation 2026-12-11-draft4, Community Times and Child Safety 2026-10-11-draft, Health, Account Deletion and Support 2026-12-14-draft2. Both L7 additions are marked draft. Web legal, support and deletion routes use the draft banner. The mobile menu links to web pages and omits a direct Refunds entry. Confirm which audiences need that link during the free pilot.

**A blanket draft statement would be inaccurate.** Of 127 Markdown files under docs, 90 contain the word draft. Of 37 legal Markdown files, 36 do. The exception is the lawyer pack's source feature summary. The combined PDF opens with a draft notice, and all 14 Word files in the pack's word folder contain a draft marker. Phase 7 DIRECTION.md and coach/CONTENT-SCHEMA.md lack that word. A keyword is not proof of a visible label, an approval or an approved effective version. The CSV records the check, including other engineering records. Preserve historical test results and decisions as records. Separately identify each user-facing notice and each document sent outside the team as an unapproved draft until signed off. The rendered live pages, ZIP distribution and settings were not certified.

### Reconciliation list for counsel

1. **Location and third parties.** L/privacy-policy.md 48–75, L/STORE-REQUIREMENTS.md 24, docs/operations/THIRD-PARTY-SERVICES.md 15, 21–24. “No” to sharing location and “organiser search only” are obsolete. Account for direct Nominatim reverse geocoding, including the Android lock screen, Google Maps URLs, OpenFreeMap tiles, and Open-Meteo forecasts using rough location in addition to the heat guide. Check service terms, request rates, attribution, regional processing, IP records and retention. The configured location frequency is not proof of provider compliance.
2. **Safety and acknowledgment.** Reconcile L/health-disclaimer.md, Terms, activity notice, pilot notice and L7 Terms. State which safety pathways are available offline, who can see a locked device, who dials, and that delivery and assistance are not assured. Distinguish exercise risk acknowledgment, optional health choices and privacy rights. Review liability language, non-waivable rights, emergency contact authority and the readiness exception allowing acceptance of risk. A waiver cannot correct misleading behaviour.
3. **Data lifecycle.** Describe local, device-provider, server, shared, exported and retained copies separately. Include account-specific tracker and Coach data, optional history and heart rate, rough weather position, device sampling, live expiry, challenge visibility, private profiles, aggregate audiences, complaints, backups and data export. Resolve the contradiction between L7 Privacy lines 61 and 65. Define rights handling, identity verification, support ownership, withdrawal and retention exceptions.
4. **Commercial and community terms.** L/terms-of-use.md 24–27, 45–59, L/refund-policy.md, L/account-deletion.md and L7 Terms 7–21 must distinguish the free pilot from hypothetical paid operation. Align Featured review, deadlines, cancellation, employer/club roles, notifications, media rights, photo and chat moderation, reporting, appeals, 18+ rules and child-safety escalation. Reconcile all Phase 6 supplements as well as Phase 7.
5. **Applicable law and platform declarations.** Trinidad and Tobago counsel should verify which provisions of the Data Protection Act 2011 are in force and applicable, controller/processor roles, sensitive health information, consent evidence, cross-border safeguards, incident response, electronic assent, consumer rights, exclusion clauses, retention and any relevant foreign users. Verify Apple HealthKit and App Privacy, Google Health Connect, Data Safety, age-rating and foreground-service declarations against actual builds. This is a technical gap assessment. No current-law opinion or store approval is provided.
6. **Publication control.** Verify operator identity, support and privacy contacts, address, hosting region, actual subprocessors, policy dates, draft banner, links and mobile/web version parity. Preserve the wording accepted for each version. Do not silently replace a previously accepted version. Confirm the pilot switch and notice settings in the intended environment. Rehearse new, returning, declining and withdrawing users with synthetic accounts.

## Coverage and prior findings

This ledger includes the earlier CX-01 through CX-35. It distinguishes an observed control from closure. Earlier review status is historical, especially the former hidden Coach, earlier step implementation and old organiser thresholds. Sources include the review register and Coach review on owner-week at 54f26af, docs/phase-7/codex/PRIVACY-REVIEW.md and RESPONSE-CX.md.

1. **Race plans, CX-01/02.** T/review/plans.ts 83–138 and M/src/lib/planStore.ts. Uncertain evidence suppresses growth and links have revisions. Recheck 500-row boundaries, offline replay, deleted runs, TT midnight and account changes. FA-03 and FA-18 are separate.
2. **Guided workouts, CX-03/04/17.** T/workouts.ts, M/src/lib/guided.ts, voiceCoach.ts and A/training.tsx. First 5K is timed. Check spoken transitions and interrupted sessions. FA-02 requires correction.
3. **Race pace, CX-05/18.** A/race-training.tsx 109–137 and T/review/racePacePlan.ts. Fixed pre-heat target and even fallback are explained. Verify provenance with an authorised real elevation profile and missing heights.
4. **Stats, CX-06/07/08.** T/review/stats.ts and A/advanced.tsx. Verify eligible evidence, TT Sunday boundary and grace. FA-18 remains.
5. **Access, CX-09.** T/access.ts, M/src/components/Feature.tsx and S/20261218000100. Free pilot logic and protected features present, no active subscription grant required in pilot. Confirm effective settings and stale cache behaviour. No payment activation.
6. **Navigation.** A/index.tsx, _layout.tsx, training.tsx, event-plan.tsx. Test direct routes, offline navigation, interrupted notices, accessibility and plan precedence. FA-07/08.
7. **Live location, CX-11/12/13.** M/src/lib/livePosition.ts, A/live.tsx and S/20261221000100. Recipient follow/block checks, stale flag and polling are present. FA-04–06 and FA-14 remain.
8. **Smart alerts, CX-09/10.** S/20261214001500 and 20261218000100. Recipient preferences and a deadline marker are present. Verify publish, reschedule, cancellation, opt-out and repeat jobs using isolated SQL and notification fixtures.
9. **Watch and heart data, CX-14/15/16/27.** A/health.tsx and native modules. Separate heart action, time-limited queries, Android paging and iOS workout-associated samples are present. FA-19 and FA-22.
10. **Personalisation.** S/20261214001600 and M/src/components/ProfileStyle.tsx. Earned badge and visibility checks are present. Recheck revoked badge, privacy change, shared card and screenshot audiences.
11. **Club, team, organiser and Featured, CX-10/19/20/25.** Free orders, review, renewal and cancellation paths exist. Confirm expiry, postponed events, role change and small groups through pgTAP. FA-21. Paid work remains out of scope.
12. **Music.** M/src/components/Music.tsx sends player schemes without run details. Test installed and missing players, cue interruption and background return on both platforms.
13. **Legal, CX-21–29.** FA-05–17 and FA-21. Retain CX-28 as an evidence gate for privileged roles, hosting, backups and restoration. No claim of a breach.
14. **Daily steps, CX-14/27.** A/steps.tsx, stepPrefs.ts, native sensor worker and T/stepSensor.ts. Test off switch, provider transitions, partial days, force-stop and restart. FA-10/22.
15. **Coach, CX-30–35.** T/content/library.ts 47–65, 81–130 supports distinct TT dates, event-only filtering and pool logging. Journey.tsx offers optional speech and controls. The live implementation now uses local history, so old synthetic review status cannot establish current safety. Check incomplete history, race conflicts, readiness, progression, MET assumptions, seasonal eligibility, pause, day counting and device speech timing. The trainer pack explicitly remains draft. FA-01–03, FA-09–12, FA-15 and FA-20 apply.

## Test record and limits

Pinned source at `f081a73a7ade888392406fcafc1335325c13216d`, rechecked against main before hand-back. Node 22.24.0 and pnpm 10.28.0. Existing dependency trees were copied into an isolated archive. I linked the installed expo-keep-awake version required by main and corrected the copied expo-location patch after the first test. No live workspace dependencies or tracked files changed. This was not a clean frozen-lockfile install. The copied tree predates some transitive changes including parse5 and plist. Confirm with clean CI on the same revision.

### Commands and outcomes

- `pnpm --filter @runlime/shared test` — exit 0. 469 passed in 46 files.
- `pnpm --filter @runlime/shared test:content` — exit 0. 17 passed in one file, already counted in shared.
- `pnpm --filter @runlime/ui-tokens test` — exit 0. 17 passed in one file.
- `pnpm --filter ./packages/decode-uri-component-shim test` — exit 0. One passed.
- `pnpm --filter @runlime/mobile test --runInBand` — first exit 1. 646 passed, one failed. Emergency.test.tsx expected IMPORTANCE_DEFAULT in the native patch. The copied dependency had the prior branch patch. Reversed only that patch in the isolated copy and applied main's checked-in patch.
- `pnpm --filter @runlime/mobile test --runInBand` — second exit 1. Emergency passed. 646 passed, one failed. HomeScreen.test.tsx pull-to-refresh of a postponed race exceeded 5,000 ms while checks overlapped.
- `pnpm --filter @runlime/mobile test --runInBand --testTimeout=30000` — exit 0. 647 passed in 96 suites, 116.676 seconds. No repository timeout changed. React act and environment warnings remain. Recheck default timing in CI.
- `pnpm -r --if-present typecheck` — exit 0. Shared, UI tokens, mobile and web passed.
- `pnpm -r --if-present lint` — exit 0. Mobile and web passed.
- `node scripts/check-app-boundaries.mjs` — exit 0. 191 app files passed.
- `node scripts/scan-build-secrets.test.mjs` — first exit 1 in restricted execution with blank subprocess output. Rerun with local subprocess permission exited 0, all five fake cases passed. No actual release artefact or real credentials examined.
- `pnpm db:test` — exit 1, supabase executable missing. Docker socket unavailable to the sandbox. No database instance started. No pgTAP results claimed.
- `pnpm exec tsx ../verify.cjs` — initial IPC permission failure, exit 0 on permitted retry. `node --require tsx/cjs ../verify.cjs` and `node --require tsx/cjs ../coach-check.cjs` — exit 0. These temporary, read-only probes printed the results in FA-01–03, 15, 19 and 20. Successful execution means the observations were collected, including failures of intended behaviour. See [reproduction notes](RETEST.md) for the fixtures and expected observations.

### Required evidence after corrections

- **Engineering** — rerun the exact locked dependency tree, default test timeouts and regression cases for each FA item. Verify all migrations, pgTAP 056–068 plus the prior suites, background jobs, account deletion and role boundaries on disposable data. Run web Playwright tests. The GitHub push records showed successful deploy workflows for the pinned SHA. These are not equivalent to test reports.
- **Device QA** — use consenting synthetic accounts on Android with and without Health Connect, a Redmi with vendor battery controls, and signed iOS with Apple Health. Test permission refusal and revocation, backup/restore, lock screen, offline close, two accounts, long sessions, interruptible audio and TT date rollover. Never place an emergency call or send a real location during verification.
- **Trainer** — verify real generated sessions and cue transcripts against the trainer pack. Review stop and restart, readiness, strength and running load, weather, advanced pairs, body measurement guidance and calorie assumptions. Do not treat structural validation as clinical evidence.
- **Counsel and owner** — review consolidated drafts, pilot assent, processor register, deletion proof, draft status and the effective settings. Record decisions and evidence for each exception before participants rely on the wording.
- **Main Reviewer** — close each FA and prior CX with a commit, reproduction, independent retest, date and decision. Treat the historic integration checklist and old synthetic Coach documentation as evidence of earlier stages only.

No end-to-end website run, hosted audit, database rehearsal, native compilation, signing, device test, build, credential access, payment, deployment, application branch write or policy publication was performed by this review. The subsequent hand-off adds review documents only on a separate branch.
