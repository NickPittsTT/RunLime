# RunLime — Progress

**Last updated:** 2026-12-11 (Phase 4 + 5 phone test on 11 Dec: **not approved**, fixes on `phase-4-5` and a retest list; Phase 6 re-planned as **everything before the pilot**, built by 31 Dec, owner testing 1–10 Jan, pilot mid to late January 2027; **no phase approved since Phase 3**)

## Phases

| Phase | Scope | Status | % |
|---|---|---|---|
| 0 | Questions, architecture, data model, screens, brand, costs | Approved by owner (rev 2) | 100% |
| 1 | Setup, environments, auth + 18+ age gate, roles, RLS, seed, legal drafts | Approved by owner (2026-10-11) | 100% |
| 2 | Events: organiser portal, admin approval, onboarding, calendar, event page, public web | **Approved by the owner (17 Oct 2026)** after phone checks C1–C5 | 100% |
| 3 | RSVP, followers, clubs (leaders, approvals, requests, turnout), runner level, profile photos, notifications/broadcasts, attendance dashboard | **Scope approved by the owner (2026-10-18)**; all 6 slices built, deployed to staging; **Approved by the owner (31 Oct 2026)** | 100% |
| 4 | GPS check-in | Built on branch `phase-4-5`, deployed to staging; **owner phone test 10–11 Dec 2026; not approved** | 90% |
| 5 | Run tracker, history, totals | Built on branch `phase-4-5`, deployed to staging; **owner phone test 10–11 Dec 2026; not approved** | 90% |
| 6 | Community times, activity + club leaderboards, verified runners, finisher card + sharing, reporting/blocking, **6.7 Instagram-style photos** (galleries, profile grid, following feed, likes, comments; post-moderation), **6.8 new logo/icon** (after design approval), **6.9 achievement badges** (bragging rights only; owner 11 Dec, message -06) → pilot mid to late January 2027 (owner, 11 Dec). Plan: `docs/phase-6/PLAN.md` | Plan updated 11 Dec; building on `phase-6` from 11 Dec (owner confirmed in chat): 6.1 and 6.2 built, 6.7 server + admin built (app screens next); nothing reaches main/staging before the Phase 4+5 approval | ~25% |
| 6b | ~~Race photo sharing after the pilot~~ → **moved into Phase 6 as slice 6.7** (owner, 11 Dec 2026; post-moderation, no admin pre-approval). `docs/plans/C4-RACE-PHOTOS.md` kept for its decisions on check-in, retention and metadata | Merged into 6 | — |
| 7 | Plans/entitlements, store subscriptions, organiser payments, settings, support inbox, audit UI | Not started | 0% |
| 8 | Hardening, store readiness, TestFlight + Play closed test | Not started | 0% |

## Phase 1 checklist

- [x] Phase 0 rev 2 docs + CLAUDE.md + BACKLOG.md in the dedicated repo
- [x] Monorepo (pnpm + Turborepo), shared rules package, Direction A tokens
- [x] Age rule (18+) as a shared rule + unit tests
- [x] Database: foundation, identity, organisations/events/clubs, audit, data export, legal settings migrations
- [x] Auth hooks: before-user-created (18+), custom access token (roles)
- [x] RLS + MFA-gated admin helpers; pgTAP suite (age, RLS, roles/MFA, organisations, audit, clubs/settings, deletion, RLS coverage, export)
- [x] Edge Functions: emergency-contact (AES-256-GCM), export-user-data
- [x] Dev seed (all roles, TOTP for admins, 20 sample events), refuses production
- [x] Legal drafts (8 documents) + store requirements checklist + sync script
- [x] Web portal: sign-in (age gate first), complete profile, account (export/delete), organiser application, admin MFA, organisers queue, users, clubs, legal/support/delete pages
- [x] Web E2E (Playwright) all green — 10 tests, desktop + phone viewport
- [x] Mobile app: age gate first, email/Google/Apple sign-in, profile & privacy, emergency contact, export, delete (bundles for Android + iOS)
- [x] Mobile unit tests (Jest) — 13 tests
- [x] CI (GitHub Actions) green on GitHub: lint, typecheck, unit, pgTAP, web E2E; database deploy workflow (staging auto, production manual)
- [x] **Approval run:** CI run #6 on commit `0d61553` (all jobs green): https://github.com/NickPittsTT/RunLime/actions/runs/38162201374
- [x] README (setup, env vars, deployment), .env.example, bootstrap-super-admin script
- [x] Phase 1 review report (`docs/phase-1/REVIEW.md`)

## Phase 2 checklist (approved 2026-10-18)

**Task 1: Android development build on the owner's phone**
- [x] Expo project linked (`ca1a5ee2-b15a-488d-b123-8fd075db8be1`), `expo-dev-client`, EAS development profile (APK, debug key)
- [x] "Mobile dev build (Android)" workflow (EAS free tier; uses `EXPO_TOKEN` from GitHub secrets)
- [x] Owner: `EXPO_TOKEN` secret added
- [x] Owner: staging variables and secrets, plus emergency-contact key v1 in Supabase secrets
- [x] Staging deployed: 7 migrations, 3 Edge Functions, 8 legal drafts (no seed data, no test accounts)
- [x] Auth configured on the Free plan: Before User Created hook (probe: no DOB → 403, 17-year-old → 403), Custom Access Token hook, TOTP MFA on, 6-digit OTP valid 10 min, app redirect URL
- [x] Emergency-contact key verify on staging: `currentKey: ok`, 0 undecryptable
- [x] 6-digit code email template applied on staging (after the owner set up Gmail SMTP, Option A)
- [x] Staging `legal.support_email` = runlimett@gmail.com (placeholder until there's a domain)
- [x] Email delivery via Gmail SMTP: **owner-confirmed 2026-10-15** — "Your RunLime sign-in code" with 6 digits arrived in the runlimett@gmail.com inbox (Supabase accepted it with HTTP 200 at 16:24 UTC). Earlier failures were because the new app password hadn't been saved
- [x] First Android staging APK built (EAS build c1e4f42a, commit 290f8b3, 2026-10-15). Earlier failures fixed at the cause: babel-preset-expo not declared; splash image missing; workflow step syntax error
- [x] **Phone test PASSED (owner, 2026-10-15)** on the staging APK: every step in sections A, B, C and E. Confirmed: 18-tomorrow blocked (step 3) and still blocked after force-close (step 4); code email → "Hi" + Private (7–9); emergency contact reloads (11); data export contains the profile (12); both test accounts deleted, staging clean (16–18). Only the legal links failed, as expected until the staging website is deployed
- [x] Second staging APK built (2026-10-15, 18 min): Google sign-in + `STAGING_WEB_URL`. APK signing SHA-1 printed from the real APK = `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (matches the Google Android client)
- [x] **Task 1 COMPLETE (owner, 2026-10-15):** Section D (Google sign-in) and all Help & legal links passed on the second APK (greeting shows the owner's name; legal pages show name + support email, no address)
- [x] Staging super admin: runlimett@gmail.com (created with Google sign-in), granted by the new "Bootstrap super admin" workflow (run #1 green). Owner sets up TOTP at `/admin/mfa`
- [x] Decisions: maps = MapLibre + OpenFreeMap (free, no card); ride-share navigation + age gate auto-advance (Phase 2); uploaded profile photos (Phase 3)

**Platform**
- [x] Workflows moved off Node 20 (checkout@v5, setup-node@v5, pnpm/action-setup@v5, upload-artifact@v6, supabase/setup-cli@v2)
- [x] Web host: Cloudflare Workers via OpenNext. Next.js pinned to 16.3.8 (adapter limit; 16.4 in BACKLOG). The full web E2E suite passes on Cloudflare's runtime locally; CI now runs E2E on that runtime
- [x] "Deploy database" skips cleanly until the staging secrets exist
- [x] Legal pages render Markdown tables; Privacy Policy names Cloudflare as the web host
- [x] "Deploy web" workflow (Cloudflare Workers Free): skips until configured; free-plan size check; smoke test; points Edge Function CORS (`ALLOWED_ORIGINS`) at the site
- [x] Worker minified: 2.85 → 2.52 MiB compressed (82% of the free 3 MiB limit); CI fails above the limit. Web E2E 10/10 on the minified build on Cloudflare's runtime (local)
- [x] Owner: Cloudflare account (Free), subdomain `runlimett`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (token rolled once after exposure; the new one works)
- [x] **Staging web live (2026-10-15):** https://runlime-web-staging.runlimett.workers.dev — Deploy web run #3 green: 2.52 MiB, smoke test `/`, `/legal/terms`, `/legal/privacy` → 200, Edge Function `ALLOWED_ORIGINS` set to the site
- [x] Owner: `STAGING_WEB_URL` saved (2026-10-15); owner confirmed the site works on their phone and Terms shows the operator name + support email, no address

**Phase 2 feature work**
- [x] Database: RunLime listings, distances, co-organisers, media + sponsors, change history, duplicates, race suggestions, write RPCs, Phase 2 settings; pgTAP 136 passing. Deployed to staging (Deploy database green on `19c6642`)
- [x] Admin (web): events queue, create event (RunLime listing or organisation), review, postpone/cancel, duplicate, history, suggestions, settings editor
- [x] Organiser portal (web): dashboard, editor with map pin + route (tap or GPX), submit, postpone/cancel, duplicate, flyers/photos, sponsors, co-organisers, organisation settings + team
- [x] Public web: landing, `/races` month calendar + filters, `/e/[slug]` with not-affiliated + minors notices, `.ics`, share. Deployed (Deploy web green on `19c6642`; Worker 1.78 MiB after switching to webpack)
- [x] App: ride-share navigation (top bar, side menu, Start run, no tabs), age gate auto-advance, month view + list, search, filters, near me, map, race page + full-screen map, onboarding, suggest a race, offline copy. Jest 42 passing
- [x] Web E2E 12/12 on Cloudflare's runtime (local)
- [x] Phase 2 review + owner test script: `docs/phase-2/REVIEW.md`
- [x] Staging APK with the Phase 2 app (EAS build 8d7c4e0d, commit `a062a57`): https://expo.dev/artifacts/eas/FPu2CbE7olEam07BXsIEFCKFPayn05KoGi7kUUhUHp0.apk
- [x] CI bug fixed: web "Download my data" ignored a tap made before the page was ready (failed runs 82 and 95). Button now disabled until ready; 24/24 repeated runs pass
- [x] **Compliance additions (owner, 2026-10-17):** Refund Policy (`/legal/refunds`, setting `payments.refund_processing_days` = 10); Privacy Policy cookies section + corrected provider list (Gmail, OpenFreeMap; planned services marked); visible map credit with links on every web and app map; third-party services register (`docs/operations/THIRD-PARTY-SERVICES.md`); rules in CLAUDE.md: Premium cancel as easy as subscribing with no confirm-shaming (Phase 7), unsubscribe link on all marketing email, strictly necessary cookies only, register before any new service. Attorney flags added (cookie banner; refund on organiser cancellation; consumer-rights wording)
- [x] **Owner Phase 2 test (2026-10-17):** A, B and most of C passed. Failed: status changes not reaching the app
- [x] Root cause found from staging's change history: the admin **Publish** button undid each postponement/cancellation (57 s and 7 s later). Fixed in the database (review_event) and the admin page; app status banners, refresh and offline labels added; tests on every layer
- [x] Review fixes 2–8 (list/map switch, filter summary, admin events page, Add organisation, listing flyer permission, select/clear all, account-saved preferences, fun walk) + refund-after-live setting. "Test 1" not found on staging (no event with that name or containing "test"); nothing deleted
- [x] Re-test build: staging APK https://expo.dev/artifacts/eas/XMsbXyhkSdIU9TLQG4f8F78XaKFVjtGaHmGiM-gU58Q.apk (EAS build 2a28da77, commit `c59d427`). CI, Deploy database (migration 20261017000200) and Deploy web green on `c59d427`
- [x] **Owner re-test (2026-10-17):** items 1, 2, 4, 5, 6, 8 passed; 7 deferred; refund option A (100%) kept. Failed: website map blank on a phone browser
- [x] Website map fixed (root cause: maplibre-gl.css `position: relative` beat Tailwind's layered `absolute` utilities, map box 0 px); phone-viewport E2E added. Reason boxes: minimum shown, live count, clear error
- [x] Audit before going private: no secrets or personal data in the repo or history (one first-name mention removed from PROGRESS); logs print no secrets; gitleaks blocks secret-like values in CI; Actions minutes cut (CI once per commit, docs-only skipped, deploys path-filtered and CI-gated, Android builds don't wait). Report: `docs/operations/SECURITY-AND-ACTIONS-AUDIT.md`
- [x] **Owner final re-test (2026-10-18):** everything passed except postponing to a new date (the new date wasn't shown)
- [x] Root cause from staging's history: the new date overwrote the race's date and the original was discarded, so nothing could say "Postponed to". Fixed: `events.original_starts_at` keeps the original; app list cards, race page and month view show "Postponed to <date, time>" with the original struck through; "Back on" restores the original date. pgTAP 015, Jest, Playwright end-to-end. CI run #113 green on `9495f05`: https://github.com/NickPittsTT/RunLime/actions/runs/39077821831
- [x] Earlier fixes confirmed deployed: reason box + website map (`c5604be`, CI run #110 https://github.com/NickPittsTT/RunLime/actions/runs/39072081100, Deploy web run 39072404213)
- [x] Final build: EAS build 5d8970b0, https://expo.dev/artifacts/eas/j3POv-qs8USo_a0i1yR-7ChnPAuGXaYxaJ4m2nsGNOA.apk; Deploy web run 31 and Deploy database run 54 green on `9495f05`
- [x] **Phase 2 approved by the owner (17 Oct 2026)** after phone checks C1–C5 passed on that APK (new date shown, original struck through, banner and calendar correct, "Back on" restores the original date). Item 7 (saved preferences after reinstall) moves to the start of Phase 3 (slice 0)
- [x] PSCU race date restored to 31 Oct 2026, 6:00 AM (owner's one-time permission, 2026-10-18): "Correct event date" workflow, reason recorded in the audit log; see the Phase 3 checklist
- [x] Owner: refund option A (100% after the listing has been live) kept

## Phase 3 checklist (current; scope approved 2026-10-18)
Owner decisions: push = Expo Push + Firebase Cloud Messaging (inbox first, then push); organiser messages 3 per race per 7 days and 10 in race week, admins exempt (settings; owner 2026-10-30, was 2); club turnout hidden below 5 (setting); RSVP Going / Maybe / Not going. One slice at a time, CI green before the next; APK after slices 2, 4 and 6. Only the owner approves the phase.
- [x] Google Play policy recheck (UGC, profile photos, social, notifications), with sources: `docs/phase-3/POLICY-CHECK.md`
- [x] Slice 0: item 7, saved welcome preferences survive uninstall/reinstall (test; CI #114 on `23279f6`)
- [x] Slice 1: runner level + profile photos (location data stripped, report, admin removal queue, audit) — CI #115 on `9a67519`; deployed (web #32, database #55)
- [x] Slice 2: RSVPs (adults/children counts) + My races — CI #116 on `227ae53`; deployed (web #33, database #56); APK EAS build d9d2ae89
- [x] Slice 3: followers (private by default, requests, block, report; passport + races attending) — CI #117 on `99c242d`; deployed (database #57)
- [x] Slice 4: clubs (leader approval, new-club requests, primary club, turnout below 5 hidden) — CI #118 on `b65c60d`; deployed (web #34, database #58); APK EAS build 07af4e39
- [x] Slice 5: organiser attendance page — CI #119 on `95c8b5d`; deployed (web #35)
- [x] Slice 6: notifications (inbox, then push; postponed-to, cancelled, day-before, organiser messages with limit) — CI #120 on `e18d12a`; deployed (web #36, database #59); APK EAS build d880d4b5. Push stays off until the owner's Firebase setup (`docs/phase-3/FIREBASE-SETUP.md`)
- [x] Privacy Policy (draft4) + Moderation Policy (draft2) + Terms (draft5) updated; attorney flags in each
- [x] `docs/phase-3/RETEST.md` phone checks per slice
- [x] Firebase push set up (2026-10-18): project `runlime-a3849` (Spark, Analytics off), Android app `tt.runlime.app.dev`, `GOOGLE_SERVICES_JSON` in Expo (preview), FCM V1 key uploaded by "Upload FCM key" (FCM-only Expo credentials record, no keystore), secret deleted, Configure push green
- [x] **Final Phase 3 APK:** EAS build c96497e9, commit `47c7cbd` (CI #125), Firebase config in the APK confirmed (project `runlime-a3849`), signing SHA-1 unchanged: https://expo.dev/artifacts/eas/G_euHwOUZLEUh8J3xPID2DEIkUh139fSVI6l15Qsiwk.apk
- [x] Owner retest on c96497e9 (2026-10-18): slices 0–5 and the slice 6 inbox passed; **6.9 phone notifications failed**
- [x] Cause found (staging data, not guesswork): no push token was stored when any notification was created (26 notifications in 48 h, 0 handed to the dispatcher). The app registered a token only from the explainer; sign-out removed it and nothing re-registered it (the follower/club slices switch accounts). Also fixed: normal FCM priority (Doze), channel created only on that path, no foreground handler, ticket errors ignored, receipts never checked
- [x] Fix round: phone re-registers whenever signed in + allowed (start, sign-in, token change); honest "On"; high-importance `race-updates` channel created at start; FCM high priority; foreground banners; ticket errors logged and receipts checked 15 min later (`push_receipts`); keyboard padding on every screen + errors clear while typing (live count on reports); photo picker line; admin report alerts (bell + phone at once; email: child safety immediately, others daily 07:50 — `docs/phase-3/ADMIN-ALERTS-SETUP.md`, needs the owner's Gmail app password as a GitHub secret); club leadership (who will lead, proposed leader on approval, leader notified, leader names on the club page). Read-only "Staging diagnostics → push" check added
- [x] Fix-round APK: EAS build a90e523c (commit `11be7a2`, CI #132; deployed web #37, database #62): https://expo.dev/artifacts/eas/UjmOq-8OOhMBJ65bbJO5LyQ0j5rTd1xQ0O9CMf7ANv8.apk
- [x] Owner retest on a90e523c (2026-10-30): F1.1–F1.3, F1.5, F2 (except the report box), F3.1, F4.1–F4.3, F5.1, 6.4, 6.6, 6.7 passed; failed: F1.4, 6.11 (signed-out phone still notified), report box, "Finish setting up", organiser team, Start run overlap, Google chooser, silent notifications
- [x] Retest round 3 fixes (2026-10-30): push tokens tied to the sign-in session (server stops sending when a sign-in ends; sign-out/deletion detach, retried offline; pgTAP 025); keyboard keeps growing boxes visible; specific sign-up errors (taken nickname); organiser Team section explains owner-only adding; Start run padding; Google chooser every time; `race-alerts` channel (sound + heads-up); runners pinned to ubuntu-24.04; message limits 3 per 7 days / 10 in race week / admins exempt (C1); Private-account photos hidden from non-followers (C2, Privacy draft5, Moderation draft3); pgTAP 026. Report: `docs/reports/LATEST.md`
- [x] Owner retest round 3 (31 Oct): R1, R3–R8 passed; R2 (keyboard) and R9 (Public photo) failed → fixed (R2: layout bug under the header, verified on an Android emulator; R9: privacy saves at once, profile re-checks, private photo storage)
- [x] R9 passed on the current staging APK (owner, 31 Oct)
- [x] Incident 31 Oct closed: scanner false positive, no key exposed (owner verified); guards + credentials rule added
- [ ] Round 4 APK (from `phase-3` only, after the Expo build allowance resets on 1 Nov): R2 full retest + quick R9 recheck (photo storage ships with it)
- [x] **Phase 3 approved by owner, 31 Oct 2026** (21:35 Port of Spain): R2 passed and R9 passed on the owner's phone with round-4 APK (EAS build 95784967, commit `27e2a0c`).
- **Owner tasks still open (not blocking the approval):**
  - [ ] Switch on Dependabot alerts + security updates (Settings → Advanced Security)
  - [ ] Restrict the Firebase Android API key (Google Cloud console; Android app + SHA-1 restriction)
  - [ ] Backup keys (SECURITY-PLAN §7.1). **Reminder (10 Dec): not redone yet.** The workflow now uses age 1.3.1 (handles `age1pq1` post-quantum keys) and holds real backups (`REAL_BACKUPS_ALLOWED: 'false'`) until the owner confirms the redone keys
  - [ ] Make the repo private in the documented order (SECURITY-PLAN §7.2)
  - [ ] `SUPABASE_ACCESS_TOKEN`: replaced by the owner on **11 Dec 2026** (staging project only; earlier tokens deleted). Verified 12 Dec (Management API HTTP 200). **Expires about 10 Jan 2027; renewal reminder Sun 3 Jan 2027** (see item 8 below)
- [x] **Palette unchanged (owner correction, 11 Dec 2026):** lime `#A3E635` stays. Only the half-lime image in the app icon/logo is replaced, with new artwork after design review and owner approval (slice 6.8); the current icon stays until then. Current icon/logo uses: `docs/reports/2026-12-10-0955-fresh-apk-and-maintenance.md` §IR-001
- [x] **Owner decisions on IR-002 (11 Dec 2026, message -06):** badges in the pilot as slice 6.9 (First Stride, Road Regular, Century Club, Race Regular, Long Run 21K; no PB badge; counted tracked runs + non-voided check-ins, admin-confirmed labelled; server-side award/revoke, audited, settings; hideable; no value; never ranked; export + deletion); medal icons on leaderboard ranks 1–3 (owner-accepted risk); "no prizes or rewards of value (digital badges and rank icons are recognition only)" in CLAUDE.md, Terms and Community Guidelines drafts and the review pack; PBs as "Tracked" stats; tagline "Run • Discover • Belong" approved. Reviewer record: `docs/design/reviews/` on `design/in-app-graphics` (IR-002, IR-002A, dispositions). STRIDE implementation still **not authorised**; badge art from the Graphics Designer after review, text labels until then
- [x] **Owner answers, 12 Dec 2026 (message 2026-12-12-01):**
  1. Re-test with the current APK (EAS 1e3d941c); the run-page fix (`0eee879`) rides on the next APK, no extra build now.
  2. Pilot notice (D11) **approved** as drafted; version `pilot-2026-12-12-v1` (set on `phase-6`).
  3. Support messages kept **12 months after they are closed** (setting `support.retention_months`, daily deletion; Privacy draft filled).
  4. Leaderboards count **GPS check-ins only** (admin-added ones never); badges count admin-confirmed check-ins, labelled.
  5. Lock-screen live stats: **free, never Premium**; option A built on `phase-4-5` (rides on the next APK).
  6. Token: owner renews on **Sun 3 Jan 2027** with the longest expiry; weekly token checks every Monday in January (Staging keep-alive; January-only schedule, monthly again from February).
  7. Backup keys: owner checking whether the master key is saved; real backups stay held until he confirms.
  8. decode-uri-component: **shim done** (security exception closed; SECURITY-PLAN §5).
  9. Blocked-words filter on captions and comments: **yes** (starter list in settings, whole-word matching; rate limits already on). On `phase-6`.
  10. Instagram Stories button: **skipped** (the share sheet covers it).
  11. `PHOTOS_PURGE_SECRET`: **approved** (this one function secret only); created when Phase 6 reaches staging (see the report).
  12. Pilot race (D1): still pending (owner waiting on a friend).
  13. Photos must be RunLime's own, not an Instagram look-alike: race-centred redesign on `phase-6`, `docs/phase-6/PHOTOS-DISTINCTIVENESS.md`; reaction (Like / Cheer / shoe) is the owner's choice after he tries it.
- [ ] **IR-15 (app defect, Claude):** static `headerTintColor: colors.forest` (2.08:1 on the dark background) in the root, `(app)` and `(auth)` stacks; fix planned through `useTheme()`; now part of the before-pilot list (`docs/phase-6/PLAN.md` §2, rides with 6.0)
- [x] Owner decision (2026-10-30): profile photos on Private accounts are **not** visible to non-followers (initials instead); admins see them in Reports
- Repo stays **public** until the build is done (owner, intentional)
- Audit entries can now carry a reason (`audit.log.reason`, set by functions through `runlime.audit_reason`). First user: `ops_correct_event_start` (service role only, "Correct event date" workflow), used once for the PSCU date with the owner's permission

## Security hardening (owner request, 2026-10-24) — `docs/operations/SECURITY-PLAN.md`
- [x] 1. RLS/grant/policy baseline (pgTAP 024, 12 checks, mutation-tested) + Supabase Security Advisor (splinter) in CI, fails on ERROR; hosted advisor after DB deploys. Fixed: SECURITY DEFINER view, over-broad default grants (incl. TRUNCATE), trigger functions callable via /rpc, `has_role` revealing admins, `setting_int` exposing private settings. CI #133
- [x] 2. Secret scan of the built web bundle (CI + before each staging deploy) and every APK (Mobile build logs); tested with planted secrets
- [x] 3. `pnpm audit --audit-level=high` in CI; Dependabot config; patch policy (critical 72 h). Fixed CRITICAL Next.js RCE (16.3.8 → 16.4.3); two documented exceptions (Expo CLI only), review 2026-11-23. **Owner:** switch on Dependabot alerts + security updates (Settings → Advanced Security)
- [x] 4. Security plan: control inventory with evidence, risk register (R1–R18), MASVS v2 + ASVS 4.0.3 mapping
- [x] 5. `docs/operations/INCIDENT-RESPONSE.md`
- [x] `SUPABASE_ACCESS_TOKEN` replaced by the owner (2026-10-30; staging project only); Deploy database #64 applied the hardening migration; hosted advisor 0 ERROR; read-only staging baseline check 8/8 (Staging diagnostics → security-baseline)
- [ ] 6–7 Before pilot (owner decisions): backups (§7.1), repo private in the documented order (§7.2)
- [ ] 8–9 Before public launch: Turnstile, rate limits, CSP, WAF (needs custom domain); production project + guards (§7.3–7.4)

## Phase 4 notes (owner requirements, 2026-10-18; do NOT build before Phase 4)
**Pin safeguards**
- Satellite layer on the create-event map: **owner decision 31 Oct 2026: option D for the pilot (no layer)**. Instead, an "Open in Google Maps (satellite)" link beside the pin (organiser create/edit + admin review; keyless Maps URL; only the pin's coordinates sent, when tapped; in the register). **Before public launch: revisit option A (Esri World Imagery) or B (Mapbox Satellite) if wrong pins turned up in the pilot.**
- Warning when the pin is more than 1 km (setting) from the geocoded venue.
- Admin "Pin checked" tick required before approval.
- Record failed check-in attempts: location rounded to 3 decimal places, accuracy, time, event; deleted after 30 days (setting); add to the Privacy Policy.
- "I'm here but can't check in" button → admin queue.
- After a pin or radius change, automatically re-test that event's failed attempts; passes become check-ins marked "approved after correction", audit-logged.
- Admin manual approve with a reason.
- Optional finish pin.
- After the pilot: cluster alert when 3+ failed attempts come from the same area.

**Address lookup**
- Venue/address search that drops the pin: Nominatim, with a Search button (no type-ahead), OSM attribution, max 1 request/second. **Recheck Nominatim's current usage policy at Phase 4 start** and add it to the third-party services register + Privacy Policy before use.
- Match precision shown: exact place / street only / town only; town only forces manual placement.
- "Pin is on the start line" tick required to publish.
- "Use my current location" button.
- Saved venues reuse confirmed pins.

**Settings decided (owner, 31 Oct 2026)**
- Radius **500 m** (`checkin.radius_m`; admins may override per event).
- Window **1 hour before to 3 hours after** the start (settings); follows a postponed race's new date.
- Location permission for check-in: **only while the app is open**.
- Failed attempts: location rounded to 3 dp, accuracy, time, event; deleted after **30 days** (setting); in the Privacy Policy.
- Check-ins count toward "races attended" (Phase 6 boards).

## Phase 4/5 rollout order (owner, 31 Oct 2026)
- Phase 4/5 is **not** on staging. Order: round-4 APK (phase-3 only) → owner's R2 retest → when the owner says R2 passed: deploy Phase 4/5 database + website together → emulator mock-location check → combined Phase 4+5 APK (max 3 Expo builds before asking).

## Phase 5 notes (owner decisions, 31 Oct 2026)
- Routes private by default. If a route is ever shown to others, the first and last **200 m** are hidden (privacy zone, setting).
- Calories: optional body weight stored **on the phone only** (never sent); without it, a general estimate labelled as such.
- Steps: phone step counter; permission asked at the **first run start**, not at app start; the run still works if refused.
- Premium: tracker free for everyone until Phase 7, behind an entitlement check (`feature.tracker`).
- Auto-pause on by default; the user can turn it off.
- Run data kept while the account exists; GPX export per run; in export-user-data; deleted with the account.
- Phase 8: Google Play foreground-service (location) declaration + demo video (STORE-REQUIREMENTS.md).
- One combined phone-test APK for Phase 4+5; at most 3 Expo builds on Phase 4+5 before asking the owner.

## Phase 7 notes (owner direction, 11 Dec 2026, message -08; plan only)
- Direction: `docs/phase-7/DIRECTION.md`. Free core (leaderboards, badges, basic tracker, safety, privacy, data download never paywalled); Premium extras (full history beyond 90 days, analysis, unlimited reminders, PB trends, card designs, GPX, sponsor-free); proposed US$3.99/US$24.99 with a 30-day trial (A/C recorded); organisers: free listings + paid Featured (TT$100 Basic to be retired, owner to confirm), free during the pilot and first season; direct sponsorships only, no ad networks or SDKs. Prices decided after the pilot. Nothing built
- Open: lock-screen stats free (A5.3) or Premium; decide before A5.3 is built

## Phase 8 notes
- **Signing:** staging is signed with the public React Native debug keystore. Production needs its own private signing key, a **new Google sign-in Android client** (production package + production / Play App Signing SHA-1) and a production Firebase app + FCM key. Tracked in `docs/legal/STORE-REQUIREMENTS.md` (Google Play #18).
- Custom domain reminder before Phase 8 (owner, 2026-10-15).

## Phase 1 approval items (owner, 2026-10-11)
- [x] a. CI fully green on GitHub, including web E2E (see the latest run in the Phase 1 review)
- [x] b. Root cause of the failed mobile test found and fixed at the cause (warm-up render, default timeouts restored; 25/25 randomised runs)
- [x] c. Moderation Policy: 48-hour review target, child-safety reports first
- [x] d. Emergency-contact key backup and rotation procedure + verify/rotate tooling (`docs/operations/EMERGENCY-CONTACT-KEY.md`)
- [x] e. PROGRESS.md and Phase 0 overview updated with the owner's answers
- [x] Phase 2 plan prepared (`docs/phase-2/PLAN.md`): Android dev build first, phone test script, accounts/keys list.
- [x] Final pre-approval checks: corrected PowerShell key command; exactly-18-today / 18-tomorrow tests on every layer + phone script; Terms: false DOB is a breach and grounds for closure; domain + email service recorded as required before closed testing with others.

## Waiting on the owner
1. Legal details on staging: **done (2026-10-15).** Operator name and child-safety contact email entered by the owner; support email = runlimett@gmail.com; `legal.website` = the staging site URL (set by Claude). Deploy web now checks the live legal pages for any "not yet set" placeholder. Still to do: the child-safety contact person's **name** goes in Play Console at store submission (Phase 8); the operator address stays optional and non-public.
1a. Cloudflare: items 15–18 done (2026-10-15).
2. Google Android OAuth client (item 13): **done by the owner on 2026-10-15** (`GOOGLE_ANDROID_CLIENT_ID` set). Section D to be tested on the next build.
3. Bank name / account name and VAT status — before Phase 7.
4. **Pilot timing (owner, 2026-10-15): after Phase 6, or when most of the app is complete.** Can ~10 friends sign in **without a custom domain**? **Yes** (checked 2026-10-15):
   - **Email codes via Gmail SMTP:** custom SMTP removes the free mailer's "organisation members only" limit, so codes reach any address. Personal Gmail allows about 500 emails per rolling 24 h, and our Supabase limit is 30 emails per hour (a setting), plenty for 10 people. Codes may land in spam the first time; tell friends to check.
   - **Google sign-in:** RunLime asks Google only for name and email (basic scopes). Google exempts these from the Testing-mode rules (no 100-test-user list, no warning screen, no 7-day expiry). Adding the friends as test users does no harm.
   - **Install:** share the staging APK link (sideload, free). Google Play internal testing would need the US$25 Play Console account (paid, so not without your OK).
   - **Website/legal links:** the workers.dev site works.
   - **Owner decision (2026-10-15): the custom domain is needed before public launch, not before the pilot.**
   - **Owner decision (2026-10-15): the pilot runs under the draft legal documents, without attorney review first.** Before friends sign up they see a short plain-language notice: this is a test version under draft terms, their data may be wiped when the test ends, and they take part on that basis. Their agreement is recorded in `consents` (kind `pilot_terms`). **Attorney review stays required before public launch.**
   - Still needed before the pilot: the pilot notice screen (M7a) + consent, every friend 18+ (enforced by the app), and a plan for wiping pilot data when the test ends.
5. Confirm "RunLime" availability (stores, domains, TT IPO/USPTO/WIPO) before store bundle IDs are fixed (Phase 8).
6. Attorney review of `docs/legal/` before launch. Specific questions flagged in the drafts: no postal address on legal pages; no cookie banner for strictly necessary cookies (TT law and EU visitors); full refund when an organiser cancels; consumer-rights sentence in the Refund Policy.
6a. **Final logo (owner designs it in Canva), before store submission.** Direction: a running shoe with lime wedges as a motion trail. Staging keeps the current lime-wedge icon. When the files are ready, I'll give the exact sizes and formats needed (app icon, Android adaptive icon layers, splash, store listing, web).
7. Apple Developer account (paid) — deferred until budget allows; iOS testing and Sign in with Apple wait for it.
8. **`SUPABASE_ACCESS_TOKEN` (GitHub secret, staging environment).** History: the token from 4 Dec stopped working on 11 Dec (Management API HTTP 401; deploys of 7c90d32 and the 12 Dec backup failed). The owner replaced it on **2026-12-11** (owner message 2026-12-11-07) with a token scoped to RunLime-Staging only; the earlier tokens are deleted. Verified read-only on 2026-12-12: keep-alive token check HTTP 200, staging security baseline all PASS, Security Advisor 0 ERROR. **Expiry: about 2027-01-10 (30 days). Renewal: the owner renews on Sunday 2027-01-03 with the longest expiry Supabase offers (owner, 12 Dec, message 2026-12-12-01).** The monthly token check in "Staging keep-alive" (2nd of each month) fails on 401/403 and GitHub emails the owner; in January it also runs every Monday (owner, 12 Dec). To renew: make the new token, replace the secret, then delete the old token.
9. **Phase 8:** a separate least-privilege token for production (only the scopes the deploy workflows use: database migrations, secrets, Edge Functions, read-only advisors). Claude lists the exact scopes before Phase 8.

## Decided (owner, 2026-10-11)
- Operator: "RunLime, operated by <owner>" (individual); may transfer to RunLime Limited, so operator details stay in settings.
- Availability: Trinidad and Tobago only, both stores. Caribbean expansion later (BACKLOG lists what each country needs).
- Supabase staging: us-east-1, project `fmnmylqxrmxuzmdcvmhs`. The Privacy Policy states data is stored in the United States.
- Organiser payments: manual bank transfer only; no card gateway in v1.
- **Operator address is private (owner, 2026-10-15, Option A):** RunLime's legal pages and app identify the operator by name and contact email only. `legal.operator_address` is non-public (admins with MFA only), kept for official records, and can't be set through a workflow (inputs and logs would expose it). The attorney must confirm no address is legally required on the legal pages (flagged in the Privacy Policy and Terms). Accepted: once the business is registered, the address is public on the Companies Registry. Before Phase 7, check whether Google Play shows a developer address for personal accounts with in-app purchases (STORE-REQUIREMENTS C17); options then are launching without Premium at first, or incorporating RunLime Limited with an accountant's office as the registered address.
- **Activity leaderboards (owner, 2026-10-15) — Phase 6, with community times.** Kilometres (tracked runs) and Races attended (GPS check-ins); Weekly / Monthly / Year; Everyone / People I follow; top 20 + your own rank; opt-in; verified data only; impossible speeds excluded (admin setting); no prizes. Design added to `02-DATA-MODEL.md`, `03-SCREENS.md` (M37a), `00-OVERVIEW.md` §4a, CLAUDE.md.
- **Testing plan (owner, 2026-10-15) — replaces the earlier "share with 5 to 15 testers in Phase 2" plan.** No early tester link. The first outside test is a **real-race pilot after Phase 6** with friends who run 5Ks. Until then the owner acts as admin and enters real upcoming races with the admin "create event" screen as **RunLime listings**: facts only (name, date, start, distance, official registration link; venue + start pin for GPS check-in), a visible "not affiliated, check with the organiser" notice, no organiser flyers or logos without permission. Needs in Phase 2: events without an organiser (`listing_source = runlime`), admin create-event (A4), notice setting.
- **Speed checks (owner, 2026-10-15), Phase 6:** ≥ 3:00 /km average and every 1 km split → counted; 2:35–3:00 → admin review queue (A15), excluded from leaderboards until approved; < 2:35 → rejected for leaderboards (run stays in private history). Admins can mark a reviewed runner as verified so their fast runs aren't flagged again. Thresholds are settings.
- **RunLime listings include venue + start pin** (owner, 2026-10-15). **Leaderboard periods: calendar periods** (confirmed). **Calendar:** month view swipes month to month (January–December and beyond) plus a list view (M11/M12, Phase 2).
- **Community times use the same three speed tiers as leaderboards (owner, 2026-10-15):** slower than 3:00 /km shown; 2:35–3:00 flagged and hidden until an admin approves; faster than 2:35 not shown (kept in the runner's private history). Verified runners skip review, as on leaderboards. One review queue (A15) for both.
- **Club assumptions accepted (owner, 2026-10-15)**, with one change: each person picks **one primary club**; leaderboard activity counts only for it, while other memberships still show and count in turnout. **Timeline impact accepted:** about +4–6 working days in Phase 3 and +5–8 in Phase 6 (clubs + speed checks).
- **Runner level + clubs (owner, 2026-10-15).** Phase 3: optional runner level (Casual / Club runner / Competitive) in onboarding and profile, never bypassing speed checks; clubs picked from the approved list, joining needs a club leader's approval, users can request new clubs (owner approves), new per-club leader role; club turnout ("Club X: 25 attending") on race pages and organiser dashboards from opted-in approved members. Phase 6: club leaderboards (km, races, avg members per race; total and per member) and admin "verified runner" status. Design in `02-DATA-MODEL.md`, `03-SCREENS.md` (M9a, M19, M37b, M45, M45a, A6, A14, O10, W2), `00-OVERVIEW.md` S6, CLAUDE.md. Not built yet.
- Budget: free tiers only; Android first; iOS/Apple deferred; no custom domain until public launch (not needed for the pilot; owner, 2026-10-15).
