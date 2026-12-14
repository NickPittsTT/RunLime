# Messages 2026-12-13-06 and 2026-12-14-01: race-only counting, voice coach, heat guide, organiser results, lawyer pack (14 Dec 2026, Port of Spain)

> **Where things stand.**
> - **2026-12-14-01 (legal) is done first, as you asked.** Findings L1–L6 and L8 are fixed. The consolidated lawyer pack is in `docs/legal/lawyer-pack-2026-12/` on `phase-6`: Word files, one combined PDF, a read-me with 33 questions, a feature summary and a ZIP (section 1). **Nothing is published.**
> - **2026-12-13-06** is built on `phase-6` with tests: race-only counting with the re-based badges (**please confirm**, section 3), Cheer, the 6.28 voice coach with Run/Walk, the 6.15 heat guide and organiser-published results.
> - **Lock-screen stats:** **passes every check you set** on the emulator (run **49227233787** on `c1ef269`): 12 minutes locked with time, distance and pace updating; no background-location permission; R0, R3 and RO pass; voice coach speaks while locked; the off switch works; battery note in section 6. **It is in the Phase 6 build.**
> - **No Phase 6 APK has been built** (2026-12-13-03). Phase 6 is still only on `phase-6`, not on main or staging.
> - **No credentials, keys, tokens or environment variables were created, changed or deleted**, and no public-value sync ran.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 1. Message 2026-12-14-01: legal findings and the lawyer pack
**Where:** `docs/legal/lawyer-pack-2026-12/` on `phase-6` (commit `2ec49f1`). Download the ZIP `RunLime-legal-pack-2026-12-14.zip` from that folder on GitHub (open the file, then "Download raw file"). **High**

| In the pack | File |
|---|---|
| Read me first: what RunLime is, the operator, the pilot (18+, Trinidad and Tobago, free), the document list, and **33 questions for the lawyer** | `00-READ-ME-FIRST.md` and `.docx` |
| One-page feature summary: every feature that touches personal data, who sees what, pilot or planned | `word/01-FEATURE-SUMMARY.docx` |
| 12 consolidated documents (base text and Phase 6 changes merged, each marked **"DRAFT FOR LEGAL REVIEW"** with the version date 14 December 2026): Terms, Privacy, Community Guidelines (with chat rules), Moderation, Child Safety, Health Disclaimer, Pilot Notice, Photo Upload Statement, Community Times, Refunds, Account Deletion, Support | `word/D01-…` to `word/D12-…` (Word, for tracked changes); Markdown in `source/` |
| All of the above in one PDF (40 pages) | `RunLime-legal-pack-2026-12-14.pdf` |
| The whole folder | `RunLime-legal-pack-2026-12-14.zip` |

**Findings:**
| ID | Fix | Where |
|---|---|---|
| L1 | PostHog and "usage analytics" removed. The Privacy Policy now says **no third-party analytics or advertising service**. RevenueCat and Sentry are listed only "when added". I also removed a duplicate weight row that said weight is stored with consent: the app keeps weight **on the phone only** (checked in the code) | `privacy-policy.md` (published file, new draft8) |
| L2 | "Likes" renamed to **cheers** everywhere. Who sees what now matches the build: everyone who can see a photo sees the count and whether they cheered; **nobody, not even the poster, sees a list of who cheered** (the build has no such list); the poster gets a count notification | Phase 6 drafts, the review pack, consolidated Terms §3A and Privacy §3 |
| L3 | Feedback (with an optional screenshot the user previews; no location), the pilot survey, and usage counts (daily totals per feature in our own database, **not linked to anyone**, opt-out in Settings) | `privacy-phase-6.md`; Privacy §2.7 and §5 in the pack |
| L4 | Sponsored finisher cards: sponsor's logo and line, your choice to share, **nothing sent to sponsors**, sponsor content rules and refused categories | New Terms §3C; Privacy §2.6 |
| L5 | Chat in the Child Safety Policy: how to report, "may involve a minor" reports go to the top, the urgent alert, preserving the reported messages, and reporting to the authorities | `child-safety-policy.md` point 3a |
| L6 | Heat guide, voice coach, guided workouts and training plans: general guidance only; stop if unwell; see a doctor before a training plan | `health-disclaimer.md` |
| L7 | Phase 7 drafts (live location, Health Connect, training plans, Premium) | **Not started**: they come as each Phase 7 feature is built. Lawyer questions 30–33 already flag live location and Health Connect for special attention |
| L8 | Operator: today the owner as sole operator; read-me section 5 lists what's needed when RunLime Limited exists (registered name, company number, registered address and whether it must be shown, company email, signatory, start date, how users are told, tax/VAT status, store developer name and address) | Read-me §5 |
| L9 | The consolidated set above | The pack |

**Also corrected while consolidating** (please note):
- **Account deletion page:** it now lists photos, cheers, comments, chat messages, support messages and feedback, and says your link to an official result is removed while the organiser's line stays unless you ask.
- **Support page:** it no longer says RunLime has no official results.

**Assumptions to check:**
- **6.29 (feedback, survey, usage counts) isn't built yet.** The legal text says counts are **never linked to an account**, so 6.29 must be built that way. The pack marks it "being built".
- **Usage counts are opt-out, not opt-in.** That follows your 13-07 wording ("an opt-out in Settings"). It is lawyer question 25.
- **Sponsor categories are my proposal:** gambling/betting, tobacco/vaping, alcohol at races, weapons, adult content, unproven health or weight-loss products. Lawyer question 15.

**How to rebuild after any change:** `python3 docs/legal/lawyer-pack-2026-12/build_pack.py`. Settings appear as today's value with an asterisk (for example 12\*). Operator details appear as **[operator name]**, **[support email]** and so on.

## 2. Message 2026-12-13-06, item by item
| Item | Status |
|---|---|
| Side menu approved | Recorded (CLAUDE.md decisions log) |
| 6.15 heat guide with Open-Meteo, approximate location, no key | **Built** (`d054f34`). The register row and the Privacy line were written **first**, in the same commit. Screenshots in section 5. **Note:** Open-Meteo's free service is for **non-commercial use**. That's fine for the pilot; before launch we decide on their paid plan or another provider (lawyer question 29) |
| Sentry | Waiting for you to create the account (`docs/phase-6/SENTRY.md`). I'll ask before any DSN is stored |
| 6.21 organiser results | **Built** (`d054f34`, test fix `95fed57`). Verified organisers upload results for **their own** races with the tick "I have the right to publish these results on RunLime, and I am responsible for them being accurate". Also: opt-in "This is me", audit log with the uploader's role, remove one line on request, a "Report a result" link, and the label "Official results from [organiser]". Organiser responsibility line added in the draft Terms §6 |
| Lock-screen stats in the build | **In the build, all checks pass** (run **49227233787** on `c1ef269`, section 6). Root cause of the earlier failures found and fixed: our native patches were never compiled into the app (`aa45551`). A safer notification-only update (`2eb6e4e`) |
| Cheer reaction | **Done** (`99c37e4`): on, default Cheer, switchable by setting; no "Like" wording; no list of who cheered |
| 6.28 voice coach with Run/Walk | **Built** (`f9b0d0e`, layout fix `f4f137e`). Section 4 |
| Race-only counting | **Built** (`e0711cb`): leaderboards, club and team boards and badges count only race-linked runs and confirmed official results, each race once. Everyday runs and walks feed personal stats only. Server: `public.race_activity()` |
| Badge re-base | Built as proposed. **Please confirm** (section 3) |

## 3. Badges re-based: please confirm
Badges now count race activity only. The thresholds are settings.

| Badge | Now earned by | Setting |
|---|---|---|
| First Stride | your first race-linked run or confirmed official result | – |
| Road Regular | 5 races | `badges.road_regular_runs` = 5 |
| Century Club | 100 km in total at races | `badges.century_km` = 100 |
| Race Regular | 10 race check-ins (admin-confirmed ones count, labelled) | `badges.race_regular_checkins` = 10 |
| Long Run 21K | one race of at least 21.1 km | `badges.long_run_km` = 21.1 |

**Two points to confirm:**
1. **Official results count** toward First Stride, Road Regular, Century Club and Long Run 21K once the runner taps "This is me". Each race counts once; the official result is used if both exist.
2. **A walk linked to a race counts** (for example a fun walk you checked in to). Everyday walks never count.

## 4. Voice coach (6.28) and Run/Walk
- **At Start:** choose Run or Walk. Voice: Off / Updates only / Updates + motivation. Distance updates every km or ½ km. Time updates off, every 5 or every 10 minutes. An optional distance goal (3K, 5K, 10K, 21.1K) adds halfway and last-500 m encouragement. After the run, the summary lets you switch between run and walk.
- **Lines:** 44 motivation lines (you asked for at least 40), listed in `docs/phase-6/VOICE-LINES.md` on `phase-6`. **Please read and approve them.** The first 30 seconds and paused time are quiet.
- **Defaults:**
  - **New users** start on "Updates + motivation".
  - **Existing users** start on "Off", so nobody is surprised mid-run. "Existing" means the phone already has run settings saved; that is my assumption.
  - Anyone who had the older km updates switched on gets "Updates only".
- **Music:** goes quieter while the coach speaks (Android audio ducking), then comes back.
- **Walks:** shown as "Walk · …" in your history, with their own count on My Stats. **Personal bests come from runs only.** Walks never count on boards or badges, unless linked to a race (section 3).
- **Start screen fix:** the first screenshot run showed the new voice options pushed **Start** off the screen. **Start now sits directly under Run/Walk**, with the settings below it (screenshots in section 5).
- **Tests:**
  - unit tests for the coach (11), the shared rules and the lines;
  - pgTAP for the `activity_type` column;
  - app tests for the Start screen and the summary.
  - Locked-screen speech on the emulator: **pass**: 3 messages over 3 km with the screen locked, all 3 finished by the speech engine, 0 refused (run **49227233787** on `c1ef269`). **High**

## 5. Screenshots, light and dark
Android UI check run **49204371875** on `95fed57` (GitHub-built test APK on an emulator, **not** an Expo build). Order: heat guide (real Open-Meteo weather), Start with Walk and "Updates + motivation", and the Start options. **High**

**Light:**
![Heat guide and Start screen, light](img/heat-voice-6.15-6.28-light-2026-12-14.jpg)

**Dark:**
![Heat guide and Start screen, dark](img/heat-voice-6.15-6.28-dark-2026-12-14.jpg)

The second and third shots are the same because everything fits on one screen now that Start sits near the top.

## 6. Lock-screen stats: what happened
Emulator run **49227233787** on `c1ef269`, GitHub-built APK (not an Expo build). **High** for everything in this table.

| Your 13-06 condition | Result |
|---|---|
| Locked at least 10 minutes, stats update | **PASS**: 723 s locked. Six samples, each showing time, distance and pace, with distance growing: 0.63 → 1.11 → 1.58 → 2.06 → 2.55 → 3.03 km (e.g. "10:43 · 3.03 km · 3:32 /km"). 136 updates, at most one per 5 s |
| No `ACCESS_BACKGROUND_LOCATION` | **PASS**: 0 mentions in the installed app |
| R0 (Stop → "Stop this run?" → summary within 2 s → saved) | **PASS**, right after unlocking |
| R3 (auto-pause off, standing still, locked: time keeps counting) | **PASS**: 698 s → 764 s over about 60 s |
| RO (swipe-away and force-stop, reopen: unfinished-run prompt, save) | **PASS** |
| Off switch (`tracker.lockscreen_stats_enabled` = false) | **PASS**: 0 updates; the notification keeps its standard text |
| Voice coach while locked | **PASS** (section 4) |

**Battery note.** App CPU while locked: **0.20 CPU-seconds per minute** with lock-screen stats on, **0.14** with them off. That is about 0.06 CPU-seconds a minute more, about 4 seconds of CPU per hour of running. GPS dominates battery use either way. This is an emulator measurement; your phone test is the real check. **Medium**

**What went wrong before, and the fixes** (all on `phase-6`):
1. **Correction to an earlier report:** the earlier report said "option A failed" on the phone. That was wrong about the cause. Expo SDK 57 ships its modules **precompiled**, so our patches to expo-location (lock-screen text) and expo-speech (ducking) were **never in any APK**. Fixed in `aa45551`: the two modules are now built from source. A new **native-patch check** fails any build whose app code lacks both patches. It runs in every emulator check and every Expo build log; this run shows both present. **High**
2. **Safer update:** the first version re-sent the run's location settings to change the text. If that landed just as the phone unlocked, it could restart recording. Now one native call changes **only the notification text** and never starts, stops or restarts anything (`2eb6e4e`). Upstream expo-location behaviour is otherwise unchanged. **High**
3. **R0 failures on 14 Dec were the test script, not the app.** After unlocking, the script stopped sending simulated GPS. After 30 s with no fix, your C2 "Recording stopped" prompt replaced the live screen before Stop was tapped. That's correct behaviour, and a real phone keeps receiving GPS. The script now keeps GPS coming during the Stop step (`c1ef269`). Diagnosis: activity lifecycle and crash logs showed no crash and no restart; the app only showed the C2 prompt. **High**
   - Runs that failed for that reason: 49208764053, 49213971617, 49218443058, 49223065705.
4. **Check on your phone (Phase 6 APK):** lock the phone for 10+ minutes on a run; unlock and Stop at once; also stand still for 30+ seconds with the screen on (the C2 prompt should appear and go away once you move).

## 7. Tests (what was and was not tested)
| Suite | Result |
|---|---|
| CI on `95fed57` (gitleaks, lint, typecheck, unit tests, pgTAP, Security Advisor, website end-to-end on the Cloudflare runtime) | **success** (49204319668) |
| CI on `aa45551` (native patches fix) | **failed** (49208738238): pgTAP `046_race_day_card` tests 3–7. The test made a race starting 10 minutes from now; CI ran just before midnight Port of Spain, so the race fell on tomorrow. Test fixed in `b999371` (the race starts 10 minutes ago when +10 would cross midnight). **High** |
| CI on `b999371` | **success** (49209218825) |
| CI on `2eb6e4e` (notification-only update) | **success** (49218444348) |
| Emulator, lock-screen stats, R0, R3, RO, off switch, voice locked | **all pass** (49227233787 on `c1ef269`) |
| App (jest) after the lock-screen change | 329/329; typecheck clean; app boundary check pass |
| pgTAP, local | 974/974 (59 files) |
| App (jest) | 329/329 |
| Shared (vitest) | 177/177; legal document tests 23/23 after the legal edits |
| Organiser results, website end-to-end | 2/2 locally after the fix; also passed in CI |

**Not tested:**
- Anything on a real phone: no APK was built.
- The heat guide's "Near me" on a phone. The emulator shot uses a town.
- The lawyer pack's Word files were checked as PDF renders, not opened in Microsoft Word.

**One failure found and fixed:** the new organiser-results web test failed in CI (run 49201848601). The test opened the race page before sign-in had finished. This was a test-timing fault, not an app fault: the database check passed when I ran it directly. Fixed in `95fed57`.

## 8. Plan to 31 Dec, and whether it fits
| Dates | Work |
|---|---|
| 14 Dec | 13-06 and 14-01 done; lock-screen stats pass every emulator check |
| 15–18 Dec | 6.29 feedback, survey and usage counts (from 13-07; **I'll act on 13-07 and 13-08 when you tell me to**); Sentry once your account exists; the "Post a photo" screenshot |
| 19 Dec | Designer delivers the redrawn shoe graphics |
| ~20 Dec | You review them |
| 21–22 Dec | Shoe graphics swapped in |
| 23 Dec | **Phase 6 APK** (Expo build 8 of 15): secret scan, permission check, **native-patch check**, UI checks, C1 emulator step, R3 re-run |
| 24–31 Dec | Fixes; a second APK only if needed (build 9) |
| 1–10 Jan | Your testing (including C4, the 1.5 km walk, and the voice coach with music) |
| ≥ 15 Jan | Pilot |

- **Does it fit by 31 Dec?** **Yes, confidence Medium.** The risks:
  - the shoe graphics: each day late moves the APK one day;
  - 6.29 is not built yet.
- **Fallback: 7 Jan 2027**, with your testing 8–14 Jan, still before the 15 Jan pilot.
- **No scope will be cut without your decision.**

## 9. APK budget (Expo free tier, Android)
- **December: 7 of 15 used** (194bdb62, 1e3d941c, d0b6bcf8, 4fc6599e, cacd6244 not used, 59731e0e, 0ecc6915). **High**
- **Planned:** 1 Phase 6 APK (~23 Dec), plus at most 1 fix APK.
- Emulator checks use GitHub-built APKs, which don't count.

## 10. Questions for you
1. **Badges:** confirm the re-base in section 3, including its two points (official results count; race-linked walks count).
2. **Voice lines:** approve `docs/phase-6/VOICE-LINES.md`, and the default "Off" for existing users (section 4).
3. **Lawyer pack:** send it to your attorney (section 1). Three assumptions are flagged there: 6.29 counts never linked to anyone; opt-out for counts; the sponsor categories.
4. **Open-Meteo after the pilot:** their free plan is non-commercial. We decide before launch: their paid plan, or another provider.
5. **Sentry:** create the account when convenient.
6. **Inbox 2026-12-13-07 and -08** are in the inbox list. I haven't acted on them, because you haven't told me to. I read only the 6.29 part of 13-07, because 14-01 refers to it.
7. Still open: the Firebase key restriction, whether to make the repo private, and `PHOTOS_PURGE_SECRET` (only once Phase 6 goes to staging, with your approval then).

## 11. Credentials
**None created, changed or deleted. No sync ran.** **High**

---
Previous report: [2026-12-13-2300 inbox 13-01 to 13-05, chat](2026-12-13-2300-inbox-13-01-to-13-05-chat.md).
