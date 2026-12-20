# Phase 7 integration map (read-only assessment)

Prepared by Claude Code (integrator) for Nicholas, 20 Dec 2026, Port of Spain. **Docs only.** Nothing was merged, deployed, built or changed on any other branch, and no credentials were touched.

**Scope:** branch `codex/phase-7-logic` at `1245f18` (20 Dec 04:15) against `main` at `9491b9d`. Brief: `docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md` (v1 + v2) on `owner-inbox`. Open Phase 6 fixes: inbox 2026-12-14-04, 12-18-01, 12-19-01, 12-19-02 and 12-20-01.

**Gate:** integration starts only after the Main Reviewer's review and your approval (CLAUDE.md, message 2026-12-14-03).

Confidence: **High** = read in the code or a file today. **Medium** = inferred or partly checked. **Low** = not checked.

## 0. Summary

| # | Finding | Confidence |
|---|---|---|
| 1 | Brief v2 features 5–13 are all present. Features 1–4 are present, using the "review" variants. Feature 14 (daily steps) comes from your message 18-01. | High |
| 2 | **Personal Coach (feature 15) is not in the brief.** It is staged: shared logic, a hidden review screen and a database read, with no route. Its "authorisation" cites a 19 Dec ChatGPT-branch document that the Main Reviewer hasn't reviewed. **Needs your decision** (section 2). | High |
| 3 | **No database test has ever run.** Codex reported `pnpm db:test`: exit 1, Supabase CLI missing. The 9 migrations and the pgTAP files 056–059 are untested, and so is the web e2e suite (no build). | High |
| 4 | The **timer-bug fix (20-01) collides with Phase 7**, in the code (`tracker.ts`, `run.tsx`) and in behaviour: guided cues, plan linking and estimates all use *moving* time and go quiet while "auto-paused". Fix Phase 6 first, then re-test Phase 7 on top of it. | High |
| 5 | **Menu (20-01) and profile header (19-01) collide.** Codex adds "Training and insights" inside the collapsed Run group, which is the discoverability problem you just reported. `ProfileStyle` draws its own "Run • Discover • Belong" panel, which would duplicate the tagline under the new header. | High |
| 6 | **Live sharing works with approved RunLime followers only.** A family member without the app can't follow, which is narrower than the brief's "chosen contacts". Your decision. | High |
| 7 | **Health Connect needs Android 14 or later.** It uses the built-in Android API, not the Jetpack library. There's no phone-sensor fallback for steps, though 18-01 asked for one. The native code has never been compiled. | High (code) / Medium (impact on your Redmi) |
| 8 | Paid Featured listings are switched off in the database (`amount = 0` constraint). The bank-transfer path and refund triggers are dormant. That matches the pilot rules, but the paid flow will need building later. | High |
| 9 | Migration timestamps (`20261214001200` … `20261219000200`) are older than any Phase 6 fix migration dated after 20 Dec. If such a migration reaches staging first, `supabase db push` refuses the older files. | Medium |
| 10 | Estimate: about **5–7 working days** of Claude Code integration after approval, plus your device testing, 1 EAS build and 1 spare. | Medium |

## 1. Built against brief v2, feature by feature

| # | Brief item | What Codex built (main files) | Matches brief? | Notes / owner decision |
|---|---|---|---|---|
| 1 | Plan generator to a race date, with adapt, taper, short-notice flag | `shared/training/review/plans.ts` (the v1 `plans.ts` is kept but not exported); `race-training.tsx`; `planStore.ts` (device secure storage) | Yes | Plans live only on the device (SecureStore): they're lost on sign-out or a new phone. Growth 8%, taper 50%, restart 70% (19 Dec decisions). |
| 2 | Guided workouts, step engine, First 5K | `review/workouts.ts`, `guided.ts`, `training.tsx`; cues through `voiceCoach.ts`; `FIRST-5K.md` | Yes | First 5K needs your approval and a qualified coach review (Codex flags both). Name rule respected ("First 5K"). |
| 3 | Race-day pace plan with climbs and heat | `review/racePacePlan.ts`; reached from `RaceDetailView` → `race-training` | **Partly** | Heat is a percentage the user types in from the heat guide. The brief said to call `heat.ts` read-only to compute it. Even pace when heights are missing (as briefed). |
| 4 | Advanced personal stats, PB predictions, streaks | `review/stats.ts`, `review/estimates.ts`, `advanced.tsx`, `trainingHistory.ts` | Yes | Riegel estimate with strict inputs: a checked-in race, 3–42.2 km, at most 90 days old. Reads up to 500 remote runs. |
| 5 | Free/Premium switches, never-paywalled list, paywall off, no billing | Migrations `…1200` and `20261218000100`; `training/access.ts`, `Feature.tsx`; `entitlements.ts` now always returns tracker=true | Yes | 21 `premium.features.*` rows. Free during the pilot: first5k, music, featured. `premium.enabled` stays off. "Manage or cancel subscription" shows in Settings only when Premium is enabled. **Check:** the paywall screen also needs it (CLAUDE.md). |
| 6 | Screens for 1–4 | Routes `training`, `advanced`, `race-training`; Home menu entry; race-page link | Yes | 18-01 item 1: a plan is reachable from the menu ("Training and insights", **inside the collapsed Run group**) and from a published race page ("Training plan and race pace"). |
| 7 | Live location sharing (free, safety) | Migration `…1300` (`live_positions`, no direct grants, 4 RPCs, cron every minute); `LiveSharing.tsx`, `livePosition.ts`, `live.tsx`; `sendPosition` called from the background location task | **Narrower** | Viewers must be signed-in approved followers (at most 5). The link alone grants nothing. **Decision:** is followers-only acceptable for safety sharing? Updates continue while paused (PR6). |
| 8 | Smart race alerts; basic alerts stay free | Migrations `…1400` (2 enum values), `…1500` (trigger on publish, cron every 15 min for deadlines); `smart-alerts.tsx` | Yes | Both preferences are off by default. Adds `events.registration_closes_at`, edited from the website EventTools panel. |
| 9 | Health Connect import (exercise, distance, heart rate) | `modules/runlime-health` (Kotlin + Swift); `health.tsx`, `watch.ts`, `healthReader.ts` | Yes, with limits | **Android 14+ only.** Never compiled. Asks for workouts and heart rate together (PR6). Nothing is uploaded; results stay in memory. Codex also added iOS HealthKit (not built; no iOS build exists). |
| 10 | Personalisation | Migration `…1600` (`profile_theme`, `showcase_badge`); `ProfileStyle.tsx`, `FinisherCard.tsx` | Yes | `ProfileStyle` overlaps the 19-01 header (section 3). The themes use tokens only (`colors.forest/ink/lime`). |
| 11 | Club and organiser tools, Featured, workplace leagues | Migrations `…1500` (`club_snapshot`, `announce_club`), `…1700` (`featured_orders`, `event_tools`, `change_event_tool`), `20261219000100/0200` (ranges and floors); `ClubTools.tsx`; web `EventTools.tsx` | Yes; Featured is free-only | Club and event figures are now **lower bounds in bands of five**, hidden below 5 contributors. Organisers no longer see exact RSVP counts in this panel. Featured: request, admin approval, 7 days, renewal; the paid path is blocked. |
| 12 | "Open music" button | `Music.tsx` on the run screen | Yes | Deep links only. Untested on a phone. |
| 13 | L7 legal drafts | `docs/legal/drafts/phase-7/PRIVACY.md`, `TERMS.md` | Yes | Unpublished. Lawyer review needed. |
| 14 | *(18-01, not in the brief file)* Daily steps | `steps.tsx`, `stepPrefs.ts`, `shared/training/steps.ts`, the native module | Partly | Health Connect only (Android 14+). **No phone step-sensor fallback** (18-01 said "or the phone step sensor"). No server storage, 30-day window, free. The 18-01 "brief amendment" isn't in the brief file on `owner-inbox`. Confirm it was sent. |

**Brief rules check.** Every commit starts with `codex:`. Every doc carries the DRAFT header. No dependencies were added (no `package.json` dependency change). Only `packages/shared/package.json` changed: one line, the `training` export. CI, `CLAUDE.md`, the icon and the logo are untouched. Main is included (13 ahead, 0 behind). **High**

## 2. NOT in the brief: Personal Coach (owner approval needed)

| Item | Detail |
|---|---|
| What | A "Personal Coach" habit planner (walking consistency, maintenance, and so on): `packages/shared/src/training/coach.ts` (152 lines, **exported** from `@runlime/shared/training`); `apps/mobile/src/components/CoachReview.tsx` (172 lines); `apps/mobile/src/lib/coachSource.ts` (reads the user's own `runs` rows); tests `coach.test.ts`, `CoachReview.test.tsx`; docs `PERSONAL-COACH.md`, `COACH-REVIEW.md`. |
| State | **Not reachable in the app**: no route or menu entry imports `CoachReview`. No new table, setting or permission, and no measurements (height and weight are deferred). |
| Authority cited | "The 19 December authorisation" in a proposal on `chatgpt/owner-week-2026-12-14` (`docs/chatgpt-week/feature-15-personal-coach-proposal-2026-12-19.md` and `phase-7-owner-decisions-2026-12-19.md`). CLAUDE.md says to ignore that branch until the Main Reviewer has reviewed it, and there's **no owner-inbox message** authorising feature 15. |
| Same caveat | The "four confirmed product choices" of 19 Dec (CX-02/04/05/08: recorded duration, First 5K changes, pace, streaks) come from the same ChatGPT-branch document. They change features 1–4, so confirm them too. |
| Options | **A (recommended):** integrate without Coach. Drop `coach.ts`, `CoachReview*` and `coachSource.ts` from the integration, and park them on a branch until you approve feature 15. **B:** integrate the code as dormant (hidden), as Codex left it. **C:** approve feature 15 as a new scope, with a coach and lawyer review first. |

## 3. Overlap with Phase 6 and the open Phase 6 fixes

Codex changed 33 existing files. These are the ones that meet the Phase 6 fix round (being done in a separate chat).

| Open fix | Phase 6 files likely touched | Codex changes in the same place | Conflict type | Handling |
|---|---|---|---|---|
| **20-01 §1 / 19-02 timer, Auto-pause ON from the start (HIGH)** | `packages/shared/src/runs/index.ts` (`summarise`, auto-pause modes); `apps/mobile/src/lib/tracker.ts` (`liveSummary`, `autoPauseOpts`, `setAutoPause`); `run.tsx` header; lock-screen text | `tracker.ts` (+36: guided cues and `sendPosition` in the location task, `stopSharing`, `linkRun`); `run.tsx` (+23: guided, LiveSharing, Music); `StopRun`, `RunTracker`, `LockScreenStats`, `VoiceCoach` tests | **Text and behaviour** | Guided cues stop whenever `live.autoPaused` is true and step on `movingS`. Plan linking credits validated *moving* seconds. Estimates need moving time to equal elapsed time. If the fix changes what counts as moving or paused at second 0, the Phase 7 tests must be re-run on top of it, and Codex's fixtures may need updating. **Land the Phase 6 fix on `main` first.** |
| **20-01 §2 / 18-01 §3 menu discoverability (Shoes, photos)** | `apps/mobile/app/(app)/index.tsx` (side-menu groups); `HomeScreen.test.tsx` | `index.tsx` adds `training` inside the Run group | **Text** (same `items` array) | Put "Training and insights" wherever you pick for the most-used items. It would otherwise be hidden like Shoes. `HomeScreen.test` timed out once under parallel runs on Codex's machine. |
| **18-01 §3 "Share a photo" on the race page** | `RaceDetailView.tsx` | Adds the "Training plan and race pace" row under the map | Text (nearby lines) | Order the rows on purpose: photo action, training link, map. |
| **19-01 profile header lockup / 14-04 landscape removed** | `profile.tsx` (top of the screen) | `profile.tsx` and `person/[id].tsx` add `<ProfileStyle>`, which draws a dark panel reading "Run • Discover • Belong" when a theme or showcase badge is set | **Design** | Two taglines and two dark plaques. Decide whether `ProfileStyle` keeps its panel (I suggest showcase badge only, no tagline). Owner or Main Reviewer call. |
| 20-01 §3 website "Use my current location" | Web new-race form (location) | Web `EventTools.tsx` on the event editor pages; no change to the location code | Low | Check the editor pages build after both changes. |
| 20-01 §4 sample results CSV link | Organiser event page, Results panel | `apps/web/src/app/organiser/events/[id]/page.tsx` (+2, mounts EventTools) | Low (same file) | Simple merge. |
| Any Phase 6 migration | `supabase/migrations/2026122x…` | 9 migrations dated 14–19 Dec | **Order** | See section 4. |

Other shared files to recheck after merging: `session.tsx` (sign-out and account-switch cleanup), `settings.ts` (public settings now refresh on resume and filter `is_public`), `_layout.tsx` (routes; no usage counts on steps/health/live), `entitlements.ts`, `premium.ts`, `runSync.ts`, `voiceCoach.ts`, `FinisherCard.tsx`, `RaceMap.tsx`, `app.config.ts` (iOS health string only). **High**

## 4. Migrations, RLS and pgTAP

### Order (apply after `main`'s latest, `20261214001100_storage_warning.sql`)

| Order | Migration | What it does | New table (RLS) | pgTAP |
|---|---|---|---|---|
| 1 | `20261214001200_phase7_access.sql` | 21 `premium.features.*` settings plus a check constraint; `feature_open`, rewritten `my_entitlements` and `has_feature` | none | 056 |
| 2 | `20261214001300_live_sharing.sql` | `live_positions`; `open_live`, `live_fix`, `read_live`, `close_live`; cron `expire-live-positions` every minute; revoke-on-unfollow trigger; 4 settings | **`live_positions`**: RLS on, all grants revoked, no policies (RPC only) | 056, 057 |
| 3 | `20261214001400_notification_kinds.sql` | Enum values `smart_race`, `club_news` (must commit before use; keep it a separate file) | none | 056 |
| 4 | `20261214001500_phase7_community.sql` | `events.registration_closes_at`, `deadline_sent_for`; notification prefs; publish trigger; cron `smart-registration-deadlines` every 15 min; `club_snapshot`, `announce_club`; 5 settings | none (new columns only) | 056 |
| 5 | `20261214001600_presentation.sql` | `profiles.profile_theme`, `showcase_badge`; `profile_style`, `save_profile_style` | none | 056 |
| 6 | `20261214001700_organiser_tools.sql` | `featured_orders` (audited); `event_tools`, `change_event_tool`; `end_featured` trigger (refund states); 2 settings | **`featured_orders`**: RLS on, all grants revoked, no policies | 056, 057 |
| 7 | `20261218000100_phase7_review.sql` | `recipient_active` (always false), `recipient_feature`; rewrites `feature_open`, `has_feature`, `smart_matches`, `send_deadlines`, `event_tools`, `change_event_tool`; **`pilot_zero_amount` (not valid) on `featured_orders`**; 2 step settings | none | 057 |
| 8 | `20261219000100_phase7_privacy.sql` | `event_tools` and `club_snapshot`: floor of 5 contributors, bands of 5 | none | 058 |
| 9 | `20261219000200_phase7_club_ranges.sql` | `club_snapshot` returns `race_floor`/`entry_floor`/`km_floor` (**new keys**; older clients get no figures) | none | 059 |

### Coverage check (static reading; nothing was executed)

| Check | Result | Confidence |
|---|---|---|
| Every new table has RLS enabled and no grants to `anon`/`authenticated` | Yes (2 tables) | High |
| Every new `SECURITY DEFINER` function pins `search_path = ''` | Yes (all read) | High |
| New functions revoked from `public`/`anon`; trigger functions revoked from `authenticated` | Yes. So `024_security_baseline` (anon list, trigger functions) should still pass | Medium (not run) |
| Helper functions and columns the migrations use exist on `main` (`setting_num`, `premium_status`, `is_blocked_between`, `can_see_details`, `is_club_leader`, `can_edit_event`, `race_activity`, `featured_until`, `badges_hidden`, `region_ids`, `distance_km[]`, `notification_settings.clubs`, the enum values) | Yes | High |
| pgTAP per policy | 056 (~33 assertions), 057 (~18), 058 (4), 059 (8), all using `no_plan` where existing tests pin `plan(n)`; they cover denial, scheduler, free list, live read and write, revocation, expiry, club and event floors, MFA admin, the business-fee block and account deletion | High (read) |
| **pgTAP executed** | **Never** (no Supabase CLI in Codex's environment) | High |
| Data export (`export_my_data`) includes the new profile fields, the smart-alert preferences and organiser `featured_orders` | Not updated by Codex. Needs checking | Low |
| Two new pg_cron jobs (every minute; every 15 min) on the free plan | Small load, but it adds to the existing jobs | Medium |

### Timestamp risk

Codex's files sort before any migration the Phase 6 fix round might add (dated after 20 Dec). Once a newer migration is on staging, `supabase db push` refuses the older Codex files unless `--include-all` is used. **Options:** (a) no Phase 6 migrations before integration (probably true: the open fixes are app and web only); or (b) at integration, rename Codex's 9 files to timestamps after `main`'s latest. They have never been applied anywhere, so renaming is safe. Recorded and reported. **Medium**

## 5. Merge risks

| # | Risk | Likelihood / impact | Mitigation |
|---|---|---|---|
| R1 | Migrations fail on a real database (never run) | Medium / High | Disposable local Supabase with pg_cron. Run the full pgTAP suite (about 1023 + ~63) before anything else. |
| R2 | Timer fix and guided/plan logic disagree on moving versus elapsed time | High / High | Phase 6 fix first. Then run the Phase 7 jest suites and the device tests with Auto-pause ON and OFF. |
| R3 | Native Health module fails to compile (Kotlin, Health Connect framework API) | Medium / High (blocks the APK) | Local or CI Android dev build (`mobile-dev-build.yml`, emulator) before any EAS build. If it fails, return the defect to Codex, or exclude the module and its screens from the first APK. |
| R4 | Live sharing: a network call from the background location task every fix; battery and data; keeps sending while paused | Medium / Medium | Emulator plus Redmi check with the screen locked for 30 min. Confirm the 12 s interval holds. |
| R5 | Side menu and profile UI collide with the Phase 6 changes | High / Low | Merge by hand. Screenshots light and dark, for the owner. |
| R6 | Flaky `HomeScreen.test` under parallel runs | Medium / Low | Run CI twice. Don't change timeouts to get green. Report it if it recurs. |
| R7 | Club and event figures change from exact numbers to bands of five; older APKs show nothing | High / Low | Expected (privacy). Tell testers. Website and app ship together. |
| R8 | Unreviewed scope enters `main` (Personal Coach; the 19 Dec decisions from the ChatGPT branch) | High / Medium | Section 2: owner decision before the merge. |
| R9 | Health permissions appear in the APK manifest (`READ_STEPS`, `READ_EXERCISE`, `READ_DISTANCE`, `READ_HEART_RATE`) | High / Low now (direct APK), Medium for Play | The existing APK check blocks only background location. Health declaration in Phase 8 (`PLAY-HEALTH.md`). |
| R10 | Plans are stored only on the device | High / Low | Owner awareness: a new phone or sign-out loses plans. |
| R11 | Codex's 20 open independent-review items (RESPONSE-CX) and privacy findings PR1–PR8 (5 of them inherited from Phases 1–6) | High / Medium | Main Reviewer decides which block the merge. The inherited PR1–PR5 aren't Phase 7 work. |

## 6. Test plan (after approval)

**Order:** Phase 6 fix round on `main` → Main Reviewer review → owner approval → integration branch `claude/phase-7-integration` cut from `main` → merge `codex/phase-7-logic` (no rebase; the Codex branch is left unchanged) → the tests below → PR to `main` → owner approval → staging → APK.

| Layer | What | Pass rule |
|---|---|---|
| Unit | `pnpm test --force --concurrency=1`, then the default concurrency; `pnpm typecheck --force`; `pnpm lint --force` | All green. Expect about 663 or more plus the Phase 6 fix tests. No skips. |
| pgTAP | Local Supabase + pg_cron; apply all migrations; `pnpm db:test` (full suite including 024, 056–059, deletion and audit tests) | All green. Fix the migrations, not the tests. |
| Security | Supabase Security Advisor (splinter) in CI; `scan-build-secrets`; app-boundaries check | No ERROR. No secrets. |
| Web e2e | Build the web app locally (synthetic env), `pnpm e2e` (45 tests, including `events.spec.ts` for EventTools and Featured) | All green |
| CI | Full `ci.yml` on the PR | Green twice (flakiness check) |
| Emulator (Android 14, light and dark) | Phase 6 regression (`android-ui-check`, check-in run check, lock screen, Stop, swipe-away recovery); new: Training, plan create, replace and remove; guided session with voice and screen locked; Auto-pause ON from the start with a guided session; race pace; advanced stats; steps (Health Connect on the emulator); watch import; live sharing between 2 synthetic accounts, including expiry and unfollow; smart alerts; club tools; finisher card and themes; music button | All pass. Screenshots in the report. |
| Owner on the Redmi | The `INTEGRATION.md` device list, shortened: First 5K session, plan linking after a real run, live sharing to a second phone, steps (**needs Android 14+**), lock screen, timer with Auto-pause ON | Owner checklist |
| Not possible | iOS (no build), HealthKit | Stated as not tested |

## 7. Estimate (Claude Code time after approval)

| Step | Days |
|---|---|
| Pre-flight (fresh fetch, Phase 6 fix on main, Coach decision applied, migration timestamps) | 0.5 |
| Merge and conflicts (`tracker.ts`, `run.tsx`, `index.tsx`, `profile.tsx`, `RaceDetailView.tsx`) | 0.5–1 |
| Local database and pgTAP first run, with fixes or returns to Codex | 1–1.5 |
| Web build and e2e | 0.5 |
| Android dev build (native module) and emulator checks, light and dark | 1.5–2 |
| PR, report, staging deploy (after approval), 1 EAS build | 0.5–1 |
| **Total** | **about 5–7 working days**, plus owner device testing |

EAS: 1 build, plus 1 spare (8 of 15 were used this month as of 14 Dec; recheck). Free tiers only, no spending. Doesn't put the ~9 Feb pilot at risk if integration starts by early January. **Medium**

## 8. Decisions for you

1. Personal Coach: option A, B or C (section 2).
2. Confirm the 19 Dec "owner decisions" (CX-02/04/05/08) that came from the ChatGPT branch.
3. Live sharing for approved followers only: OK for the pilot?
4. Steps on Android 14+ only, with no sensor fallback: OK, or send it back to Codex?
5. Who fixes integration defects in Phase 7 code: Codex on its branch (slower, keeps the roles clean), or Claude Code in the integration branch for mechanical fixes only?
6. `ProfileStyle` panel under the new header: keep it, or showcase badge only?

---
Sources read: `owner-inbox` `cc289de` (context, INBOX, history 14-04, 18-01, 19-01, 19-02, 20-01, brief v1+v2); `main` `9491b9d` (CLAUDE.md, `docs/reports/LATEST.md`, migrations, 024 test, export function); `codex/phase-7-logic` `1245f18` (README, INTEGRATION, PRIVACY-REVIEW, PERSONAL-COACH, the diff of all 119 files, all 9 migrations, pgTAP 056–059, the native module). I did not read the ChatGPT branch (CLAUDE.md), and I ran no tests.
