# Phase 7 integration map

Prepared by Claude Code (integrator) for Nicholas, Port of Spain. **Version 2, 20 Dec 2026:** updated with your decisions in messages **2026-12-20-02** and **2026-12-20-03** (sections 9–11). Version 1 (the read-only assessment) is sections 0–8; where they differ, sections 9–11 win.

**Docs only.** Nothing was merged, deployed, built or changed on any other branch, and no credentials were touched.

**Scope:** branch `codex/phase-7-logic`, **frozen at `1245f18`** (20-03), against `main` (`9491b9d` at assessment; `26738fa` on 20 Dec, which adds only `docs/phase-7/INTEGRATION-CHECKLIST.md`). Brief: `docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md` (v1 + v2) on `owner-inbox`. Open Phase 6 fixes: inbox 2026-12-14-04, 12-18-01, 12-19-01, 12-19-02 and 12-20-01.

**Gate:** merge to `main`, staging deploy and APK come only after the Main Reviewer has reviewed Codex at `1245f18` plus Claude Code's changes, and after your approval. Phase 6 fixes (20-01, timer first) land on `main` before the Phase 7 merge (20-03).

Confidence: **High** = read in the code or a file today. **Medium** = inferred or partly checked. **Low** = not checked.

## 0. Summary (version 1)

> **Version 2:** rows 2, 6 and 7 are decided (section 9). The steps fix is planned in section 11. The estimate (row 10) is now about 7–9.5 days (section 11.7).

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

## 2. NOT in the brief: Personal Coach (**decided 20-02: approved, hidden until reviewed**; see section 9)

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

## 6. Test plan (after approval; the steps checks are added in section 11.5)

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

## 7. Estimate (Claude Code time after approval; **superseded by section 11.7**)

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

## 8. Decisions for you (**all six answered in 20-02 and 20-03**; see section 9)

1. Personal Coach: option A, B or C (section 2).
2. Confirm the 19 Dec "owner decisions" (CX-02/04/05/08) that came from the ChatGPT branch.
3. Live sharing for approved followers only: OK for the pilot?
4. Steps on Android 14+ only, with no sensor fallback: OK, or send it back to Codex?
5. Who fixes integration defects in Phase 7 code: Codex on its branch (slower, keeps the roles clean), or Claude Code in the integration branch for mechanical fixes only?
6. `ProfileStyle` panel under the new header: keep it, or showcase badge only?

## 9. Owner decisions (2026-12-20-02 and 2026-12-20-03)

| # | Section 8 question | Your decision | What I do at integration |
|---|---|---|---|
| 1 | Personal Coach | **Approved as Phase 7 scope** (20-02 §1) | Integrate `coach.ts`, `CoachReview.tsx`, `coachSource.ts` and their tests. **Stays hidden**: no route or menu entry until the Main Reviewer has reviewed it; then you pick the menu place. Add a guard test that no screen imports `CoachReview`. No height or weight collection without asking you. Wording: general guidance, not medical advice. Qualified coach review and the L7 lawyer pack still apply before public launch. |
| 2 | 19 Dec decisions CX-02, CX-04, CX-05, CX-08 | **Confirmed** (20-02 §2) | Keep them as Codex built them (recorded duration, First 5K changes, pace, streaks). |
| 3 | Live sharing for approved followers only | **Accepted for the pilot**, maximum 5 (20-02 §3) | No change. **Post-pilot item:** a time-limited link for contacts without the app, after legal review. Added to `BACKLOG.md` when the integration branch lands (a docs line, no build). |
| 4 | Steps, Android 14+ only | **Not accepted.** Claude Code fixes it: Health Connect Jetpack library (Android 9+) plus the phone step sensor as fallback (20-02 §4) | Section 11. |
| 5 | Who fixes defects in Codex code | **Claude Code fixes everything**, mechanical and behaviour, plus Main Reviewer findings. Codex's branch is frozen at `1245f18` (20-03, replacing 20-02 §5) | Every change to Codex code goes in the log in section 10 (file, what, why). The Main Reviewer reviews `1245f18` plus that log. |
| 6 | `ProfileStyle` panel | **Showcase badge only**: no tagline, no second dark panel under the new profile header (20-02 §6) | Change logged as C-03 in section 10. |

**Integration branch:** `claude/phase-7-integration`, cut from `main` once the Phase 6 timer fix is on `main`, then `codex/phase-7-logic` merged in (no rebase; the frozen branch stays untouched). My Phase 7 work happens there. It merges to `main` only after the review and your approval.

**Superseded on `main`:** `docs/phase-7/INTEGRATION-CHECKLIST.md` (`26738fa`) still says "Claude Code builds no Phase 7 features" and that Codex's branch is kept up to date with `main`. 20-03 replaces both points. I'll update that file on the integration branch, not on `main`.

**Owner answers to Report 1 (21 Dec, in chat):**

| D | Answer | What it means here |
|---|---|---|
| D-1 | The Redmi's Android version follows separately | Real-phone check waits for it |
| D-2 | Option (a): readings when the app opens, days marked "partial", no permanent notification | No foreground service. The approved 15-minute WorkManager reading stays (20-04 §2); the reading on app open is already there, so a phone that holds back background readings still gets right totals, with uncertain days marked partial |
| D-3 | Keep profile themes hidden and out of Phase 7 | C-03 stays as built; no migration |
| D-4 | Real-phone step test goes in the Phase 7 test APK after the Main Reviewer's review and owner approval | No separate build |
| D-5 | Main Reviewer reviews `claude/phase-7-integration` now (diff against `main`) | Report the C-11 emulator re-test in Report 2 |
| C-06 | The Phase 6 chat does menu option B (shortcuts row on Home) | done: menu option B merged from `main`; "Training" added to the Home shortcuts row (owner 2026-12-21-01); the side-menu entry stays |

## 10. Change log: Claude Code changes to Codex code (frozen baseline `1245f18`)

Status: **planned** = agreed, not done yet. Nothing below has been made yet. Each row becomes "done" with its commit when it lands on `claude/phase-7-integration`.

| ID | File(s) | What | Why | Kind | Status |
|---|---|---|---|---|---|
| C-01 | `apps/mobile/modules/runlime-health/android/**` (Kotlin, `build.gradle`, manifest) | Replace the Android 14 framework API (`android.health.connect.*`) with the Jetpack library `androidx.health.connect:connect-client`. Add a step-sensor reader (`TYPE_STEP_COUNTER`) | 20-02 §4: Android 9+ plus fallback | Behaviour | done `4b51d04` (compile: emulator run 50673135997) |
| C-02 | `apps/mobile/src/lib/healthReader.ts`, `app/(app)/steps.tsx`, `src/lib/stepPrefs.ts`, `packages/shared/src/training/steps.ts` + tests | Drop the `Platform.Version < 34` gate. Pick the source (Health Connect, then sensor). In-context explanation before each system prompt. Label the source on screen. Sensor sample store on the device only | 20-02 §4 | Behaviour | done `deb199e`, `4b51d04`, `f651a2d` |
| C-03 | `apps/mobile/src/components/ProfileStyle.tsx` (+ its tests) | Show the showcase badge only. Remove the "Run • Discover • Belong" text and the dark `forest`/`ink` panel. The theme picker stays | 20-02 §6 | Behaviour (UI) | done `5faec31` (theme picker hidden too: see note) |
| C-04 | new test, e.g. `apps/mobile/__tests__/CoachHidden.test.ts` | Fail if any route under `app/` imports `CoachReview` or `coachSource` | 20-02 §1: hidden until reviewed | Test only | done `5faec31` (superseded by C-21: Coach v1 is on) |
| C-05 | `supabase/migrations/20261214001200…20261219000200` (9 files) | Rename to timestamps after `main`'s latest, **only if** the Phase 6 fix round adds a migration first | Section 4 timestamp risk | Mechanical | not needed so far: `main` added no migration (checked at merge `ec5a2cc`) |
| C-06 | `apps/mobile/app/(app)/index.tsx` | Place "Training and insights" according to your Phase 6 menu choice (20-01 §2) | Merge with the Phase 6 menu change | Mechanical (merge) | done: menu option B merged from `main`; "Training" added to the Home shortcuts row (owner 2026-12-21-01); the side-menu entry stays |
| C-07 | `docs/phase-7/INTEGRATION-CHECKLIST.md` (on the integration branch) | Bring it in line with 20-03 | Section 9 | Docs | done `a26f035` |
| C-08 | `docs/legal/drafts/phase-7/PRIVACY.md` (draft, unpublished) | Add the step-sensor source: what is read, stored only on the phone, how it is deleted | 12-18-01 §2 (legal) and 20-02 §4 | Docs (draft) | done `a26f035` |
| C-09 | `apps/mobile/app/(app)/steps.tsx` + `__tests__/Steps.test.tsx` | The "Install Health Connect" panel offers the phone's step sensor only when the phone has one | A phone with neither would start a background job that can never read | Behaviour (UI) | done `f651a2d` |
| C-10 | `apps/web/src/app/admin/(console)/events/[id]/page.tsx`, `apps/web/src/app/organiser/events/[id]/page.tsx` | Move Codex's `EventTools` ("Event insights") from under the title to just above the attendance panel | It pushed the C3 "Confirm the new pin" panel off a phone screen: 4 Playwright C3 tests failed (CI run 50673442800) | Mechanical (layout) | done, retest pending |
| C-11 | `apps/mobile/app/(app)/health.tsx` (+ new `__tests__/HealthScreen.test.tsx`); same fix in `steps.tsx` (C-02) | While the Health Connect screen is open, Android reports RunLime as background; the screens no longer cancel the request then, so the answer (allow or refuse) is shown | Found on the Android 14 emulator (run 50673135997): after allowing or refusing, the screen showed nothing | Behaviour (bug fix) | done; emulator 50676032513 confirmed the request is kept ("Checking…" shown) |
| C-12 | `apps/mobile/src/lib/healthReader.ts` (+ tests) | A Health Connect request that never answers settles from what is granted, 4 s after RunLime is back on screen | Emulator run 50676032513: after Health Connect's first-use "Get started" screen the request never answered, so the screen stayed on "Checking…" and blocked every later try | Behaviour (bug fix) | done; emulator run 50704428627 PASS |
| C-13 | `apps/mobile/app/(app)/steps.tsx` (+ test) | Health Connect connected but no step records today: "No steps recorded today in Health Connect" instead of "Today unavailable" (text only; the sensor source keeps "Today unavailable") | Owner D-6 (a), 2026-12-21-01 | Behaviour (text) | done |
| C-14 | `RunLimeHealthModule.kt`, `src/lib/stepSensor.ts`, `steps.tsx` (+ tests) | When the background reading has given nothing for 45 minutes, or Android withheld the sensor, the steps screen shows how to keep it going (Battery saver "No restrictions", Autostart on). The module records "started" when the reading is switched on | Owner 2026-12-21-01: Redmi Note 14 Pro+ 5G, Android 16, HyperOS 3.0 stops background work | Behaviour (UI) | done; compiled, emulator run 50790947057 PASS (guidance itself needs a phone with a step counter) |
| C-15 | `steps.tsx` (+ test) | Health Connect connected but no steps today: offer "Use this phone's step sensor instead" (Android, when the phone has one) | On a phone with Health Connect the sensor was never offered, so the 15-minute reading could not be chosen or tested; nothing may write steps into Health Connect | Behaviour (UI) | done; owner confirmed D-8 (a) |
| C-16 | new migration `20261221000100_live_sharing_gaps.sql`; `livePosition.ts`, `LiveSharing.tsx`, `live.tsx`, new `liveAlerts.ts` (+ pgTAP 060, `LiveSharingGaps.test.tsx`) | MR7-01: a gap in fixes (no signal or no GPS) makes the share **stale**, not ended. The server accepts fixes until the link expires; `read_live` returns the last position with `stale` and `remaining`; followers see "Last update N min ago" with a warning; the runner gets one local alert after 2 min without an accepted fix and one when sharing resumes. Only expiry or Stop ends the link; the cron job deletes on `expires_at` | Main Reviewer MR7-01 (21-04): live sharing ended for good after a 2-minute gap | Behaviour + DB (new migration) | done |
| C-17 | `supabase/tests/056_phase7.test.sql` (Codex test, one line) | The expiry case now expires the link via `expires_at` instead of `fresh_until`, because a stale fix no longer ends sharing (C-16) | Test asserted the old gap-ends-sharing rule | Test | done |
| C-18 | new migration `20261221000200_organiser_exact_counts.sql`; `EventTools.tsx`; `e2e/web/events.spec.ts` (+ pgTAP 061) | MR7-03: the event team sees exact going, maybe and check-in counts for their own event from one person (0 when none); no minimum, no rounding. Counted race entries keep the floor of 5 and bands of 5 (not in the decision). `club_snapshot` unchanged | Owner decision 21-05 on MR7-03 | Behaviour + DB (new migration) | done |
| C-19 | `supabase/tests/058_phase7_privacy.test.sql`, `059_phase7_club_ranges.test.sql` (Codex tests, assertions only) | The event-count assertions now expect exact numbers; the club and team dashboard assertions are unchanged | Tests asserted the old floor for organiser counts | Test | done |
| C-20 | new `packages/shared/src/training/coachRules.ts` (the `coach_rules` table), `coachPlan.ts`, `coachSamples.ts` (+ `test/training/coachPlan.test.ts`) | Personal Coach v1 planner: 5 goals, 6 start levels, the higher-weight/age-60+ adjustment (worked out internally, never shown), weekly minutes +10 % at most after a completed easy/manageable week, repeat after hard or missed, step back at 7+ days off, restart check-in at 14+, rest days, no running days in a row, one change at a time, walk-run stage table, weight-loss 150 → 300 minutes with fast-loss and low-weight notes, calorie estimates, pain pause, First 5K / race plan linked. Every number and sentence lives in `coachRules` (versioned) | Owner 21-06 (Coach v1 ON in the pilot); Main Reviewer Part 3a | Behaviour (new) | done |
| C-21 | removed `packages/shared/src/training/coach.ts`, `apps/mobile/src/components/CoachReview.tsx`, `apps/mobile/src/lib/coachSource.ts` and their tests; removed `CoachHidden.test.ts` (C-04) | Codex's review-only Coach (two goals, 60-minute cap, never increases, zero budget for new users) is replaced by Coach v1 (C-20). C-04's "Coach stays hidden" no longer applies: 21-06 switches Coach on | Owner 21-06 replaces 20-02 §1 / 20-03; Main Reviewer Part 3a "not the coach the owner asked for" | Removal | done |
| C-22 | new migrations `20261221000300_activity_terms_enum.sql`, `20261221000400_coach_activity_notice.sql` (+ pgTAP 062); `access.ts` (`coach` feature); new `activityNotice.ts`, `activity-notice.tsx`; `complete-profile.tsx` (mobile), `CompleteProfileForm.tsx` + `page.tsx` (web), `e2e/web/helpers.ts`, Home gate (+ `ActivityNotice.test.tsx`) | Settings `coach.enabled` = true and `premium.features.coach` = premium ("Premium (free during the pilot)"). Activity notice (draft text in settings, for counsel review): required tick at sign-up on mobile and web; existing accounts tick it once on the next app open; recorded as consent `activity_terms` with its version; a new version asks again | Owner 21-06 §5 and §7 | Behaviour + DB (new migrations) | done |
| C-23 | new `apps/mobile/app/(app)/coach.tsx`, `src/lib/coachStore.ts`; `index.tsx` (menu top item, Run group, Home chip), `_layout.tsx`, `session.tsx` (cleared on sign-out) (+ `Coach.test.tsx`) | Coach v1 screens: first-open caveat (version and date kept on the phone), set-up questions with units, readiness check with "checked or accept the risk" tick, week plan with rest days, "I did this" → "How did that feel?", pain → pause with the 811 message, resume one week back, weekly check-in with optional weight and a private trend, calorie estimates for weight loss, race plan priority, First 5K link, local export (cache file + share sheet), "Delete my Coach data". Data in SecureStore per account (excluded from backup), never sent; tests fail if Coach code reaches the network client | Owner 21-06 §2–§5, §7 | Behaviour (new) | done; emulator screenshots in C-26 |
| C-24 | new `packages/shared/src/training/coachPack.ts`, `scripts/coach-trainer-pack.ts`, `docs/phase-7/coach/TRAINER-PACK.md` + `.pdf` (+ `test/training/coachPack.test.ts`) | Trainer pack generated from `coach_rules` and the real planner: what Coach does, every rule with "Change to" blanks, the six start levels (weeks 1–4), the six sample people (8 weeks), all wording, questions for the trainer. A test fails if the committed pack is out of date | Owner 21-06 §6 | Docs (generated) | done |
| C-25 | `docs/legal/drafts/phase-7/TERMS.md`, `PRIVACY.md` | Terms "Health, fitness and Coach" (not medical advice, see a doctor, stop if unwell, own risk, acceptance, limitation of liability to the extent the law allows) and Privacy "Personal Coach" (what, where: phone only, why, delete/export, what the server holds), both marked DRAFT for counsel review; privacy text updated for MR7-01 (stale, not ended) and MR7-03 (exact organiser counts) | Owner 21-06 §5; MR7-01; MR7-03 | Legal drafts | done; counsel review pending |
| C-26 | new `.maestro/activity-notice.yaml`; `sign-in.yaml`, `checkin-run-1.yaml`, `report-keyboard-1-type.yaml`; `scripts/android-phase7-steps.sh` | Emulator sign-in ticks the activity notice once (screenshot kept); the phase7-steps flow now also runs Coach on Android 14 and 16: notice, set-up, plan, feel prompt, pain pause, light and dark | Owner 21-06 §7 (emulator flow with screenshots) | Test tooling | done; phase7-steps PASS (run 50834460357); the other flows that now include the notice step run in the full emulator check at the merge |
| C-27 | `scripts/android-phase7-steps.sh` | Location prompt check on Android 14 and 16: revoke location, tap Start on the run screen, screenshot the system prompt, confirm no "all the time" option, refuse, confirm the plain message and that no run starts | Owner 21-01 (bottom): Android 16 permission screens must behave like Android 14 | Test tooling | done; emulator PASS (run 50834460357) |
| C-28 | `apps/web/src/components/events/ResultsPanel.tsx`, `e2e/web/official-results.spec.ts` | Official results panel: a clear 48 px "Choose CSV file" button (the native file box is visually hidden but still keyboard and screen-reader reachable), shows "Chosen: name" or "No file chosen yet"; the accepted types are wider so Android and Windows pickers show .csv files | Owner 21-08, Phase 6 carry-over 1 | Web UI | done; e2e in CI |
| C-29 | `packages/shared/src/runs/index.ts` (`PACE_FROM_M`, `shownPace`), `apps/mobile/src/components/RunStats.tsx`, `apps/mobile/app/(app)/runs/index.tsx` | Average pace shows from 0.05 km (was 100 m), live and saved; walks saved earlier without a pace get it worked out from 50 m in the stats and the runs list. Under 50 m it stays –:– because a few metres of GPS drift would swing it wildly. The server speed check keeps its own 100 m rule (anti-cheat, unchanged) | Owner 21-08, Phase 6 carry-over 2 | Shared logic + mobile UI | done; tested |
| C-30 | `e2e/web/participant.spec.ts` | The data export now lists the new `activity_terms` consent (C-23); the test expectation is updated to match | Follows C-23 | Test only | done |
| C-31 | `scripts/android-phase7-steps.sh`, `apps/mobile/app/(app)/coach.tsx`, `apps/mobile/src/components/ui.tsx` (Chip `testID`) | Emulator Coach flow fix: the script tapped the first health question's "No" six times, so the app rightly refused to make a plan. Each Yes/No chip now has an id (`coach-ready-<question>-yes/no`) and the script answers each question by id. The "plan shown" and "How did that feel?" checks now wait for element ids (`coach-plan`, `coach-feel-question`) instead of text patterns, and a failed check prints Maestro's own log. No behaviour change in the app | Emulator runs 50805714948 (a231c08) and 50815179848 (576f9d0) | Test tooling + test ids | done; emulator PASS (run 50834460357) |
| C-32 | `apps/mobile/app/(app)/coach.tsx` (+ `Coach.test.tsx`), `scripts/android-phase7-steps.sh` | **Bug found by the emulator:** after "Make my plan" the plan opened at the bottom (it kept the set-up form's scroll position), so the runner saw the weekly check-in instead of Week 1 and today's session. Each Coach stage (first open, set-up, plan, paused) now opens at the top. Unit test fails on the old code and passes on the new | Emulator run 50824541482 | Mobile UI fix | done; emulator PASS (run 50834460357) |
| C-33 | `packages/shared/src/training/{workouts.ts,review/workouts.ts,coachRules.ts,coachPlan.ts,coachPack.ts,index.ts}` (+ `test/training/coachGuided.test.ts`, 13 tests) | **Coach guided sessions (message 21-09 §1–3) and D-9 (21-12).** Each Coach session becomes a guided workout: warm-up, run/walk repeats, cool-down, summing exactly to the planned minutes; cue words, one session "Halfway" and the vibration pattern live in `coach_rules.guided` / `wording.cues`. Swaps: "Walk instead today" on any running session; "Run/walk instead today" on a walk only where the current stage has running and not the day after a run (never two hard days in a row); an easier swap counts as done but never as a qualifying week (`swapHold`). Weight-loss walkers: after 2 qualifying weeks with 20+ minute brisk walks Coach OFFERS easy running (`walkersOfferWalkRun`); yes → walk-run stage 1, no → stay walking, asked again after 4 weeks. Emergency numbers confirmed (811 ambulance, 999 police, 990 fire; pain message "call 811 (or 990)"). First 5K and other guided plans keep their old cues | Messages 21-09, 21-12 (D-9) | Shared logic + rules | done; shared 293/293 |
| C-34 | `apps/mobile/app/(app)/{coach.tsx,run.tsx}`, `apps/mobile/src/lib/{coachStore.ts,tracker.ts,voiceCoach.ts,guided.ts}`, `apps/mobile/src/components/ui.tsx` (+ `CoachSessions.test.tsx`, `CoachSessionCues.test.ts`, `RunTracker.test.tsx`, `StopRun.test.ts`) | **"Start this session"** on today's and any not-yet-done session opens the run screen with the guided workout loaded (walks preselect Walk). The cues run from the tracker's background location task, so they are spoken and vibrated with the screen locked, even with the voice coach off. The run screen shows "Now / Next" in plain words. On save the outing is linked to that plan day (on the phone only) and "How did that feel?" is asked on the summary; "Pain or unwell" shows the stop message and pauses Coach. Swap buttons and the running offer (Yes / Not now) on the Coach screen. Coach data on the phone gains `linked`, `swaps`, `runChoice`, `askedWeek` | Message 21-09 | Mobile UI + tracker | done; mobile 461/461 |
| C-35 | `docs/phase-7/coach/TRAINER-PACK.{md,pdf}`, `docs/legal/drafts/phase-7/{TERMS,PRIVACY}.md`, `scripts/android-phase7-steps.sh` | Trainer pack regenerated (new section 4b: cue timing tables, swap rules, weight-loss running offer yes/no over 8 weeks; emergency numbers no longer "to be confirmed"). Legal drafts: 990/999 added; coached-session data stays on the phone. Emulator flow now sets up a walk-run plan, taps "Start this session", starts the guided run, shoots "Now / Next" (light and dark), stops, answers "Pain or unwell" on the summary, saves, and checks Coach is paused | Message 21-09 §4–5 | Docs + test tooling | done; emulator pending |
| C-36 | `packages/shared/src/training/content/{schema.ts,content.schema.json}`, `packages/shared/test/training/content.test.ts` (+ `fixtures/coach-content/*.json`, 14 tests), `packages/shared/package.json` (`test:content`), `docs/phase-7/coach/CONTENT-SCHEMA.md` | **Coach content schema v1 (message 21-11 §0)**, published before Codex writes content on `codex/coach-content`. Zod schema for modules (3 levels, steps or repeat blocks, talk-test effort, stop line, safety line, MET + Compendium code), exercises, voice cue scripts (≤ 8 words, `{exercise}`/`{n}` placeholders), themed programmes (6–8 weeks), catalogue descriptions, seasons, monthly challenges, milestones, "What's next?" paths and review headings. The test parses every `content/*.json` (passes with none yet), checks unique ids, cross-references, one challenge per month and banned wording (diets, body-shaming, guarantees, branded plans, miles), and keeps a generated JSON Schema for editors in sync. A sample of every kind is in the fixtures. Walk/run levels map to the run screen's guided cues; levels with reps go to the circuit timer | Message 21-11 §0 | Shared schema + test + docs | done; shared 307/307 |
| C-37 | `packages/shared/src/training/{coachRules.ts,coachPlan.ts,workouts.ts,coachPack.ts}` (+ `test/training/coachProgramme.test.ts`, 16 tests; `coachPlan.test.ts` now runs the v1 mechanics with the programme layer off), `apps/mobile/app/(app)/{coach.tsx,run.tsx}`, `apps/mobile/src/lib/coachStore.ts` (+ `__tests__/CoachProgramme.test.tsx`, 4 tests), trainer pack regenerated | **Coach programmes (message 21-11 §1–§2).** Seven goals (Walk more, Start running, Run further, Lose weight through activity, Get stronger and fitter, Train for an event, Maintenance); a saved v1 "first_5k" set-up is read as Train for an event (`upgradeSetup`). Programmes of 90/120/150/180 days in 30-day blocks with a block review note at each new block and "programme complete" at the end. Layering, one change at a time: a block's strength session first, then a hard run (continuous runners only, after 2 qualifying weeks; at most 1 a week, Run further 2 from week 9; never the long run, never the day before it, never after a running day), then stage or minutes. Strength 1–2 a week per goal and block, always leaving a full rest day; strength days don't count as walks/runs done. Every 4th week about 20 % lighter, no hard run, no change. Weight-loss plateau (weight within 0.3 kg over 3 weeks) changes the mix (power-walk intervals → extra strength session → one longer session) with a note, at most every 3 weeks. Get stronger keeps the start stage; Maintenance never adds minutes. Hard runs and power-walk intervals are guided with new step kinds `fast`/`easy` ("Pick it up now.", "Ease off. Run easy.", "Fast walk now."). Run screen: "Now / Next" moved under the numbers (the emulator showed it below Stop) | Message 21-11 §1–§2 | Shared logic + mobile UI | done; shared 323/323, mobile 465/465 |
| C-38 | `packages/shared/src/training/content/*.json` (11 files), `docs/phase-7/coach/content/*.md` (8 files) | **Merge of Codex's Coach content at `e11923b`** (Main Reviewer PASS, message 21-14). Content files only (checked: no other path changed); 35 core and 30 long-term modules (195 levels), 30 exercises, 11 cue scripts, 10 themed programmes, 31 catalogue entries, 6 seasons, 24 challenges, 30 milestones, 17 next paths, 3 review-heading groups. Content test on the merge commit `2885dca`: 14/14 | Message 21-14 §1 | Content (Codex) | done |
| C-39 | `packages/shared/src/training/content/{schema.ts,content.schema.json,library.ts,core.json,long-term.json,seasons.json,milestones.json,speeches.json}`, `coachRules.ts` (`library`, `eventReadinessFromProgrammes`), fixtures, `test/training/{content,coachLibrary}.test.ts` (15 + 13 tests), `docs/phase-7/coach/CONTENT-SCHEMA.md` §14 | **Review dispositions (21-14 §2–§3).** Schema v2: `active-days` and `first-outing-after-resume` milestones with a/b message variants (+ `day-five`, `day-ten`, `day-thirty`, `return-outing`), the `motivational-speeches` kind (16 speeches promoted from SPEECHES.md unchanged), `hydration` and `eventOnly` fields. **MR7-07:** the owner's hydration line on 17 modules (45+ min, long, hill, interval) and the Carnival Ready and Vacation Season seasons, required by the content test. **CX-33** in code: long-term unlock (182 days, or day one for advanced/expert), back-to-back (`second-day`) only in advanced/expert marathon event plans, no guided audio for pool modules. **CX-34:** no programme counts as marathon readiness (rule + test). **CX-32/CX-35:** milestone engine: distinct TT dates, duplicate outing ids counted once, opt-in, one offer per completion (programme finish first), everything crossed at that completion handled together, nothing retroactive or repeated, return only after an explicit resume. The delivery screen (choice, transcript, stop, skip, no autoplay) comes with §9 | Messages 21-14, review CODEX-COACH-CONTENT-REVIEW-e11923b | Shared schema, content, engine | done; shared 337/337 |
| C-40 | `apps/mobile/src/lib/{liveAlerts.ts,livePosition.ts}` (+ `__tests__/LiveNoSignalBooked.test.ts`, 6 tests; `LiveSharingGaps.test.tsx` now covers the fallback), `__tests__/HealthReader.test.ts`, `docs/legal/drafts/phase-7/PRIVACY.md` | **MR7-05 (approved, message 21-13):** the "Live sharing has no signal" warning is booked with the phone's notification system 2 minutes after sharing starts and re-booked (same id: cancel, then book) at each accepted fix; it fires even if GPS stops or the phone pauses RunLime. Never booked past the link's expiry; cancelled when sharing stops; no position in it. If booking fails (notifications off) the app warns itself as before. Date trigger works on Android and iOS. Emulator check with location off mid-share: planned with the emergency-button round (needs a test follower). **MR7-06 (approved):** confirmed and pinned by a test: heart rate is requested only by the separate heart-rate option on the workout import, never with daily steps or plain workouts; privacy draft says so | Message 21-13 §2; review Part 2 | Mobile + legal draft | done; mobile 472/472 |
| C-41 | `apps/mobile/assets/graphics/profile-banner/` (new borderless logo @1x/2x/3x + README), `scripts/make-profile-banner-logo.py`, `apps/mobile/src/components/ProfileHeader.tsx`, `apps/mobile/src/lib/lightStatusBar.ts`, `apps/mobile/app/(app)/{profile.tsx,_layout.tsx}`, `__tests__/ProfileBanner.test.tsx` (7 tests), `MyStats.test.tsx`, `ProfileAndReport.test.tsx`, `scripts/android-phase7-steps.sh`, `.maestro/profile-header.yaml` | **Profile banner (replaces the inset plaque of 19-01):** dark `#0B1210` Profile title bar with white title and lime `#A3E635` back arrow, light status-bar icons while Profile is in front; directly under it a full-width edge-to-edge `#0B1210` band (~150 dp) with the borderless logo (centred, contain, max 440 dp so only the band widens) and the tagline as native text in `#94A3B8` (7.4:1); one accessible element "RunLime, Run, Discover, Belong"; identical in light and dark. Logo made only from the approved 9b4b2f8 @3x: 3 px outline cropped, corners filled with `#0B1210`, the shoe crop's faint rectangle softened (dark background pixels only); no redraw or recolour; reproducible byte-for-byte; README with source and output SHA-256 for the Main Reviewer. Emulator: edge-to-edge bounds check + shots at 360 dp, device width and 600 dp, light and dark, Android 14 and 16. iOS: built responsively (no Android-only code), not tested | Message 21-13 §1 | Mobile + asset | done; mobile 479/479; emulator pending |
| C-42 | `packages/shared/src/training/content/sessions.ts` (new), `workouts.ts` (optional per-step `cue` and `label`), `coachPlan.ts` (harder runs use library cue scripts), tests `librarySessions.test.ts` (14), `coachProgramme.test.ts`; mobile `app/(app)/{library.tsx,session-timer.tsx}` (new), `coach.tsx`, `run.tsx`, `_layout.tsx`, `src/lib/coachStore.ts` (`indoor`, `recordTimerSession`), `package.json` (`expo-keep-awake` ~57.0.2, already part of Expo 57), tests `CoachLibrary.test.tsx` (9), `SessionTimer.test.tsx` (8); `scripts/android-phase7-steps.sh` | **Workout library engine (21-11 §3).** Walk and run modules → guided run-screen sessions with the module's own rotated cues (pick-up, uphill/downhill, stride, last interval, halfway, finish) and the on-screen instruction per step; strength, mobility and indoor modules → circuit/mobility timer with cues at the exact second (exercise, rest, next up 10 s before, ten seconds left, last round, one halfway, finish), transcript, Voice off, Skip (skipped cues not spoken), Stop (asks, records nothing), screen kept on only while running, catch-up says only the latest cue; pool → no guided audio (CX-33). Coach strength days open a weekly-rotating circuit (level by block; chair circuit if not yet walking 30 min); rain-day swap June–December from the modules' `replaces` lists, counted done but never qualifying; pain after a timer session pauses Coach. Library screen hides long-term until 6 months (or advanced) and never shows event-only modules. CX-35 voice timing covered by shared and mobile tests; emulator shots of the circuit timer and a guided interval session added | Message 21-11 §3; CX-33, CX-35 | Shared + mobile | done; shared 351/351, mobile 496/496; emulator next round |
| C-43 | shared `coachTargets.ts` (new), `coachRules.ts` (paces, 7700 kcal/kg, resting MET, wording), `coachPlan.ts` (`paceKg` in set-up; `metAt`; `kcalPerMinute` = MET × kg / 60), `coachPack.ts` (weight-target section with worked 90 and 120 kg examples) + regenerated `docs/phase-7/coach/TRAINER-PACK.{md,pdf}`, test `coachTargets.test.ts` (11); mobile `coach.tsx` (pace choice, target line, re-plan caption, `ThirtyDayView`), `coachStore.ts` (`planLog`, `latestKg`, weekly re-plan in `thisWeek`, `plannedDays`, `actualDays`), tests `CoachTargets.test.tsx` (6), `Coach.test.tsx` | **Weight-based targets (21-11 §4).** kcal = MET × kg × hours everywhere (Coach estimates were 5 % higher before: ACSM litres × 5 kcal; now exactly the owner's formula). Pace 0.25 / 0.5 / 0.75 kg a week (schema refuses anything else; never above 1). Weekly target = minutes and kcal, capped at 300 min and at the person's own days × session length; when activity alone cannot reach the pace Coach says so in plain words, gives the activity-only kg range and says it gives no diet advice (doctor or dietitian). Re-planned each week from the latest weekly weight. 30-day view: planned (logged per week as the plan moves on) against actual (outings saved on this phone, plus ticked or timer sessions without one, never twice a day), by 7-day block, activity-only range (low end without resting energy) and the disclaimer. Lose-weight goal only. Leap day covered | Message 21-11 §4 | Shared + mobile + trainer pack | done; shared 362/362, mobile 502/502; 30-day screenshot with the next emulator round |

**Updates (20 Dec, after 2026-12-20-04):** WorkManager background reading is approved (every ~15 minutes, only while
steps are on, no location, battery note, off switch stops it at once). `main` (with the Phase 6 timer fix `32ea88d`,
the profile header and the Vite pin) was merged into `claude/phase-7-integration` at `ec5a2cc` with no conflicts; all
unit tests, typecheck, lint and the boundary check pass after it. **C-03 note:** with the dark panel gone the theme
picker had no visible effect, so it is hidden as well (the stored theme is untouched); see decision D-3 in
`docs/reports/PHASE7-LATEST.md`. **Known limit:** Android 9+ may hold back step-counter events from an app in the
background, so a WorkManager reading can come back empty; the worker then records the reason and never invents a
value. The real-phone check decides whether a foreground service is needed (decision D-2).

Later rows: merge conflicts, pgTAP or e2e failures found on the first runs, and Main Reviewer findings.

## 11. Daily steps fix plan (20-02 §4)

### 11.1 Requirements → how they are met

| Requirement (20-02 §4, 12-18-01 §2) | Plan |
|---|---|
| Health Connect Jetpack library, Android 9+ | `androidx.health.connect:connect-client`, the latest **stable** version pinned exactly. Free Google library, no account, no service receiving data. On Android 9–13 it needs the Health Connect app. On 14+ it uses the built-in Health Connect. |
| Step sensor fallback when Health Connect is missing or refused | Native read of `Sensor.TYPE_STEP_COUNTER`: register, take one value, unregister. Uses the **ACTIVITY_RECOGNITION** permission the APK already declares through `expo-sensors` (used today for steps during a run), so no new permission is added for the fallback. |
| Permission asked in context, reason shown | On the Daily steps screen, a plain sentence before each system prompt. Health Connect: "RunLime reads your daily step totals from Health Connect to show them on this phone. Nothing is uploaded." Sensor: "RunLime uses this phone's step sensor to count your daily steps. Steps stay on this phone." "Not now" keeps the screen usable. |
| Off switch kept | Codex's Disconnect stays. It also clears the sensor samples. The OS grant can only be withdrawn in Android settings, and the screen says so. |
| Personal only, no server storage | No Supabase call anywhere in the steps path (jest test asserts it). Samples stay in device storage per account (`steps.samples.<user id>`), up to 30 days, removed on Disconnect, sign-out (`forgetSteps`) and account deletion. Not in usage counts (Codex already skips the route). Not in the data export (nothing on the server). |
| Never on leaderboards or badges | `race_activity()` is untouched. Existing pgTAP for boards and badges must still pass. No steps field reaches `runs` or any RPC. |
| Steps during a tracked walk or run | Already there (`expo-sensors` Pedometer on the run screen). Unchanged; recheck on the emulator. |

### 11.2 Source choice (one source at a time, never added together)

1. Health Connect available (`getSdkStatus == SDK_AVAILABLE`) and `READ_STEPS` granted → daily totals from `aggregateGroupByPeriod(StepsRecord.COUNT_TOTAL)` by Trinidad and Tobago day. Health Connect removes phone and watch duplicates itself.
2. Health Connect needs installing or updating (Android 9–13) → offer "Install Health Connect" (opens the Play Store page, a free app, no payment), or "Use this phone's step sensor instead".
3. Health Connect refused, or the user picks the sensor → step sensor, if the phone has one and ACTIVITY_RECOGNITION is granted.
4. Neither → "Steps aren't available on this phone" with the reason. The rest of the app is unaffected.

The screen always shows the source: "From Health Connect" or "From this phone's step sensor".

### 11.3 Step sensor: what it can and can't do (honest limits)

| Fact | Consequence | Handling |
|---|---|---|
| The counter counts every step since the phone last restarted, even when RunLime is closed | Steps between two app opens are never lost | Store samples (time, counter value). Steps = the difference between samples. |
| RunLime only reads it while the Steps screen is open (no background service, as Codex designed) | If two samples are on different days, the split by day is unknown | Steps go to the day of the later sample, and the earlier day is marked **"partial"**, using the existing `partial` flag in `stepHistory`. Opening the app once a day gives near-exact days. |
| A restart resets the counter to 0 | Steps between the last sample and the restart are lost | Detect it (value lower than the last sample, or boot time changed). Start a new baseline and mark that day partial. |
| No history before the first sample | The first day shows only steps since connecting | Text: "Counting starts today." |
| Some phones have no step sensor | No fallback | Shown as unavailable (11.2, step 4). |

**Option for you (not in the plan unless you say so):** a light periodic sample through Android WorkManager, about every 15 minutes with no location. Days would then be near-exact without opening the app. The cost is a background job and a little battery, so it needs your decision.

### 11.4 Work items

1. **Native (Kotlin):** Jetpack client wrapper (`sdkStatus`, request `READ_STEPS` through the Health Connect permission contract, aggregate by day); `stepSensor()` (available? read one value plus boot time); move the workout, distance and heart-rate reads to the same library (one API, which also makes **watch workouts** work on Android 9+; logged as part of C-01, so tell me if you want workouts left on 14+ only). Manifest: the Health Connect `queries` entry and the permissions-rationale activity for Android 9–13; the existing usage activity for 14+.
2. **Build settings:** the Jetpack library needs a minimum Android version of API 26 (Android 8). If Expo's default minimum (lower) blocks the build, I'll either keep the minimum and guard the code (preferred: no phones dropped), or ask you before raising it to API 26.
3. **JavaScript:** C-02 (source choice, explanations, labels, sample store, partial days) and C-08 (legal draft).
4. **Shared logic (pure, tested):** `sensorDays(samples, now)`: differences, restarts, midnight in TT time, the 30-day window, leap day, impossible values (a negative or huge jump is rejected, not counted).
5. **iOS:** Codex's HealthKit code is unchanged; there's no iOS build. Stated as not tested.

### 11.5 Tests and verification

| Layer | Checks |
|---|---|
| Shared (vitest) | `sensorDays`: one day, gap across midnight (partial), restart, first sample, 30-day cut, 29 Feb, rejected jumps; `stepHistory` unchanged results for Health Connect data |
| Mobile (jest) | Source choice for all four cases; explanation shown before each prompt; "Not now"; Disconnect clears the goal and samples; sign-out and account switch clear them; **no Supabase call** in the steps path; no step value in any upload payload |
| Native compile | Android Gradle build of the app with the module, in GitHub Actions (the existing `android-ui-check` "github-build" route: x86_64, debug-signed, **never distributed**). That is an emulator test build, not an EAS build or a test APK for you. Say if you want even that held back. |
| Emulator | **Android 14 image** (built-in Health Connect): permission explanation → grant → screen shows Health Connect as the source (empty data shows "unknown", never 0) → Disconnect. **Android 10 or 11 image** (no Health Connect app): falls back to the sensor path; the emulator has no real step sensor, so check the "no sensor" message and that nothing crashes. Screenshots light and dark. New Maestro flow `steps.yaml`. |
| Not checkable on an emulator | Real step totals, phone plus watch duplicates, accuracy against another app. **These need your Redmi.** |
| Regression | Phase 6 run check (steps during a run), lock screen, `race_activity` pgTAP, security baseline 024 |

### 11.6 Your Redmi's Android version

**Not known from here.** The repository and reports don't record it, and the in-app feedback stores the phone model but not the Android version (as far as I could see). Please check **Settings → About phone → Android version** and send it.
- If it's **14 or later**, Health Connect is built in.
- If it's **9–13**, you'll be offered the free Health Connect app, or you can use the step sensor.

The Redmi Note 13 series shipped with Android 13 and has had Android 14 updates, so either is possible. **Low**

### 11.7 Updated estimate (Claude Code time)

| Step | Days |
|---|---|
| Integration as in section 7 (merge, pgTAP, e2e, emulator, PR) | 4.5–6 |
| Steps fix (native, JS, shared, tests, emulator flow) | 2–3 |
| C-03 `ProfileStyle`, C-04 Coach guard, docs C-07/C-08 | 0.5 |
| Main Reviewer findings | unknown (estimated after the review) |
| **Total** | **about 7–9.5 working days**, plus your Redmi test. EAS: 1 build plus 1 spare, only after approval. |

The order stays: Phase 6 timer fix on `main` → integration branch → this work → Main Reviewer review → your approval → merge, staging, APK. **Medium**


---
Sources read: `owner-inbox` `cc289de` (context, INBOX, history 14-04, 18-01, 19-01, 19-02, 20-01, brief v1+v2); `main` `9491b9d` (CLAUDE.md, `docs/reports/LATEST.md`, migrations, 024 test, export function); `codex/phase-7-logic` `1245f18` (README, INTEGRATION, PRIVACY-REVIEW, PERSONAL-COACH, the diff of all 119 files, all 9 migrations, pgTAP 056–059, the native module). I did not read the ChatGPT branch (CLAUDE.md), and I ran no tests. Version 2 adds: `owner-inbox` `262cc76` (20-02, 20-03); `main` `26738fa` (INTEGRATION-CHECKLIST); Codex `healthReader.ts`, `stepPrefs.ts`, `steps.ts`, the Kotlin module; `app.config.ts` on `main` (the `expo-sensors` motion permission).
