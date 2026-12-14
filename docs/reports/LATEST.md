# Owner answers of 14 Dec and message 2026-12-13-07: feedback, survey and usage counts; dated plan with Phases 7 and 8A (14 Dec 2026, Port of Spain)

> **Where things stand.**
> - **Your 14 Dec answers are recorded** in CLAUDE.md (on `phase-6` and main):
>   - the badge re-base is confirmed;
>   - the voice lines stay a draft until you approve them;
>   - Codex and ChatGPT keep to their own branches, and I don't touch them.
> - **Voice lines:** the app can't speak them until you approve. A new setting, `voice.motivation_lines_approved`, is **off**. While it is off, the Start screen offers only **Off** and **Updates only**, and the coach speaks updates only (section 2).
> - **2026-12-13-07 (slice 6.29) is built** on `phase-6`, with tests (section 1):
>   - Send feedback, with an optional screenshot;
>   - the pilot survey, a draft that is not scheduled;
>   - usage counts that are totals only, with an off switch;
>   - three new admin pages.
>
>   **CI passes**, including three new end-to-end tests.
> - **2026-12-13-08 (Phase 7)** starts on `phase-7` **after the Phase 6 APK is delivered**, as you said. The dated plan for Phases 7 and 8A is in section 4. Honest answer: **everything built ~26 Jan; pilot no earlier than ~9 Feb.**
> - **No Phase 6 APK yet.** It still waits for the reviewed shoe graphics. Phase 6 is still only on `phase-6`, not on main or staging.
> - **No credentials, keys, tokens or environment variables were created, changed or deleted.** No public-value sync ran.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 1. Message 2026-12-13-07: slice 6.29, item by item
| Requirement (13-07 §1) | Status |
|---|---|
| **Send feedback** in the side menu under Settings and help | **Built.** It is in the side menu and in Settings → Help. **High** |
| Category, free text, an **optional screenshot** you can preview and remove | **Built.** Categories: Something isn't working, An idea, Something is confusing, Something I like. Text is 5 to 2,000 characters. The screenshot comes from the phone's picker (no media permission). It is shown before sending and can be removed. The phone re-encodes it, which drops location and other hidden details, and the server strips them again (end-to-end test with a GPS-tagged photo). **High** |
| Screen name, app version and phone model attached automatically, **no location** | **Built.** The screen is the one open before Send feedback, as a route pattern such as `race/[id]`, never an id. **The form shows what will be sent, and the screen name can be switched off.** Phone model is brand and model only (for example "Xiaomi Redmi Note 13"). The table has no location column (pgTAP test). **High** |
| Stored in Supabase; admins see it at `/admin/feedback` | **Built.** Shows category, name, text, screen, version and phone. Screenshots open through 10-minute signed links. Close with a note; an open count shows in the admin menu. **High** |
| Kept 12 months after closing (as support messages) | **Built.** Setting `feedback.retention_months` = 12. Closed feedback without a screenshot is deleted each night. Feedback with a screenshot is deleted from a button on the Feedback page, which deletes the file first (files can't be deleted from inside the database). Screenshots are also deleted before account deletion (app and website). **High** |
| Shake or long-press shortcut "if it's simple" | **Not built.** Shake needs a new sensor library in the app. A long-press on every screen means changing every screen's header. Neither is simple, so I left it out (question 3). |
| **Pilot survey**: admin-scheduled, 5–10 questions, answered once, optional, CSV for you | **Built.** `/admin/surveys`: create, edit and schedule surveys (Port of Spain times). Answered once; every question is optional. **Download results (CSV)** gives answers only, no names or ids, and text that looks like a spreadsheet formula is made harmless. **Make answers anonymous** unlinks every answer from its account after your review. The app shows "Pilot survey" in the menu and Settings only while one is open and not yet answered. **High** |
| Survey questions incl. "Would you use chat?", "Which would you pay for?", a price question | **A draft is ready for you to review** on the Surveys page, **not scheduled**, so nobody sees it. 8 questions: ease of use, which parts you used, chat, which Phase 7 features you'd pay for (the 13-07 list), price per month in TT$ bands, would you recommend, what to fix first, anything else. Edit it freely before you schedule it. |
| **Usage counts**: screens and features, per day, no analytics SDK, no ad id, no location | **Built.** Counts such as `screen:race/[id]` = 3 or `run.start.walk` = 1 are kept on the phone and sent as totals every few minutes and when the app goes to the background. The server table has **no user, device or location column**, so totals can't be linked to anyone (pgTAP test). One upload is capped per feature (setting `usage.max_per_feature`). Features counted: runs and walks started, photos posted, cheers, chat messages and chat photos, feedback sent, surveys answered. **High** |
| A simple admin page with charts | **Built.** `/admin/usage` shows bar charts for the last 7, 28 or 90 days: features, screens opened, and screens per day. **High** |
| An opt-out in Settings | **Built.** Settings → Your data → **Share usage counts** (on by default, as 13-07 says "opt-out"). You can also turn it off for everyone with the setting `usage.enabled`. **High** |
| A line in the draft Privacy Policy | **Done** in `docs/legal/privacy-policy.md` on `phase-6` (not published): feedback, survey answers and usage counts, with what we keep and for how long. The lawyer pack already describes 6.29 the same way (L3), so **the pack your attorney has still matches the build**. No new outside service, so the third-party register doesn't change. **High** |
| Data download | Feedback you sent and your survey answers are in "Download my data" (pgTAP test). **High** |
| Tests: RLS, admin-only views, pgTAP, unit tests, screenshots | Section 5. |

**Assumptions to check:**
- **The survey draft is my wording.** Its "pay for" options use the 13-07 list, with "First 5K" in place of the trademarked programme name.
- **Usage counts are on by default** (opt-out), per 13-07. This is still lawyer question 25.

Commits on `phase-6`:
- `2d01307`: database
- `52880f1`: app and the `feedback` Edge Function
- `abf0f7e`: admin pages, end-to-end tests and the privacy draft
- `18d8d16`: emulator screenshots
- `0984059`: sample-data date fix for the emulator screenshots

## 2. Your 14 Dec answers
| Answer | Done |
|---|---|
| 1. Badge re-base confirmed (official results after "This is me"; race-linked walks count; everyday walks never) | Recorded in CLAUDE.md. The build already works this way. |
| 2. Voice lines stay a draft; defaults Off for existing users and "Updates + motivation" for new users | Setting `voice.motivation_lines_approved` = **false** (`1b792e3`). While it is false: the Start screen offers **Off** and **Updates only**; anyone set to motivation gets updates only; new users start on Updates. **Once you approve and the setting is switched on**, new users get "Updates + motivation" with no new APK. Existing users stay Off. I will never switch it on without your approval. Tests: unit 3/3 and screen tests. |
| 3. Act on 13-07 now; 13-08 after the Phase 6 APK; 13-09 in the plan | 13-07: section 1. 13-08 and 13-09: section 4. The Phase 7 list is recorded in `docs/phase-7/IDEAS.md` on main, as 13-07 §2 asked, with the "superseded by 13-08" note. |
| 4. Sentry account later this week; ask before any DSN | Waiting. I'll ask before storing anything. |
| Codex: training plans, guided workouts and First 5K, race-day pace plan, advanced stats on `codex/phase-7-logic` | Recorded in CLAUDE.md. **I won't build those four or touch that branch.** I'll integrate them when you ask, after the Main Reviewer's Friday review and your approval. |
| ChatGPT drafts on `chatgpt/owner-week-2026-12-14` | Ignored until the Main Reviewer has reviewed them. |

## 3. Screenshots, light and dark
Emulator, GitHub-built app with sample data (run 49270661896 on `18d8d16`). From left to right:
1. Send feedback with a category and text;
2. "Sent with your feedback": the screen name with its own switch, the phone model, and "Never your location";
3. Settings with the **Share usage counts** switch and **Send feedback**.

![Send feedback and Settings, light](img/feedback-6.29-light-2026-12-14.jpg)
![Send feedback and Settings, dark](img/feedback-6.29-dark-2026-12-14.jpg)

The phone model reads "google sdk_gphone64_x86_64" because this is the emulator; on your Redmi it will be its brand and model.

## 4. Dated plan: Phase 6 APK, Phase 7, Phase 8A, pilot
**Assumptions:**
- the shoe graphics arrive on 19 Dec as planned;
- the Codex modules pass the Friday review and you approve them by about 4 Jan;
- I work through the holidays;
- your testing takes about a week each time.

| Dates | Work |
|---|---|
| 14 Dec | 6.29 done (this report) |
| 15–18 Dec | Sentry once your account exists (I'll ask before the DSN). The "Post a photo" screenshot. Phase 6 security and RLS re-check (part of 8A). Pilot data-wipe dry run |
| 19–22 Dec | Shoe graphics: delivered, you review, swapped in |
| **23 Dec** | **Phase 6 APK** (Expo build 8 of 15): secret scan, permission check, native-patch check, emulator UI checks, C1 step, R3 re-run |
| 24 Dec – 3 Jan | **Phase 7 starts on `phase-7`** (from `phase-6`): <br>• `premium.features.<id>` switches (free or premium, changeable without an APK) <br>• the **never-paywalled list** enforced in code and tests <br>• the "Premium (free during the pilot)" label <br>• the paywall screen behind the switch, with no billing <br>• **live location sharing (free, safety)** <br>• smart race alerts (basic alerts stay free) <br>• the "Open music" button <br>• L7 legal drafts for each feature as it's built |
| 1–10 Jan | **Your Phase 6 testing** (doesn't wait for Phase 7). Phase 6 fix APK if needed (January build 1) |
| 4–10 Jan | **Integrate the Codex modules** (items 1–4) once approved: screens, the voice coach for guided workouts and First 5K, plans tied to calendar races |
| 11–15 Jan | Health Connect import (exercise, distance and heart rate only; Play health-permission declaration written for Phase 8). Personalisation (finisher-card designs, themes, badge showcase) |
| 16–22 Jan | B2B: club dashboards and announcements, organiser event analytics, Featured listings (website, bank transfer only), workplace leagues |
| 23–26 Jan | Phase 7 security and RLS re-check, L7 drafts complete, billing plan document (no account, product ids or credentials) |
| **~26 Jan** | **Everything built** (Phases 6 and 7). **Confidence: Low to Medium.** Phase 7 is ten features plus the integration |
| 27 Jan | **Phase 7 APK** (January build 2 or 3) |
| 28 Jan – 4 Feb | Your Phase 7 testing. **8A must be finished by then** (below) |
| 5–8 Feb | Fixes; final pilot APK |
| **≥ 9 Feb** | **Pilot** at the race your friend confirms. 13-08 says the pilot date follows completion, so mid-January is no longer realistic |

**Phase 8A** (must be done before the pilot; I start each item as soon as it's unblocked):
| Item | Who | When |
|---|---|---|
| Real backups on | You confirm the master key is saved; then I switch on `REAL_BACKUPS_ALLOWED` | Any time; by 1 Feb |
| Sentry live | You create the account; I ask before storing the DSN | This week, per your message |
| Pilot legal set **approved by you and published in-app** (Terms, Privacy, community rules, chat, photos, results; Phase 7 drafts as built) | You, after the attorney's comments | Phase 6 set by ~10 Jan; Phase 7 additions by ~1 Feb |
| Pilot notice `pilot-2026-12-12-v1` | Built and approved | Done |
| Child-safety contact and reporting route | Built (reports, urgent alert, chat "may involve a minor"); I re-test it end to end | With the 8A re-check |
| Firebase key restriction | You (Google Cloud console); steps in `docs/operations/` | Any time before the pilot |
| `PHOTOS_PURGE_SECRET` | Approved; I create it **only when Phase 6 goes to staging**, and say so in that report | When Phase 6 goes to staging |
| Hosting decision for pilot data | **You decide** (options below) | By ~15 Jan |
| Security and RLS re-check across Phases 6 and 7 | Me | 15–18 Dec (Phase 6), 23–26 Jan (Phase 7) |

**Hosting options for pilot data (you decide). Prices from my knowledge; I'll check the current price pages before you choose. Confidence Medium:**
| Option | Cost | Trade-offs |
|---|---|---|
| A. Keep the current staging project (free) | US$0 | Same project and settings that are tested now. Free-plan limits: about 500 MB database, 1 GB file storage (photos and feedback screenshots share it), **no Supabase backups** (our own encrypted backups cover this once switched on), and it **pauses after a week without activity** (the pilot keeps it active). Test data must be wiped first (data-wipe plan) |
| B. A new free project just for the pilot | US$0 | Clean data from day one. Same free limits. Needs every secret set again (your approval for each), plus another deploy target to maintain |
| C. Supabase Pro for the pilot project | About **US$25 a month** | No pausing, 8 GB database, 100 GB storage, daily Supabase backups. **Needs a card**, so it breaks the free-tiers rule until you say so |

**My recommendation: A for the pilot**, wiped before it starts, with our own backups on. Move to C (or B plus C) before public launch. Photos are the main storage risk: about 1,000 photos fit in 1 GB.

**Phase 8B** (runs in parallel, doesn't block the pilot): RunLime Limited, the D-U-N-S number, the Play organisation account, production signing and app id, store listing, Data Safety and health declarations, Play Billing, trademark clearance, and the lawyer's full review. Steps are in `docs/operations/PLAY-ORG-ACCOUNT.md`.

**APK budget (Expo free tier, Android, 15 a month):**
- **December: 7 of 15 used. High.** Planned: the Phase 6 APK (8) and at most one fix (9).
- **January** (resets 1 Jan): Phase 6 fix during your testing (1–2), Phase 7 APK (1), a Phase 7 fix (1), pilot APK (1): **about 5 of 15**.
- **February:** 1–2.
- Emulator checks use GitHub-built APKs, which don't count.

## 5. Tests (what was and was not tested)
| Suite | Result |
|---|---|
| CI on `abf0f7e` (gitleaks, lint, typecheck, unit tests, pgTAP, Security Advisor, website end-to-end on the Cloudflare runtime) | **success** (49269468147). It includes three new end-to-end tests: feedback with a GPS-tagged screenshot (stored without metadata, admin reads and closes it, deleted before account deletion); survey (answered once, CSV without names, formula made harmless); usage counts (totals only, people can't read the table, admin page). **High** |
| pgTAP | 1013/1013 (60 files); new `054_feedback_survey_usage`: 39 tests. Covered: RLS on all four tables; no person, device or location column; people see only their own feedback; another person can't remove someone's screenshot; daily limit; admin-only lists (MFA required); retention; survey answered once with answers checked; anonymising; data download; usage cap; anonymous users refused. **High** |
| App (jest) | 346/346 (17 new: feedback, survey, usage counts, Settings, side menu); typecheck and lint clean; app boundary check pass. **High** |
| Emulator screenshots, light and dark | **Feedback and Settings screens pass in both modes** (49270661896). The run as a whole failed earlier, in the leaderboard screenshots. The sample race runs were dated Sunday, and on a Monday the weekly board starts that day, so it was empty. **This was a sample-data fault, not an app fault**; it was fixed in `0984059` (checked locally: all 10 sample runners now count this week). The full re-run **passes**: every graphics, chat, heat guide, Start and feedback screen, light and dark (49274669281 on `0984059`). CI on `0984059`: success (49274670952). **High** |

**Not tested:**
- Anything on a real phone: no APK was built.
- **Picking a screenshot with the phone's photo picker on the emulator.** The upload path itself is tested end to end with a real JPEG.
- The CSV opened in Excel. The format was checked in the end-to-end test.
- Usage counts arriving from a real installed app over a day. The send logic is unit-tested; the server is tested in pgTAP and end to end.

## 6. Inbox messages, by ID
| ID | Status |
|---|---|
| 2026-12-12-01 | Done, except `PHOTOS_PURGE_SECRET`, which waits until Phase 6 goes to staging (approved). The photo distinctiveness doc still needs the "Post a photo" screenshot (15–18 Dec) |
| 2026-12-12-04 | Done (sharing plan, Follow RunLime links) |
| 2026-12-13-01 to -05 | Done (13 Dec report). The Phase 6 APK waits for the shoe graphics (13-03) |
| 2026-12-13-06 | Done (14 Dec morning report). Badge re-base now confirmed |
| **2026-12-13-07** | **Done** (section 1). Waiting for your check: the survey draft, and the missing shake/long-press shortcut |
| 2026-12-13-08 | Scheduled: starts after the Phase 6 APK (section 4) |
| 2026-12-13-09 | In the dated plan (section 4) |
| 2026-12-14-01 | Done; L7 comes with Phase 7 |

## 7. Questions for you
1. **Survey draft:** read it at `/admin/surveys` once Phase 6 is on staging, or in the migration file. Change anything, then choose its opening date (for example the last week of the pilot).
2. **Hosting for pilot data:** A, B or C (section 4). I recommend A.
3. **Feedback shortcut:** 13-07 said shake or long-press "if it's simple". It isn't quite (a new sensor library, or a change to every screen header). Is the menu entry enough, or should I add shake (one small library, about half a day)?
4. **Plan:** "everything built ~26 Jan, pilot ≥ 9 Feb" follows from building all of Phase 7 first (13-08). If you'd rather pilot earlier, that means a scope decision only you can make; I won't cut anything without it.
5. Still open from before:
   - voice lines approval (`docs/phase-6/VOICE-LINES.md`);
   - Sentry account;
   - Firebase key restriction;
   - whether to make the repo private;
   - Open-Meteo's non-commercial free plan before launch.

## 8. Credentials
**None created, changed or deleted. No sync ran.** **High**

---
Previous report: [2026-12-14-0930 messages 13-06 and 14-01](2026-12-14-0930-inbox-13-06-and-14-01.md).
