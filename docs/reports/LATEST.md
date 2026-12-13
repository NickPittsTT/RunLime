# Phase 4+5 approval recorded, C3 fixed on staging, Phase 6 slices 6.11–6.26 built; chat (6.27) next (13 Dec 2026, Port of Spain)

> **Where things stand.** Your Phase 4+5 approval and carry-overs C1–C5 are recorded. **C3 is fixed and live on staging** (website only, no APK). main is merged into `phase-6` and every Phase 6 test passes (CI green on `e056a44`). Messages 2026-12-12-01, -12-04, 2026-12-13-01 to -04 are done on `phase-6` except where you or a device are needed (listed below). **2026-12-13-05 (in-app chat, 6.27) is next. I'm starting it now.** This is an interim report. It is updated when chat is done.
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
| **2026-12-13-05** (chat, 6.27) | **Not started yet; next.** Plan and dates in section 6. |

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

## 6. Dated plan to 31 Dec (with chat), and whether it fits
| Dates | Work |
|---|---|
| 14–15 Dec | **6.27 chat, server:** tables, RLS, privacy setting, message requests, block both ways, rate limits, `chat.enabled` and per-user suspension, reports with a limited admin view (reported messages + 20 before) and audit, child-safety alert, data export and account deletion; pgTAP for every policy |
| 16–17 Dec | **6.27 chat, app:** chat list with unread badge (Community group), conversation, requests, groups (up to 25), images with EXIF/location removed, "leaving RunLime" link warning, mute/leave/delete, help text saying it is **not end-to-end encrypted**; Realtime with pull-to-refresh fallback |
| 18 Dec | **6.27 chat, web and docs:** `/admin/chat-reports`; end-to-end tests; draft Privacy/Terms/community-rules text (drafts only, not published); lawyer questions in `docs/legal/REVIEW-PACK.md`; Play user-to-user items in `docs/phase-8/` |
| 19 Dec | Chat screenshots, light and dark (Android UI check); fixes. **Designer delivers the redrawn shoe graphics** |
| ~20 Dec | **You review the shoe graphics** |
| 21–22 Dec | Shoe graphics swapped in (named slots); hashes; screenshots |
| 23 Dec | **Phase 6 APK** (Expo build 8 of 15): secret scan, permission check, UI checks, **C1 emulator step + R3 re-run** |
| 24–31 Dec | Fixes from the checks; 6.10 Sentry once your account exists; 6.15 if you OK Open-Meteo; a second APK only if needed (build 9) |
| 1–10 Jan | Your testing (including C4, the 1.5 km walk) |
| ≥ 15 Jan | Pilot |

- **Does it all fit by 31 Dec?** **Probably, but tightly. Confidence Medium.** Chat is the biggest slice so far; I estimate 5 working days with tests. Two risks:
  1. Chat takes longer than planned.
  2. The shoe graphics arrive after ~20 Dec. That delays the APK one day for each day late.
- **Fallback date if it slips: 7 Jan 2027**, with your testing 8–14 Jan, still before the 15 Jan pilot. **No scope will be cut without your decision.**
- **Supabase Realtime, free tier:** about 200 concurrent connections and 2 million messages a month (**Medium**: from memory of Supabase's published limits, checked again before the chat report). A friends pilot is far below that. Chat falls back to pull-to-refresh if Realtime is unavailable.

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
7. Still open from earlier reports: the Firebase key restriction, whether to make the repo private, and `PHOTOS_PURGE_SECRET` (created only once Phase 6 goes to staging, with your approval at that point).

## 9. Credentials
**None created, changed or deleted. No sync ran.** **High**

---
Previous report: [2026-12-13-0545 inbox 12-12-03](2026-12-13-0545-inbox-12-03-apk-0ecc6915.md).
