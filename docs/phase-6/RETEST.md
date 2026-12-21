# Phase 6 test list (second Phase 6 test APK, Expo build `b5fe22be`, 21 Dec 2026)

**Install link and APK details:** the top of `docs/reports/LATEST.md`. The APK is built from `main` and talks to
**staging**. It carries the interim logo (message 2026-12-14-02). Voice motivation lines are **off** until you approve
them (`docs/phase-6/VOICE-LINES.md`); the coach speaks updates only.

**What changed since APK `611ab294`** (rows marked **NEW** or **CHANGED**; everything else is a quick re-check):
- The timer with Auto-pause on from Start (C1b-1 to C1b-4, C5).
- The logo plaque on Profile; the landscape banner is gone (PF).
- Shortcuts row on Home (S1), and "Share a race photo" wording (PH).
- On the website: "Use my current location" (WL) and the sample results CSV (W2).

**Before you start:**
- Uninstall the old RunLime app first. The new one replaces it, and you sign in again.
- Use your normal Android phone. For the run tests, go outside.
- Write "pass" or "fail" next to each number. For a fail, send what you saw and a screenshot if you can.
- **Feedback:** menu → Send feedback works for anything that looks wrong (a screenshot is optional).

## A. Carry-overs from Phases 4 and 5

| # | What to check | How | Pass when |
|---|---|---|---|
| C1 | **RETEST** (20 Dec timer fix) Auto-pause switched during a run | Start a run with Auto-pause **on**. Walk 2 minutes, stand still 1 minute (header says "Auto-paused"), switch Auto-pause **off**, stand 1 minute, switch it back **on**, walk 2 minutes, stop | The moving time never jumps back or forward when you switch; standing with Auto-pause off counts as moving time; the saved run shows the same time as the screen did |
| C1b-1 | **NEW** Auto-pause **on** from Start, standing still (20 Dec bug) | Auto-pause **on**, tap Start, stand still 30 s with a stopwatch started at the same time | The time counts from 0:00 with the stopwatch (about 0:30 after 30 s). The header says "Running" (or "Walking"), not "Auto-paused" |
| C1b-2 | **NEW** Auto-pause **on** from Start, then moving | Same, stand 20 s, then walk 2 minutes, Stop and save | The time includes the 20 s at the start; the saved run shows the same time as the screen at Stop |
| C1b-3 | **NEW** Auto-pause **on** from Start, switched **off** | Auto-pause **on**, Start, stand 30 s, switch Auto-pause **off**, stand 30 s | No reset to 0:01: about 0:30 when you switch, about 1:00 thirty seconds later |
| C1b-4 | **NEW** Auto-pause **off** from Start, switched **on** | Auto-pause **off**, Start, walk 1 minute, switch Auto-pause **on**, stand still 1 minute | The time keeps going while walking, counts about 10 s more after you stop, then holds; the header says "Auto-paused"; it never goes back |
| R3 | Auto-pause off from the start (re-run as written) | Auto-pause **off** before starting. Stand 1 minute, lock the phone 1 minute, unlock | The time keeps counting the whole 2 minutes |
| C2 | "Recording stopped" prompt | During a run (after GPS has found you), cover the phone or go indoors | The prompt appears after about 30 seconds without GPS; never while paused or while stopping |
| C3 | Moving a live race's pin (website, **already on staging** since 13 Dec) | On the website, open a published or postponed race, move the start pin, save | An amber "New pin (waiting for confirmation)" marker with a dashed line, a notice at the top, and the "Confirm the new pin" panel at the top of the page; admin confirms → the pin moves |
| C4 | Distance accuracy (no code change) | Walk **at least 1.5 km** with RunLime and another running app side by side on the same phone or two phones together; export both GPX files | RunLime is within 5% of the other app. If it's still more than 5% low, send both GPX files and I'll investigate |
| C5 | **CHANGED** "Auto-paused" header (retest with the 20 Dec fix) | Auto-pause on, walk at least 1 minute, then stand still | The header says "Auto-paused", and "Running" again once you move |

## B. New in Phase 6
| # | What to check | How | Pass when |
|---|---|---|---|
| L1 | Logo | Look at the app icon on your home screen and in the app list; open the app; open the side menu | The icon shows the lime shoe (no text) on dark green; the opening screen shows the full RunLime logo; the first screen, sign-in screen and side menu show the logo on a dark panel, in light and dark mode |
| P0 | Pilot notice | Sign in | The pilot notice appears once; after you agree, it doesn't come back |
| M1 | Side menu | Open the menu (top left) | Five groups that open and close; Settings, Send feedback and Contact support are there; "View profile" opens your profile |
| S1 | **NEW** Shortcuts on Home | Open the app (Home, the calendar) | Under the calendar: Share a race photo, Race photos, Shoes, Leaderboards, Profile. Each opens that screen; "Share a race photo" opens the photo upload |
| PF | **NEW** Profile logo | Open your profile, in light and in dark mode | The RunLime logo plaque at the top (same dark plaque in both modes) with "Run • Discover • Belong" under it; no landscape banner anywhere |
| H1 | Race-day card | On the day of a race you RSVP'd to, open the app | A card at the top of Home with the race and a "Check in" button |
| B1 | Browse without an account | Sign out; on the first screen tap "Look at races first (no account needed)" | You can see races and open one without signing in |
| R1 | Run/Walk and the voice coach | Start screen: choose Walk, voice "Updates only", start, walk 1 km | A spoken update at 1 km; the saved activity says Walk. The "Updates + motivation" choice is **not** offered (draft lines) |
| R2 | Lock-screen stats | During a run, lock the phone for 10 minutes and look at the lock screen now and then | The notification shows time, distance and pace, and they keep moving |
| R3 | Shoes | Menu → Shoes: add a shoe, choose it before a run | After the run, the shoe's distance has gone up by the run's distance |
| R4 | Pacing calculator | Menu → Pacing calculator: 5 km in 30:00 | It shows 6:00 /km and the splits |
| R5 | Heat guide | Open the heat guide (Start screen or menu) | Today's heat level and advice for Port of Spain |
| C1x | Check in and race-only counting | Check in at a test race, run 1 km linked to it; also do a normal run that isn't linked | Only the race run counts on Leaderboards and badges (First Stride appears); the normal run shows in your stats but not on the boards |
| LB | Leaderboards | Menu → Leaderboards: Runners and Clubs, Weekly/Monthly/Year, Everyone/People I follow | Your race run counts once; ranks 1–3 show medals; there's an opt-in switch |
| BG | Badges | Your profile → Badges | Earned badges in colour, the others locked; you can hide them |
| CT | Community times | On the race page: share your time | It shows "Tracked"; you can withdraw it |
| PH | **CHANGED** Photos | Menu → Race photos: tap **Share a race photo** at the top (tick the box, tap **Share**); on a race page use "Share your photo from this race"; Cheer one, comment, report one | The photo shows with the race name and date; Cheer and comments work; a report hides it for you |
| FC | Finisher card | After a race run: Share finisher card, square and tall | The phone's share sheet opens with the card |
| CH | Chat | Message someone who follows you back; send a photo | It arrives; the photo is smaller than the original; you can report or block |
| OR | Official results | On a race with official results: tick "This is me" | Your result shows on your profile and counts once (instead of the tracked run) |
| FB | Send feedback | Menu → Send feedback: a short note with a screenshot | "Thanks" message; it appears in the website's admin Feedback page |
| SU | Usage counts | Settings → "Share usage counts" | You can switch it off and on |
| WL | **NEW** Website: "Use my current location" | On your phone in Chrome, website admin → new RunLime listing → "Use my current location"; allow location when asked | The start pin fills in. If it says location is **blocked**, follow the steps in the message once (Chrome may remember an earlier refusal), then try again |
| W2 | **NEW** Website: sample results CSV | Race → Results panel → "Download a sample CSV" | A file with Place, Bib, Name, Category, Time downloads. Choosing it in the file picker shows a preview with 8 sample runners. **Do not save it on a real race** (it would replace that race's results) |
| W1 | Website: Feedback, Surveys, Usage, free-plan space | Sign in to the website admin | The Feedback, Surveys and Usage pages open; the Overview shows two "Free plan space" meters (both well under 80%) |

## Emulator steps already run (Claude Code)
- **Interim logo, every Phase 6 screen, photo screens and the 10-minute locked run:** see "Checks before this APK"
  in `docs/reports/LATEST.md` (light and dark screenshots).
- C1: unit tests for on → off → on (`packages/shared/test/runs.test.ts`), tracker test (`StopRun.test.ts`). The emulator
  step runs with the first Phase 6 test APK build check (same GitHub-built APK flow as the Phase 4+5 checks).
- C3: website end-to-end tests (published and postponed, admin and organiser, phone width) pass in CI.
