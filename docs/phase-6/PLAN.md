# Phase 6 plan: everything before the pilot

**Status: plan, updated 11 Dec 2026 for owner messages 2026-12-11-02, -03 and -04 (where they differ, -03 wins).** Phases 4 and 5 are **not approved**.

**Build start: approved by the owner in chat on 11 Dec 2026** (message -03 §3, confirmed because CLAUDE.md's inbox rule says an inbox message can't override a phase gate). Building on branch `phase-6`. Gates that stay:
- nothing from `phase-6` reaches `main` or staging until the owner approves Phases 4 and 5;
- Phase 6 itself needs the owner's approval after his testing.

## 1. Timeline (owner, -03 §2)

| When | What |
|---|---|
| By Thu 31 Dec 2026 | Built and on staging: the -01 fixes, slices 6.0–6.7 and 6.9, 6.8 if the logo is approved in time |
| 1–10 Jan 2027 | Owner's internal testing (checklist like Phase 4+5) and the fix round |
| Mid to late January 2027 | Pilot at the first suitable race the owner's friend confirms (D1) |

**Honest feasibility.**
- Working days left in December (Mon 14 to Thu 31 Dec, without Christmas Day and Boxing Day): **13**.
- The estimates in §2 add up to about **36–50 working days** with 6.9 (was 33–45; same units as every earlier plan).

| Scope by 31 Dec | Probability |
|---|---|
| Everything (6.0–6.9) | about **0.15** (was 0.2 before 6.9) |
| The pilot core: 6.1, 6.2, 6.6, 6.7 and 6.0 | about **0.55** |

The pilot core is unchanged by 6.9. The rest (6.3, 6.9, 6.4, 6.5 and sharing) would then land during 1–10 Jan, alongside the owner's testing. In practice this session has moved faster than these units (the 11 items of -01 took one day), so the real date may be better. I won't promise it.

Not cut to hit the date (owner): security, privacy, the 18+ rule, tests.

**Hard blocker for staging:** the Phase 4+5 approval. Without it no Phase 6 code reaches staging, so the owner can't test Phase 6 on a phone. So 31 Dec "on staging" also depends on the Phase 4+5 retest (`docs/phase-4-5/RETEST.md`).

## 2. Slices (all before the pilot; owner D2)

| Slice | What | Estimate |
|---|---|---|
| **6.1 Speed checks + one review queue + verified runners** | `runs.leaderboard_status` set by trigger. Every 1 km split and the average ≥ 3:00/km → counted; 2:35–3:00 → admin review; < 2:35 → not counted (stays in private history). The admin queue shows pace and split numbers only, never routes. Approve or exclude with a note. **Verified runner: admin judgement with a required, audited note (D8)**; verified runners skip the review tier only. All thresholds are settings | 3–4 days |
| **6.2 Community times** | After a check-in, share a time to the race's board: **Tracked** (linked run) or **Typed in** (D3: allowed, needs a check-in, never counts on leaderboards). Same speed tiers; flagged times hidden until approved. Withdraw at any time. Report a time, block a person. Disclaimer always shown; no prizes. **Board visible to everyone signed in, never signed out (D4).** **Name: nickname if set, else display name; the runner can change it (D5)** | 4–5 days |
| **6.6 Reporting and blocking for new content** | Report categories and the admin queue cover community times, leaderboard names, **photos and comments** (built together with 6.7). Blocked people disappear from each other's boards, feeds, grids and comments | 1–1.5 days |
| **6.7 Race photos (must; -02 §2 as amended by -03 §1; RunLime's own look per 2026-12-12-01 §2: `PHOTOS-DISTINCTIVENESS.md`)** | See §3 | 11–15 days |
| **6.0 Pilot readiness** | Pilot notice (**I draft it, the owner approves it before 6.0 ships: D11**) and recorded `pilot_terms` consent (setting `pilot.enabled`). Phase 6 test checklist. Race-day admin checklist: **the owner checks the review queues at least every 2 hours until midnight, plus admin alerts (D13)**. Feedback through the **in-app support form (D12)**. Pilot data-wipe plan | 1.5–2 days |
| **6.3 Activity leaderboards** | Km (tracked, counted runs only) and races attended (GPS check-ins). Weekly / Monthly / Year, **weeks Monday–Sunday Port of Spain time (D6)**. Everyone / People I follow; top 20 + own rank. **Opt-in: one-time prompt after the first saved run, plus Settings (D7)**. Read only through an RPC; no prizes; impossible speeds excluded | 3–4 days |
| **6.4 Club leaderboards** | Km, races attended, average members per race; total and per member; opted-in approved members of their primary club; **hidden below 5 members (setting, D9)** | 2–3 days |
| **6.5 Finisher card + sharing (with -04)** | Card: race, date, distance, RunLime branding; **time off by default, the runner switches it on (D10)**; never a route or map. Made with **`react-native-view-shot` (approved, D14)**. Shared through the phone's share sheet. Sharing, Open Graph tags and "Follow RunLime" links: §4 | 2–3 days + 1.5–2 days for §4 |
| **6.9 Achievement badges, bragging rights only (must; owner -06, IR-002 dispositions)** | Five badges: **First Stride** (first counted tracked run), **Road Regular** (10 counted tracked runs), **Century Club** (100 km of counted tracked runs), **Race Regular** (10 race check-ins), **Long Run 21K** (one counted tracked run of 21.1 km or more that passes the speed checks). No Personal Best badge; PBs show as stats labelled "Tracked", from counted runs only. Counted tracked runs and non-voided check-ins only; admin-confirmed check-ins count and are labelled. Awarded and revoked server-side (a run excluded or a check-in voided later revokes), audit-logged, thresholds in settings. Visibility follows account privacy; the runner can hide badges. No value, transfer or redemption; never ranked. In data export and account deletion; pgTAP for the table, triggers and RPCs. **Plain text labels until the Graphics Designer's artwork is reviewed and approved** (no placeholder images). Leaderboard ranks 1–3 may show medal icons (owner-accepted risk), text until artwork exists | 3–5 days (reviewer estimate) |
| **6.8 Logo and app icon (must; gated on design approval)** | Only after the owner approves a final design: replace the app icon, adaptive icon, splash, favicon, website logo, email logo and store assets (the 10 Dec list of current uses). **No palette change** | 1–2 days after approval |
| Also before the pilot | IR-15 header colour fix (about 1 day); backups running with the owner's keys plus a passed restore test; valid Supabase token and green keep-alive; Privacy Policy, Terms and Community Guidelines updates (drafts in `docs/legal/drafts/phase-6/`); lawyer review pack (`docs/legal/REVIEW-PACK.md`) | about 2–3 days |

Already done on `phase-4-5` (message -01): runs linked to races (A5.2) and check-ins voided on postponement (B4.4).

## 3. Slice 6.7: photos

Builds on `docs/plans/C4-RACE-PHOTOS.md`. **Changed by -03:** no admin approval before a photo appears. Photos and comments appear immediately.

**What runners get**
- **Race galleries:** only runners with a GPS check-in at that race can post to it.
- **Profile grid:** a person's photos as a grid. Same privacy as profile photos: non-followers of a Private account see initials and no grid.
- **Following feed:** photos from people you follow, plus your own; newest first; paged. Private accounts' photos only reach approved followers. Blocked people never appear.
- **Likes:** like or unlike; the count is shown; the photo's owner sees who liked it. Not ranked, no prizes.
- **Comments:**
  - text only, with a length limit and a per-person rate limit (both settings);
  - the commenter can delete their own comment;
  - the photo's owner can delete any comment on the photo and turn comments off per photo;
  - blocked people can't comment on each other's photos.

**Moderation (owner -03: post-moderation, report-driven, no pre-approval)**
- At **every upload** the user must tick a disclaimer (draft, lawyers to finalise): "I took this photo or have the right to share it. Everyone shown has agreed to be shared, and for any child shown, their parent or guardian has agreed. I'm responsible for what I post." Stored with its version on the photo row.
- **Report** on every photo and comment, plus block. Reports are reviewed within 48 h, child-safety reports first.
- Two report reasons **hide the photo at once until reviewed**, with alerts like child safety:
  - "This is a photo of me";
  - "A child is identifiable in this photo".
- Admins can remove content and suspend accounts. Everything is audit-logged.
- **Store check (see §6):** Apple 1.2 asks for "a method for filtering objectionable material from being posted". My recommendation, still with no human pre-approval: a small blocked-words check on comments and captions (a list kept in settings, no external service), plus the rate limits. That is a filter in the plain sense of the rule. **The owner decides.**

**Kept from C4**
- Location and other metadata stripped, both on the phone and on the server.
- Deleted after 12 months (`photos.retention_months`).
- Private storage bucket, short-lived signed links, never on the public website.
- System photo picker only: no camera or media permission.

**Notifications**
- In-app and push for comments on your photo.
- Likes as a **daily summary**.
- Both switchable in Notification settings.

**Storage (pilot on the Supabase free plan: 1 GB files, 5 GB egress a month)**
- Resized on the phone: longest side 1600 px, about 300 KB, plus a 400 px thumbnail of about 40 KB (`photos.max_px`, `photos.quality`).
- Per-person limit `photos.per_person` (30) and `photos.per_runner_per_race` (5).
- For about 10 pilot runners: realistically 10 × 10 photos × 340 KB ≈ **35 MB**; at the limit, 10 × 30 ≈ **100 MB**.
- Egress: about 10 viewers × (100 thumbnails + 30 full photos) ≈ **130 MB a day** at peak.
- Well inside the free plan. Supabase Pro stays a public-launch decision for the owner; no spending now.

**Legal and data**
- Privacy Policy, Terms (user content, licence to display, removal and suspension, no liability for user posts) and new Community Guidelines.
- These go in as a new Terms version that users accept before they can post. Google Play requires Terms acceptance before UGC.
- Data export and account deletion include photos, likes and comments, with pgTAP tests.
- No new service, so no third-party register row.

**Estimate: 11–15 working days.**
- Backend: tables, bucket, Edge Function, policies, report reasons, alerts, daily like summary, retention job, pgTAP. About 4–5 days.
- App: upload, gallery, grid, feed, likes, comments, report. About 5–7 days.
- Web: admin queue additions. About 1 day.
- Legal and tests: about 1–2 days.

The planning assistant estimated 12–16 days with pre-approval. Post-moderation removes the approval queue.

**Moderation load risk.** Comments add text to watch. Mitigations:
- the photo owner's own tools (delete comment, comments off);
- rate limits and the blocked-words list;
- with about 10 pilot runners, the load is small.

## 4. Sharing and social (message -04; part of 6.5)
- **Share sheet:** finisher card, your **own** photos and race pages are shared through Android's share sheet. That reaches Instagram (including its Stories option), Facebook, X, TikTok and WhatsApp, with no keys, accounts or new service.
- **Share text:** race name + hashtag (`share.hashtag`, default `#RunLimeTT`) + the race page link on the staging website. Never a route, map, location or another runner's data.
- **"Share to Instagram Stories" button:** Instagram's direct Stories intent asks for a Facebook (Meta) app ID. That needs a free Meta developer account, an app ID and a register row: **owner decision**. My recommendation is to skip the button; the share sheet already offers Instagram → Stories. Confidence about the app-ID requirement: 0.75 (I couldn't fetch Meta's documentation from this session).
- **Open Graph / Twitter-card tags** on race pages: title, date, area, RunLime image. Public race facts only.
- **"Follow RunLime" links** (Instagram, Facebook, X, TikTok) in the website footer and the app's Help & legal screen. URLs are settings, hidden while empty.
- Owner's tasks: handles and accounts (`docs/operations/SOCIAL-MEDIA.md`).
- Not in scope: social sign-in, auto-posting, tracking pixels or SDKs.
- **Estimate: 1.5–2 days.**

## 5. Build order, builds and branches
1. **Order** (-03, with one change): -01 fixes (done; retest pending) → 6.1 → 6.2 → 6.6 + 6.7 together → 6.0 → 6.3 → 6.9 → 6.4 → 6.5 + sharing → 6.8 when approved. IR-15 rides with 6.0.
   - **6.9 after 6.3** (owner -06): badges and personal bests reuse the counted-run and check-in totals that the activity leaderboards build, so they come straight after them.
   - **The change:** 6.6 is built together with 6.7, because the photo and comment report reasons and blocks are most of 6.6's new work.
   - **Drafted early:** the pilot notice text, so the owner can approve it (D11) while the build continues.
2. **Branches:** Phase 4+5 fixes go on `phase-4-5` first and are merged into `phase-6`. `phase-6` reaches `main` only after the Phase 4+5 approval.
3. **Emulator checks on GitHub-built APKs** (free) before every Expo build: extend the existing flows to share a time, post a photo, like, comment and report.
4. **Expo builds (free plan: 15 Android builds a month):**

| Month | Builds |
|---|---|
| December | 1 used (194bdb62) + 1 for the -01 fixes + 1 spare for a -01 fix round = **up to 3** |
| January | Phase 6 test APK (about 1 Jan, once staging has Phase 6) + fix-round APK (about 8–10 Jan) + pilot APK (2 days before the race) + 1 spare = **up to 4** |

5. Each slice: pgTAP for every new table and RPC, plus app, web and e2e tests; CI green before the next slice.

## 6. Store rules and privacy (recheck 11 Dec 2026)
- **Apple 1.2** (read live 11 Dec; page says updated 16 Oct 2026). The app must include:
  1. "A method for filtering objectionable material from being posted to the app";
  2. "A mechanism to report offensive content and timely responses to concerns";
  3. "The ability to block abusive users from the service";
  4. "Published contact information so users can easily reach you".

  No pre-approval is required. Item 1 is why §3 recommends a blocked-words filter.
- **Google Play UGC and Child Safety Standards:** the live pages could not be fetched (`support.google.com` is not reachable from this session). Last checked 18 Oct (`docs/phase-3/POLICY-CHECK.md`, with sources):
  - Terms must be accepted before UGC;
  - in-app reporting of users and content;
  - ongoing, reasonable moderation;
  - steps against incidental sexual content;
  - published CSAE standards, an in-app safety report, and a named child-safety contact.

  None of these requires pre-approval, so the -03 design fits. **To recheck live before 6.7 ships.**
- Privacy Policy gains community times, leaderboards (opt-in, what others see), the finisher card, photos, likes and comments. `react-native-view-shot` is a library, not a service: no register row.
- Admin review never sees routes: enforced in the RPC and pgTAP-tested.

## 7. Risks
| Risk | Effect | Mitigation |
|---|---|---|
| Phase 4+5 retest fails again | Nothing reaches staging; 31 Dec slips | Emulator proof before every build; fixes first |
| Scope vs 13 December working days | Not everything by 31 Dec | Core first (§5); report early what slips |
| Comment moderation load | Admin time | Owner tools, rate limits, blocked words, 48 h review |
| Storage on the free plan | Limits | Resize on the phone, per-person limits; about 35–100 MB for the pilot |
| A child in a photo | Legal and reputational | Upload disclaimer, "child identifiable" report hides at once, child-safety first, lawyer questions |
| Holiday season | Slower reviews and Expo queue | Build the pilot APK 2 days early |
| Logo approval late | 6.8 slips | Current icon stays (owner) |

## 8. Owner decisions (recorded 11 Dec 2026, message -02 §5)
| # | Decision |
|---|---|
| D1 | Race: pending (friend confirming); the first suitable race after Phase 6 approval, mid to late January |
| D2 | Pilot scope: everything (6.0–6.6, 6.7 photos, 6.8 logo; 6.9 badges added by -06) |
| D3 | Typed-in times allowed (need a check-in, labelled "Typed in", never count on leaderboards) |
| D4 | A race's community board is visible to everyone signed in, never to signed-out visitors |
| D5 | Name on boards: nickname if set, else display name; the runner can change it |
| D6 | Weeks Monday to Sunday, Port of Spain time |
| D7 | Leaderboard opt-in: one-time prompt after the first saved run, plus Settings |
| D8 | Verified runner: admin judgement, required audited note |
| D9 | Club board minimum club size 5 (setting) |
| D10 | Finisher card: time off by default |
| D11 | Pilot notice: Claude drafts, owner approves before 6.0 ships |
| D12 | Feedback: in-app support form |
| D13 | Race day: owner checks queues at least every 2 h until midnight, plus admin alerts |
| D14 | `react-native-view-shot` approved |
| -06 | Badges in the pilot (6.9); medal icons on ranks 1–3 (owner-accepted risk); "no prizes or rewards of value (digital badges and rank icons are recognition only)"; PBs as "Tracked" stats; tagline "Run • Discover • Belong" approved |
| -03 | Photos and comments appear immediately (post-moderation); "photo of me" and "child identifiable" reports hide at once |

**Open for the owner:**
1. ~~Confirm Phase 6 may start on `phase-6` before the Phase 4+5 approval~~ **Yes (owner, in chat, 11 Dec).**
2. ~~A blocked-words filter for comments and captions~~ **Yes (owner, 2026-12-12-01): built, whole-word list in settings `moderation.blocked_words`.**
3. ~~Direct-to-Stories share button~~ **Skipped (owner, 2026-12-12-01).** The phone's share sheet stays.
