# Phase 4+5 approval recorded, C3 fixed on staging, Phase 6 slices 6.11–6.27 built, including chat (13 Dec 2026, Port of Spain)

> **Where things stand.** Your Phase 4+5 approval and carry-overs C1–C5 are recorded. **C3 is fixed and live on staging** (website only, no APK). main is merged into `phase-6` and every Phase 6 test passes (CI green on `e056a44`). Messages 2026-12-12-01, -12-04, 2026-12-13-01 to -04 are done on `phase-6` except where you or a device are needed (listed below). **2026-12-13-05 (in-app chat, 6.27) is built on `phase-6`** with server, app, admin page, tests, draft legal text and the Play checklist (section 6A). CI is green on `3b84649`. **Everything still fits by 31 Dec** (section 6).
>
> **Update 14 Dec, 03:00 UTC:** work on **message 2026-12-13-06** is under way on `phase-6`: race-only counting, the Cheer reaction, the 6.28 voice coach with Run/Walk, the 6.15 heat guide, and organiser-published results are built and tested. The lock-screen stats emulator check is running now. **A full report against 2026-12-13-06 replaces this page once that check finishes.** Some answers below (lock-screen stats, Open-Meteo, organiser results) are already settled by your 13-06 message.
>
> **No Phase 6 APK has been built** (2026-12-13-03). Phase 6 is still only on `phase-6`, not on main or staging. **No credentials, keys, tokens or environment variables were created, changed or deleted**, and no public-value sync ran.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 1. Phase 4+5 approval (recorded)
- `docs/phase-4-5/SIGN-OFF.md`: approval on APK 0ecc6915 (13 Dec) and carry-overs C1–C5 into Phase 6. CLAUDE.md decisions log updated. Commit `40a8781` on main. **High**

## 2. C3, the moved pin with no "Confirm the new pin" (website, staging)
- **Cause:** the Confirm panel was there, but on a phone it sat in the side column **below the whole event form**. After you saved, it was off screen, and the map still showed only the old pin, so nothing looked pending. Staging confirmed the new pin **was** held as pending on the R9 test race. It was a layout bug, not a data bug. **High**
- **Fix (`fdc8b32`):** the panel and a notice now show **at the top** of the admin and organiser race pages. The waiting pin is an amber marker joined to the live pin by a dashed line, with its coordinates under the map. A diagnostics update (`3df97dd`) shows the start pin, any waiting pin and the ticks.
- **Tests:** website end-to-end at phone width, for admin and organiser, on published and postponed races. CI **success** (49134116948). **High**
- **Staging:** "Deploy web" **success** (49134948742, 13 Dec 16:35 UTC). Screenshot at phone width: `docs/reports/img/c3-new-pin-phone-2026-12-13.png`. **High**
- **Your check:** on staging, move the start pin of a live race on your phone. The amber pin and "Confirm the new pin" should show at the top straight after saving.

## 3. main merged into phase-6; all Phase 6 tests re-run
- Merge commit `247d29c`, then everything below on top of it. **High**
- **Latest full run** (local, after the last code change, `e056a44`), all PASS. **High**

  | Suite | Result |
  |---|---|
  | pgTAP | 878 tests in 55 files |
  | App (jest) | 292/292 |
  | Shared (vitest) | 152/152 |
  | ui-tokens | 17/17 |
  | Typecheck | app, web and shared |
  | Lint | 0 errors |
  | Website end-to-end | events, maps, official results, sponsor card, sharing, organiser/admin, clubs, security headers, age gate |

- **CI on `e056a44`: success** (49140868369). One earlier run (`ddab60f`) failed: the sign-in redirect lacked the security headers on Cloudflare. That was fixed in `e056a44`.
- Since then there is one small app fix, `7cd12b8`: the avatar showed "A(" for "Ana (sample)". It has a unit test and goes out with the next push.

## 4. Message status
| Message | Status |
|---|---|
| **2026-12-12-01** | Done except: **lock-screen stats option A failed the emulator check, so it is out of the build** (off switch kept; plan in `docs/phase-4-5/LOCK-SCREEN-STATS-PLAN.md`). **`PHOTOS_PURGE_SECRET` is still not created**: it's approved, but it is only needed once Phase 6 is on staging. Photo screenshots: 7 of 8 (the "Post a photo" **screen** is still missing; the button shows in the badge-grid shot below). **Reaction style is your choice** after you try it. |
| **2026-12-12-04** (6.10–6.25) | **Built:** 6.11, 6.12, 6.13, 6.14, 6.16, 6.17, 6.18, 6.19, 6.20, 6.21, 6.22, 6.23, 6.24, 6.25 (table below). **Waiting on you:** 6.10 Sentry (you create the account; steps in `docs/phase-6/SENTRY.md` on `phase-6`; I ask before any DSN is stored); 6.15 heat guide (needs your OK to call Open-Meteo, a new third-party service). **6.18:** your 13 Dec decision (share sheet only, no WhatsApp button) matches the build in `9276a5b`. Nothing to change. |
| **2026-12-13-01** | **C5 done** (header says "Auto-paused"). **6.26 graphics done** (section 5). |
| **2026-12-13-02** | **C1, C2, C5 fixed with tests** (`ca2700d`). C1: switching auto-pause mid-run now applies from then on, and time already counted never changes. C2: the "Recording stopped" prompt shows after 30 s with no GPS fix. **C3 done** (section 2). **Still open:** the C1 emulator step and R3 re-run need an APK, so they go with the Phase 6 APK. **C4** (≥ 1.5 km walk) is your phone test on that APK. |
| **2026-12-13-03** | Followed: no Phase 6 APK. The interim shoe art sits in named slots, so the redrawn files swap in as files only. Schedule in section 6. |
| **2026-12-13-04** | Done: only the approved groups were copied from design commit `527101184f4e66c2670e5b135c66f707baf70e82`; hashes are in `apps/mobile/assets/graphics/HASHES.csv` (150 files, checked against the design manifest); the own-rank row shows only when opted in; the tagline is native text under the art, never over the sun. Screenshots in section 5. |
| **2026-12-13-05** (chat, 6.27) | **Built on `phase-6`**: `1649dfc` (server and app), `44b8698` (admin page and e2e), `3b84649` (legal drafts, lawyer questions, Play checklist, screenshot flow). Details, tests and what is **not** done yet in section 6A. Legal texts are **drafts only, not published**: your approval is needed before the pilot. |

**Slices built on `phase-6`** (all with tests; none on staging):
| Slice | What | Commit |
|---|---|---|
| 6.11 | Photo approval switch `photos.require_approval` (off by default), `/admin/photos`, audit-logged | `79650bf` |
| 6.12 | Race-day card on Home (check-in → run → finisher card) | `0b98062` |
| 6.13 | Browse races without an account (from the age gate; no RSVP, check-in, community or photos for guests) | `1a3a968` |
| 6.14 | Side menu in 5 groups plus a Settings screen; hamburger kept | `beb87d4` |
| 6.16 | Spoken km updates (on-device speech, off by default) | `dd15850` |
| 6.17 | Shoe mileage with a replacement reminder (setting) | `dc102f3` |
| 6.18 | Square and tall finisher cards; share sheet only | `9276a5b` |
| 6.19 | Pacing calculator (offline) | `79650bf` |
| 6.20 | Course maps show the length, start and finish ("Start and finish" for loops), app and website | `bb3ec55` |
| 6.21 | Official results import (CSV, permission tick, admin only); runners claim "This is me", opt-in matching | `535d3bd` |
| 6.22 | Workplace teams (`clubs.kind`), "Running clubs / Workplace teams" switch, team summary | `93b4c84` |
| 6.23 | Sponsored finisher cards, **off by default** (`share.sponsored_cards_enabled`), with a permission tick | `ddab60f` |
| 6.24 | Premium switch `premium.enabled` (off); no payments code | `79650bf` |
| 6.25 | Hardening: GitHub Actions pinned to commit hashes; more website security headers | `c823d38`, `e056a44` |
| 6.26 | Approved in-app graphics, light and dark | `c554916` |

Also: **dark-mode contrast fix** (`79ce32d`). The screenshots showed white text on lime at **1.5:1**, so text on lime and red now uses new `onLeaf`/`onDanger` colours, with contrast tests ≥ 4.5:1.

## 5. New graphics (6.26): screenshots, light and dark
Android UI check run **49139742872** on `79ce32d` (GitHub-built test APK, emulator, **not** an Expo build). All sample people and clubs are marked "(sample)"; names are real text. **High**

**Light:** leaderboard (runners), leaderboard with own row, Clubs tab, club board, My Stats, profile header, badge grid, side menu
![Graphics, light](img/graphics-6.26-light-2026-12-13.jpg)

**Dark:**
![Graphics, dark](img/graphics-6.26-dark-2026-12-13.jpg)

Notes:
- Shots 1 and 2 look the same because Ana is in the top ranks, so her row is in the list and no separate own-rank row is needed. The separate row is covered by a unit test.
- Shots 3 and 4 are the same screen (the club board is the Clubs tab).
- The tagline sits under the sun, with no overlap.
- PBs are labelled "Tracked".
- Badges read "Badges are for fun: no prizes, value or rewards."

**Side menu, before / after (6.14). Please approve:**
| Before | After |
|---|---|
| ![before](img/side-menu-before-2026-12-13.jpg) | ![after](img/side-menu-after-2026-12-13.jpg) |

## 6A. In-app chat (6.27): what was built, how it was tested, what's left
Every point in message 2026-12-13-05, against the build:

| Requirement | Built | Where it's tested |
|---|---|---|
| 1-to-1 and groups (max 25, creator is admin; admin passes on when they leave); unread counts; Sent / Delivered | Yes | pgTAP; jest |
| Push notifications respecting settings; one chat notification per conversation, none for requests or muted chats | Yes | pgTAP |
| Who can message you: Everyone / People I follow / People who follow each other (**default**) / Nobody; others become a request (accept / delete / block), no notification | Yes | pgTAP (every setting); e2e (request → accept) |
| Text, emoji, own photos: location/EXIF removed, 1600 px, 2 MB limit; blocked-words filter; "You are leaving RunLime" link warning; no voice/video/files | Yes | e2e (stored file has no EXIF or GPS text); pgTAP (words filter); jest (link warning) |
| Block both ways; report message or conversation (incl. harassment, spam, sexual content, **may involve a minor**); mute; leave; delete for me; delete for everyone within 15 min | Yes | pgTAP; jest |
| Admins see only the reported messages + 20 before, at `/admin/chat-reports`; **every view audit-logged**; warn / remove / suspend chat / suspend account | Yes | pgTAP; e2e (view count 1 after opening; remove → suspend chat → send refused) |
| "Minor" and sexual-content reports send the urgent alert email | Yes | pgTAP (`report_is_urgent`); unit (`alerts.test`) |
| Rate limits per minute/day; new-conversation limits, stricter under 7 days; group invite limits | Yes, all settings | pgTAP |
| RLS: only participants read; blocked user, removed member, non-participant refused | Yes | pgTAP; e2e (non-participant reads nothing) |
| Encrypted in transit and at rest, **not end-to-end**, said plainly in the in-app help and the Privacy draft | Yes | Screenshot 20 (help text) |
| Data download includes chats; deletion removes your messages ("Deleted user" in groups); reported messages kept 12 months after closing (daily purge) | Yes | pgTAP; e2e (export has the message) |
| `chat.enabled` kill switch + per-user chat suspension | Yes | pgTAP; e2e |
| Chat in the side menu's Community group with an unread badge | Yes | jest (badge "Chat, 4 unread") |
| Draft Privacy, Terms (§3B) and Community Guidelines text | **Drafts only**: `docs/legal/drafts/phase-6/chat-phase-6.md` | Needs your approval before the pilot |
| Lawyer questions | `docs/legal/REVIEW-PACK.md` §3 item 6 and questions 17–23 | |
| Play user-to-user items | `docs/phase-8/PLAY-USER-TO-USER.md` (Data safety rows, UGC, Child Safety Standards, named contact, content rating) | **Medium** confidence: re-check Play's live pages in Phase 8 |

**Test results today:** pgTAP 941/941 (56 files; chat file 63 checks); mobile jest 307/307; shared unit 154/154; web end-to-end tests all pass in CI (Cloudflare runtime), including the new chat test; typecheck and lint clean; **CI green** on `44b8698` and `3b84649`. **High**

**Not tested yet:**
- Realtime live updates on a real phone. The app also checks every 15 s and has pull-to-refresh, so it works without Realtime. That goes with the Phase 6 APK.
- Push notifications for chat on a phone (same APK).
- An end-to-end group test with 25 members. The 25 limit is tested in pgTAP only.
- Account deletion and the full set of privacy settings are tested in pgTAP, not e2e. The e2e test covers request → accept, photo EXIF, report → admin view → audit → actions, and the data download.

**Free tier (Supabase Realtime), checked today:** Free plan allows **200 concurrent connections, 100 messages a second and 2 million messages a month** ([Supabase limits](https://supabase.com/docs/guides/realtime/limits), [pricing](https://supabase.com/pricing)). A friends pilot is far below that. No new service was added: Realtime is part of the same Supabase project (noted in `docs/operations/THIRD-PARTY-SERVICES.md`). **High** for the figures; Supabase can change them.

**Screenshots, light and dark** (GitHub-built test APK against a throwaway local Supabase with sample people; Android UI check run **49175912754** on `912b296`). Order: chat list, requests, a request opened, a conversation, its options, a group, chat settings.

**Light:**
![Chat, light](img/chat-6.27-light-2026-12-13.jpg)

**Dark:**
![Chat, dark](img/chat-6.27-dark-2026-12-13.jpg)

## 6. Dated plan to 31 Dec (with chat), and whether it fits
| Dates | Work |
|---|---|
| 13 Dec | **6.27 chat built** (done early; was planned for 14–18 Dec) |
| 14–18 Dec | Chat follow-ups from your feedback; 6.15 if you OK Open-Meteo; 6.10 once the Sentry account exists; the "Post a photo" screenshot; tidy-ups. Spare days absorb any delay |
| 19 Dec | **Designer delivers the redrawn shoe graphics** |
| ~20 Dec | **You review the shoe graphics** |
| 21–22 Dec | Shoe graphics swapped in (named slots); hashes; screenshots |
| 23 Dec | **Phase 6 APK** (Expo build 8 of 15): secret scan, permission check, UI checks, **C1 emulator step + R3 re-run** |
| 24–31 Dec | Fixes from the checks; 6.10 Sentry once your account exists; 6.15 if you OK Open-Meteo; a second APK only if needed (build 9) |
| 1–10 Jan | Your testing (including C4, the 1.5 km walk) |
| ≥ 15 Jan | Pilot |

- **Does it all fit by 31 Dec?** **Yes. Confidence Medium-High** (was Medium). Chat is built and tested 5 days early. The main risk now is the shoe graphics: if they arrive after ~20 Dec, the APK moves one day for each day late. Chat on a real phone (Realtime, push) is first tested on that APK.
- **Fallback date if it slips: 7 Jan 2027**, with your testing 8–14 Jan, still before the 15 Jan pilot. **No scope will be cut without your decision.**
- **Supabase Realtime, free tier:** checked today, see section 6A.

## 7. APK budget (Expo free tier, Android)
- **December: 7 of 15 builds used:** 194bdb62, 1e3d941c, d0b6bcf8, 4fc6599e, cacd6244 (not used), 59731e0e, 0ecc6915. **High**
- **Planned:** 1 Phase 6 APK (~23 Dec), plus at most 1 fix APK. That leaves ≥ 6 spare.
- Emulator checks use GitHub-built test APKs, which do not count toward the Expo builds.

## 8. Questions for you
1. **Side menu:** approve the "after" layout (section 5)?
2. **6.15 heat guide:** OK to use Open-Meteo? It's free and needs no key, but it's a new third-party service: the register and the Privacy Policy would be updated first.
3. **6.10 Sentry:** create the account when convenient (`docs/phase-6/SENTRY.md` on `phase-6`). I'll ask before storing any DSN.
4. **Official results (6.21):** listing names and times from a CSV raises a privacy question for the lawyer (in `docs/phase-6/OFFICIAL-RESULTS.md` on `phase-6`). Until you decide, imports need the "permission" tick, and only admins can import.
5. **Lock-screen stats:** they stay out (option A failed the emulator check). Do you want another attempt after the pilot (BACKLOG), or none?
6. **Reaction style for photos:** your choice once you try it on the Phase 6 APK.
7. **Chat legal texts:** please read the drafts in `docs/legal/drafts/phase-6/chat-phase-6.md` (on `phase-6`). They need your approval before the pilot, and the lawyer questions 17–23 should go with the review pack.
8. **Chat child-safety contact (Phase 8):** Google Play needs a named child-safety contact. Until RunLime Limited exists, that would be you. Confirm when we reach Phase 8.
9. Still open from earlier reports: the Firebase key restriction, whether to make the repo private, and `PHOTOS_PURGE_SECRET` (created only once Phase 6 goes to staging, with your approval at that point).

## 9. Credentials
**None created, changed or deleted. No sync ran.** **High**

---
Previous report: [2026-12-13-0545 inbox 12-12-03](2026-12-13-0545-inbox-12-03-apk-0ecc6915.md).
