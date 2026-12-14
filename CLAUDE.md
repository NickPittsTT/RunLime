# CLAUDE.md — RunLime

Living record of conventions and decisions. Update at the end of every phase.

## Product guardrails (from the master prompt + owner decisions; do not drift)
- Market: Trinidad & Tobago only at launch (both stores: TT only, owner decision); tz America/Port_of_Spain; TTD; km. Caribbean expansion later, so keep country/currency/timezone per event and organiser.
- We do NOT handle registration, entry fees, or official timing. No timing-company integrations.
- Roles: super_admin, platform_admin, organiser, participant. Enforce in Postgres RLS, not only in UI.
- **AGE POLICY (hard rule, never a setting): every account is 18+.**
  - Under-18s are blocked on the device before any sign-in, with no data stored.
  - The server re-checks in the auth hook (email), the profile trigger and the `complete_signup` RPC.
  - Each layer has a pgTAP or unit test.
  - Children attend only as `children_count` in an adult's RSVP; organisers see children only as an aggregate.
  - Terms and event pages state that minors must be accompanied by an adult.
  - No teen/minor code paths exist; don't add any.
- Social: followers, with account privacy Private (default, approval needed) or Public. Followers see the race passport and races attending. Runs, routes, times and history stay private unless shared to community times.
- Clubs: admin-approved list; users can request a new club (admin approves); per-club leaders approve members; only approved memberships count. Club turnout shows counts only, from opted-in members, hidden below a minimum (setting).
- Runner level is self-declared and never bypasses speed checks.
- Speed checks (leaderboards **and** community times, one review queue, settings): ≥ 3:00 /km avg and every split → counted; 2:35–3:00 → admin review, excluded until approved; < 2:35 → rejected. Verified runners skip the review tier only. Admin review sees pace/split numbers, never routes.
- Check-in is GPS only in v1 (no QR).
- Participant Premium sold ONLY via Apple IAP / Google Play Billing (RevenueCat).
- **Cancelling Premium must be as easy as subscribing (Phase 7):** a clearly labelled "Manage or cancel subscription" link in the app (paywall/M38 and Settings) opens the store's subscription page in one tap; no more steps than buying; **no confirm-shaming** (no guilt wording such as "No thanks, I don't want to get faster"), no hidden or greyed-out cancel option, no retention screen standing between the user and the store page.
- **Refunds follow the Refund Policy** (`docs/legal/refund-policy.md`, `/legal/refunds`): organiser listing fees refunded in full when the listing is rejected or the organiser cancels before it is published, `payments.cancel_refund_after_live_percent` (default 100) when cancelled after it has been live, and duplicate payments returned, by bank transfer within `payments.refund_processing_days`; Premium refunds follow Apple/Google rules. Phase 7 builds the refund triggers to match.
- **Marketing email always carries an unsubscribe link:** every marketing or promotional email (newsletters, feature news, offers) needs opt-in, a working one-click unsubscribe link and a `List-Unsubscribe` header, and honours unsubscribes without sign-in. Sign-in codes and essential account/service emails are not marketing.
- **Website cookies: strictly necessary only** (the Supabase sign-in cookie; Cloudflare security cookie). Analytics must be cookieless. Any non-essential cookie needs an owner decision, a consent banner and a Privacy Policy update first.
- **Map attribution on every map:** visible "OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors" text with links (`MAP_ATTRIBUTION_LINKS` in `@runlime/shared/events`), never only behind an "i" button.
- **Third-party services register** (`docs/operations/THIRD-PARTY-SERVICES.md`): add a row before any new service receives data, and update the Privacy Policy in the same change. It feeds the Phase 8 store privacy forms.
- Organiser payments ONLY via web portal bank transfer. The mobile app has no payment links or wording for them.
- Community times: opt-in, check-in required, Tracked/Typed in label, same speed tiers as leaderboards (flagged times hidden until approved), withdrawable, report/block, no prizes or rewards of value (digital badges and rank icons are recognition only), disclaimer always shown.
- **Race-only counting (owner, 13 Dec 2026, message 2026-12-13-06, confirmed in chat):** leaderboards, club and workplace-team boards and badges count **only race activity**: a tracked run linked to a race the runner checked in to (passing the speed checks) or the runner's matched official result, each race once (official result preferred). Everyday runs and walks are saved and feed personal stats, PBs, shoes, calories and the voice coach, never boards or badges. Server: `public.race_activity()`.
- Club leaderboards (Phase 6): km, races attended, avg members per race; total and per member (minimum club size, setting); opted-in approved members only; race activity only.
- Activity leaderboards (Phase 6): km and races from race activity only (see race-only counting); Weekly/Monthly/Year; Everyone/People I follow; top N (setting) + own rank; opt-in; verified data only (typed-in never counts); impossible speeds excluded (setting); no prizes or rewards of value (digital badges and rank icons are recognition only); ranks 1–3 may show medal icons (owner-accepted risk, IR2-12); read only via RPC.
- Achievement badges (slice 6.9, pilot): First Stride, Road Regular, Century Club, Race Regular, Long Run 21K; no Personal Best badge. From race activity only (Race Regular: race check-ins, admin-confirmed ones count, labelled); re-based 13 Dec, **confirmed by the owner 14 Dec** (First Stride = first race, Road Regular = 5 races, Century Club = 100 km at races, Long Run 21K = one race ≥ 21.1 km; a matched official result counts once the runner ticks "This is me"; race-linked walks count; everyday walks never count); awarded and revoked server-side, audit-logged, thresholds in settings; visibility follows account privacy and the runner can hide them; no value, transfer or redemption; never ranked; in data export and account deletion. Plain text labels until approved artwork exists.
- **Photos are RunLime's own (owner, 2026-12-12):** race-centred (grouped by race and race day, race name and date on each photo); never copy Instagram's look (gradient avatar rings, Stories/Reels names or layouts, its icon row, fonts, logo shapes, profile-grid header); never the words Instagram, IG, Stories or Reels in app, web, store or marketing copy, except the platform name on the "Follow RunLime" links (owner, 2026-12-12-02: name/official icon only as the platform's brand guidelines allow, unmodified, never describing RunLime). Reaction style is an owner decision.
- **Voice coach motivation lines are a draft until the owner approves them (owner, 14 Dec):** setting `voice.motivation_lines_approved` (default false) hides "Updates + motivation" and speaks Updates only; never switch it on without the owner's approval. Defaults: Off for existing users, "Updates + motivation" for new users (effective once approved).
- Personal bests are stats labelled "Tracked", from counted runs only, never from typed-in times.
- RunLime listings (admin-entered races): facts only + official registration link, "not affiliated, check with the organiser" notice (setting). A flyer/route-map image, logos and sponsors only after an admin ticks "I have the organiser's permission" (`events.media_permission_at/_by`, audit-logged; DB trigger enforces it; gallery photos never). Terms §6 "Races listed by RunLime".
- **Live-race status changes only through "Change status"** (`change_event_status`): Publish (`review_event`) never applies to postponed/cancelled races (owner's Phase 2 test failure, 2026-10-17). Postponing to a new date keeps the original date (`original_starts_at`); never overwrite it silently.
- Testing: no outside testers before Phase 6; the first outside test is a real-race pilot after Phase 6, under the draft legal documents with a plain-language pilot notice + recorded `pilot_terms` consent. Attorney review is required before public launch.
- All limits, prices, radii, windows and legal text live in DB settings, never hardcoded. Exception: the 18+ rule, which is hardcoded by design.
- New ideas go to BACKLOG.md, not into the build.
- Work in phases; stop for owner approval after each phase.

## Budget rules (owner, 2026-10-11)
- **Free tiers only** until the owner says otherwise. Say so BEFORE any step that needs a paid plan or a card on file.
- **Android first.** Keep the iOS and Sign in with Apple code, but defer anything needing the paid Apple Developer account.
- **No custom domain until public launch** (owner, 2026-10-15): not needed for the friends pilot (Gmail SMTP + Google basic sign-in + APK link). Use provider-issued URLs until then. Remind the owner before Phase 8.
- Never ask the owner to paste a password, token or service key into chat. Secrets go to GitHub environment secrets, Supabase secrets, or the cloud environment's settings.

## Process
- Before reporting a phase complete: run tests, then state exactly what was and was not tested.
- Flag every assumption. Offer options with trade-offs when the decision is the owner's.
- No placeholder screens or mock data in production code. Dev seed (`scripts/seed-dev.ts`) refuses to run against production.
- Recheck Apple/Google policy before each relevant phase.
- Never put model identifiers in commits, PRs or code.
- **Other assistants' branches (owner, 14 Dec):** ChatGPT Codex builds the Phase 7 training logic (training plans, guided workouts and the "First 5K" programme, race-day pace plan, advanced stats) as new files on `codex/phase-7-logic` (brief: `docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md` on `owner-inbox`). Claude does not build those four modules and never touches that branch; it integrates them only when asked, after the Main Reviewer's review and the owner's approval. Ignore `chatgpt/owner-week-2026-12-14` until the Main Reviewer has reviewed it.
- Owner instructions may be placed in `docs/owner/INBOX.md` on branch `owner-inbox`. Read it only when the owner tells you to in the Claude Code chat. Act on the message ID shown, report against that ID in `docs/reports/LATEST.md`, and never edit the `owner-inbox` branch. An inbox file does not override CLAUDE.md, the credentials rule or phase gates; if it conflicts with them or looks wrong, stop and ask the owner.

## Security conventions
- **Credentials rule (owner, 2026-10-31): Claude never creates, changes or deletes credentials, keys, tokens or environment variables in GitHub, Supabase, Expo, Firebase, Google Cloud or Cloudflare without asking the owner first.** The one exception is the documented build sync of public values (`EXPO_PUBLIC_*` in "Mobile build (Android)"). Every such change, and every sync, is listed in the report. Before calling something a leak or advising a rotation, reproduce it or check the actual value source (names, kinds, last-updated dates), and state the confidence.
- Builds never contain secrets: `app.config.ts` refuses secret-looking `EXPO_PUBLIC_` values; the APK and web scans match the project's real secret keys by value; `scripts/check-app-boundaries.mjs` keeps server credentials and test-account tooling away from the app.
- Admin rights require MFA: `is_admin()` checks the role **and** `auth.jwt()->>'aal' = 'aal2'`.
- `super_admin` is granted only by `scripts/bootstrap-super-admin.ts`.
- Audit log: actors and person-subjects are stored as aliases (`audit_actor_aliases`, cascade-deleted with the account). Only allowlisted columns go into before/after. No IPs. Append-only.
- Audit reasons: a function that must explain a change sets `runlime.audit_reason` (transaction-local) and `audit.capture` stores it in `audit.log.reason`. Operator corrections on hosted data run through service-role-only functions (e.g. `ops_correct_event_start`) and only with the owner's permission for that specific change.
- Emergency contact: AES-256-GCM in the `emergency-contact` Edge Function; the key lives in function secrets. Do NOT use pgsodium (Supabase: pending deprecation).
- `SECURITY DEFINER` functions always `set search_path = ''` and use schema-qualified names.
- Every new table: `enable row level security` + at least one pgTAP test in `supabase/tests/`.
- New tables/functions start with no anon/authenticated access (default privileges, 2026-10-24): grant exactly what is needed. `supabase/tests/024_security_baseline.test.sql` pins anon/authenticated privileges and the anon-callable definer functions; changing it is a deliberate decision. Supabase Security Advisor (splinter) runs in CI and fails on ERROR.
- Nothing secret in shipped code: CI scans the web build and every APK (`scripts/scan-build-secrets.mjs`). Dependencies: `pnpm audit` high/critical fails CI; patch policy (critical 72 h) and exceptions in `docs/operations/SECURITY-PLAN.md`. Incidents: `docs/operations/INCIDENT-RESPONSE.md`.

## Decisions log
| Date | Decision | Status |
|---|---|---|
| 2026-10-11 | Stack: Expo SDK 57, Next.js 16, Supabase, pnpm + Turborepo (D1–D14) | Approved |
| 2026-10-11 | Run tracking: Android foreground service + iOS When-In-Use background mode; fallback to the original design if Phase 5 device tests fail | Approved |
| 2026-10-11 | Native maps (Apple/Google), no offline tiles in v1 | **Replaced 2026-10-15** by MapLibre + OpenFreeMap (free, no card) |
| 2026-10-11 | Sign-in: email OTP + Google + Apple; no phone | Approved |
| 2026-10-11 | 18+ only for all accounts (hard rule) | Owner rule |
| 2026-10-11 | Followers (private/public) + clubs; QR check-in and photo sharing removed from v1 | Owner rule; **photo sharing back 2026-12-11** (slice 6.7, before the pilot) |
| 2026-10-11 | Brand Direction A, "Fresh Lime" | Approved |
| 2026-10-11 | Hosting: Vercel Pro | **On hold** (budget: free tiers only). Web host to be chosen in Phase 2 |
| 2026-10-11 | Emergency contact: app-layer encryption, not pgsodium (F5) | Decided — Phase 1 |
| 2026-10-11 | Audit log pseudonymisation via aliases + allowlists (F3) | Decided — Phase 1 |
| 2026-10-11 | OAuth sign-ups can't carry DOB to the auth hook; enforced via profile trigger + 1-hour purge of profile-less users | Decided — Phase 1, owner informed |
| 2026-10-11 | Operator: "RunLime, operated by <owner>" (individual), may move to RunLime Limited; operator details live in settings only | Owner |
| 2026-10-11 | Store availability: TT only at launch | Owner |
| 2026-10-11 | Supabase staging: us-east-1, project `fmnmylqxrmxuzmdcvmhs`; Privacy Policy says data is stored in the United States | Owner |
| 2026-10-11 | Organiser payments: manual bank transfer only; no card gateway in v1 | Owner |
| 2026-10-11 | Moderation: review within 48 h, child-safety reports first | Owner |
| 2026-10-11 | Emergency-contact key backup/rotation: docs/operations/EMERGENCY-CONTACT-KEY.md | Decided |
| 2026-10-11 | Jest: one warm-up render in beforeAll (RN lazy requires) instead of raising timeouts | Decided |
| 2026-10-15 | Operator address non-public: legal pages and app show operator name + contact email only; address kept for official records (admins only); attorney to confirm; Play developer-address rule checked before Phase 7 | Owner |
| 2026-10-15 | Activity leaderboards (km + races; weekly/monthly/year; everyone/following; top 20 + own rank; opt-in; verified only; no prizes) in Phase 6 | Owner |
| 2026-10-15 | Testing: no early tester link; real-race pilot after Phase 6; owner enters real races as fact-only RunLime listings | Owner |
| 2026-10-15 | Runner level (Phase 3), clubs with leader approval + club requests + turnout (Phase 3), club leaderboards (Phase 6) | Owner |
| 2026-10-15 | Two-tier speed checks (3:00 accept / 2:35–3:00 review / 2:35 reject); verified runners skip review; listings include venue + start pin; calendar periods confirmed | Owner |
| 2026-10-15 | Primary club: leaderboard activity counts for one chosen club; other memberships still show + count in turnout. Club assumptions accepted | Owner |
| 2026-10-15 | Custom domain needed before public launch, not before the pilot; timeline impact (+9–14 working days, Phases 3 and 6) accepted | Owner |
| 2026-10-15 | Community times use the same three speed tiers + one review queue; pilot under draft terms with a pilot notice + consent; attorney review before public launch | Owner |
| 2026-10-15 | Maps: MapLibre + OpenFreeMap tiles (no key, no card); route drawer = tap points or GPX upload | Owner |
| 2026-10-15 | Mobile navigation: ride-share style (home = calendar, top bar with menu + bell, fixed "Start run" button, side menu; no bottom tabs); age gate auto-advance | Owner |
| 2026-10-15 | Uploaded profile photos in Phase 3, with report + remove tools | Owner |
| 2026-10-15 | runlimett@gmail.com is the staging super admin (bootstrap workflow), TOTP required | Owner |
| 2026-10-17 | Compliance additions: Refund Policy (listing fees: rejected / organiser cancels / duplicate → bank transfer within a setting; Premium per store rules); Privacy Policy cookies section (essential only, no banner, attorney to confirm); visible map attribution everywhere; third-party services register; Premium cancel as easy as subscribing, no confirm-shaming (Phase 7); unsubscribe link on all marketing email | Owner |
| 2026-10-17 | Phase 2 review fixes: Publish can't undo postponed/cancelled (root cause of the failed status test); admin Add organisation (verified, audited); listing flyer/logos/sponsors with recorded permission; onboarding preferences saved to the account; Fun walk / under 5K; List/Map switch; refund-after-live share as a setting (`payments.cancel_refund_after_live_percent`, default 100, owner choosing 100 or 50) | Owner |
| 2026-10-18 | Postponing to a new date keeps the original (`events.original_starts_at`, shown struck through); `starts_at` is the new date; "Back on" restores the original date; a date is accepted only when postponing (owner's final Phase 2 re-test) | Owner |
| 2026-10-31 | Credentials rule: Claude asks before creating/changing/deleting any credential, key or environment variable (except the documented public build sync); verify before declaring a leak (false-alarm incident 2026-10-31) | Owner |
| 2026-10-31 | C4 race photos planned for Phase 6b (after the pilot) (**superseded 2026-12-11**: slice 6.7 before the pilot, post-moderation): admin approval before photos appear; "photo of me" hides at once until reviewed; deleted after 12 months (setting); Supabase Pro storage at launch | Owner |
| 2026-10-31 | **Phase 3 approved** (R2 + R9 passed on round-4 APK 95784967). Phase 4/5 to staging; emulator mock-location check on a GitHub-built APK before any Expo build; iPhone pilot targeted December (plan only; Apple Developer Program needs owner approval); Phase 6 plan with a late-November pilot target | Owner |
| 2026-10-31 | Satellite layer: none for the pilot; keyless "Open in Google Maps (satellite)" link instead; revisit Esri/Mapbox before launch | Owner |
| 2026-12-10 | **Palette unchanged (lime #A3E635 accent kept).** The owner dislikes only the half-lime image in the app icon/logo; it will be replaced with new artwork after design review and owner approval (slice 6.8). The current icon stays until then. (Corrected 2026-12-11, message 2026-12-11-02; the earlier wording "palette change pending design review" was wrong) | Owner |
| 2026-12-11 | Phase 4+5 phone test (Redmi, APK 194bdb62): **not approved**; fixes B5.6, B5.3, B4.4, P0.3 and the rest of message 2026-12-11-01 on `phase-4-5`; retest list `docs/phase-4-5/RETEST.md` | Owner |
| 2026-12-11 | Phase 6 scope: everything before the pilot (6.0–6.6, **6.7 Instagram-style photos**: race galleries, profile grid, following feed, likes, comments; **6.8 new logo/icon** after design approval); decisions D1–D14 in `docs/phase-6/PLAN.md` §8; pilot mid to late January 2027 at a race the owner's friend confirms | Owner |
| 2026-12-11 | **Photos and comments: post-moderation, no admin pre-approval** (replaces the 31 Oct C4 "admin approval"): upload disclaimer tick every time; report + block; "this is a photo of me" and "a child is identifiable" reports hide a photo at once until reviewed; reports within 48 h, child safety first | Owner |
| 2026-12-11 | Target: everything built and on staging by 31 Dec 2026; owner testing 1–10 Jan 2027; nothing from `phase-6` reaches main or staging before the Phase 4+5 approval | Owner |
| 2026-12-11 | Sharing out of the app only through the phone's share sheet (no social sign-in, no auto-posting, no pixels/SDKs); Open Graph tags on race pages; "Follow RunLime" links from settings; the owner creates RunLime's social accounts | Owner |
| 2026-12-11 | **Owner (in chat): start building Phase 6 now on `phase-6`**, in parallel with the Phase 4+5 retest. Gates kept: nothing from `phase-6` reaches main or staging before the Phase 4+5 approval; Phase 6 needs its own approval after testing | Owner |
| 2026-12-11 | **IR-002 decisions (message 2026-12-11-06):** achievement badges in the pilot (new slice 6.9; rules in `docs/design/reviews/IR-002-dispositions-2026-12-11.md` on `design/in-app-graphics`); leaderboard ranks 1–3 may show medal icons (owner-accepted risk); "no prizes" now reads "no prizes or rewards of value (digital badges and rank icons are recognition only)"; PBs as "Tracked" stats only; tagline "Run • Discover • Belong" approved. Badge rules §4.3 apply; STRIDE implementation still not authorised (IR-002) | Owner |
| 2026-12-11 | `SUPABASE_ACCESS_TOKEN` replaced by the owner (staging only, message 2026-12-11-07); expires about 2027-01-10; renewal reminder 2027-01-03 | Owner |
| 2026-12-12 | **Owner answers (message 2026-12-12-01):** re-test on APK 1e3d941c (fix rides on the next APK); pilot notice approved (`pilot-2026-12-12-v1`); support messages kept 12 months after closing; leaderboards count GPS check-ins only; **lock-screen live stats free, never Premium** (option A built); token renewed 3 Jan 2027 + weekly checks in January; real backups held until the owner confirms the master key; decode-uri-component shim; blocked-words filter on captions/comments; no Instagram Stories button; `PHOTOS_PURGE_SECRET` approved (that one secret only); pilot race pending | Owner |
| 2026-12-12 | **Photos are RunLime's own, not an Instagram look-alike:** "Instagram-style" meant functions only (photos, feed, likes, comments). Race-centred design; no copied look (gradient avatar rings, Stories/Reels names or layouts, Instagram-like icon rows, fonts, logo shapes, profile-grid header); never the words Instagram, IG, Stories or Reels in app, web, store or marketing copy (third-party trademarks). Reaction style is the owner's choice after he tries it. Record: `docs/phase-6/PHOTOS-DISTINCTIVENESS.md` | Owner |
| 2026-12-12 | **Message 2026-12-12-02:** one new Phase 4+5 retest APK with every Phase 4+5 fix (incl. lock-screen stats if the emulator check passes, else without the patch); lock-screen stats off switch `tracker.lockscreen_stats_enabled` (default on, read at run start); **Follow RunLime links keep the platform names** (Instagram, Facebook, X, TikTok), each name or official icon used only as that platform's brand guidelines allow, unmodified, only in those links and never to describe RunLime (lawyer question 6a stays open) | Owner |
| 2026-12-13 | **Phases 4 and 5 approved** (owner retest of APK 0ecc6915, 13 Dec). Carry-overs C1 auto-pause toggle mid-run, C2 30 s stall prompt, C3 moved-pin Confirm panel (website bug, staging fix with priority), C4 1.5 km distance walk, C5 "Auto-paused" header go into Phase 6 (`docs/phase-4-5/SIGN-OFF.md`). Overnight decisions 1–13, 15, 16 accepted; 14 changed (C5). STRIDE v3 in-app graphics = slice 6.26 (no race card); reviewed graphics from design commit 5271011 approved for integration (no logo/icon/wordmark change). **No Phase 6 APK until the redrawn shoe graphics are passed and swapped in**, unless the owner says otherwise | Owner |
| 2026-12-13 | **Message 2026-12-13-06:** side menu approved; 6.15 Open-Meteo yes; Sentry yes (owner creates the account; ask before any DSN); organisers may upload official results for their own events; lock-screen stats in the Phase 6 build (must pass the locked-screen check, else report first); photo reactions on, default "Cheer"; new slice 6.28 voice coach with Run/Walk; **race-only counting** for leaderboards, club/team boards and badges (badge re-base proposed, owner to confirm) | Owner |
| 2026-12-14 | **Owner answers to the 14 Dec report:** badge re-base confirmed (official results after "This is me", race-linked walks count, everyday walks never); voice lines stay draft until approved (gate setting), defaults Off for existing / "Updates + motivation" for new users; act on 2026-12-13-07 (slice 6.29) now; 2026-12-13-08 (Phase 7 on `phase-7`) starts only after the Phase 6 APK is delivered; 2026-12-13-09 (Phase 8A) in the dated plan; Sentry account later this week (ask before any DSN); Codex Phase 7 logic and ChatGPT owner drafts on their own branches, hands off | Owner |
| 2026-12-14 | **Owner answers (later, 14 Dec):** pilot survey opens 2 days after the pilot race and stays open 7 days (date confirmed when the race is set); **pilot data stays on the current free Supabase project, wiped of test data before the pilot**; photos and chat images compressed harder (1280 px, quality 0.7, settings); admin warning (banner + daily email) when files pass 80% of 1 GB or the database 80% of 500 MB (`storage.warn_percent`); **Supabase Pro at public launch or sooner if a warning fires, no spending now**; feedback from the menu only, **no shake** (it would fire while running); later pilot date accepted (no earlier than about 9 Feb) | Owner |
| 2026-12-14 | **Message 2026-12-14-02: interim logo approved** (design commit 09a5061, `docs/design/interim-logo-2026-12-14/`): shoe-only crop for the launcher icon (adaptive, background `#0B1210`), full logo for the splash and in-app logo (first screen, sign-in, side-menu header) on a dark panel; notification icon unchanged. **Replaces 13-03's rule: the Phase 6 APK no longer waits for the shoe redraw.** Final logo (vector redraw, trademark search) before commercial launch, may replace the interim before the pilot | Owner |
| 2026-10-11 | Seed prices: Premium US$2.99/mo, US$19.99/yr; Basic TT$100; Featured TT$400; charity free Basic via setting | Owner |

## Conventions
- Package manager: pnpm workspaces; tasks via Turborepo (`pnpm test`, `pnpm typecheck`, `pnpm lint`).
- Code: TypeScript strict; zod at every boundary; no `any`.
- DB: snake_case; forward-only migrations named `YYYYMMDDHHMMSS_name.sql`; pgTAP tests in `supabase/tests/*.test.sql` (run `supabase test db`).
- Time: store `timestamptz` UTC plus an IANA tz; format in the event's tz.
- Money: `numeric(12,2)` plus currency.
- Commits: conventional commits.
- **Push flow (Actions minutes, 2026-10-17):** push to the phase branch; CI runs there once; only after CI passes, fast-forward `main` (`git push origin phase-N:main`). Deploys run on `main` pushes that touch their paths and refuse commits without a passing CI run. Batch commits; docs-only changes skip CI (except `docs/legal`). Android builds don't wait by default; get the APK from "Mobile build logs".
- **No secrets or personal data in the repo:** CI's gitleaks scan (`.gitleaks.toml`, whole history) blocks secret-like values; never commit the owner's address, bank details, personal email or phone; scripts never print secrets (CI logs are public while the repo is public).
- Local Supabase in this cloud environment: start `dockerd`, then `SUPABASE_INTERNAL_IMAGE_REGISTRY=docker.io supabase start -x realtime,imgproxy,postgres-meta,supavisor,vector,logflare,studio` (the ECR registry hits a data limit here).
