# Brief for ChatGPT Codex: Phase 7 training logic, week of 14–18 Dec 2026

Written by the Main Reviewer (Claude) for Nicholas (the owner). Claude may be unavailable until about **Friday 18 Dec**. In the meantime, Codex builds **self-contained Phase 7 logic with tests** on its own branch. On Friday, the Main Reviewer reviews it. If it passes and Nicholas approves, Claude Code (the builder) integrates it into the app.

## 1. Read first
- In the repo `NickPittsTT/RunLime`, on branch `phase-6`: `CLAUDE.md` (**project rules: follow them**), `AGENTS.md`, `packages/shared/` (especially `src/runs/index.ts`, `src/runs/heat.ts` and `src/runs/coach.ts`), and the test set-up in `packages/shared/`.
- On branch `owner-inbox`: `docs/owner/history/2026-12-13-07.md` and `2026-12-13-08.md` (the Phase 7 scope), and `docs/owner/HANDOVER.md`.
- Product: a free 18+ race calendar, run tracker and runner community for Trinidad and Tobago. **Only race activity counts on leaderboards and badges.** Training features are personal.

## 2. Hard rules
1. **Branch:** create `codex/phase-7-logic` from the **current tip of `phase-6`**. Commit and push only to that branch. **Never** push to `main`, `phase-6`, `phase-7`, `owner-inbox` or `design/*`. **Don't open, merge or rebase pull requests.**
2. **Only new files:** under `packages/shared/src/training/` and `packages/shared/test/training/` (plus `docs/phase-7/codex/`). **Don't edit any existing file**, including `index.ts`, `package.json`, the lockfile, configs, CI, `CLAUDE.md`, the app, the website or the database. Claude Code does the wiring later.
3. **No new dependencies.** Pure TypeScript, deterministic (pass in "now" and the random seed; no network, no `Date.now()` inside the logic).
4. **No credentials, secrets, network calls or outside services.** No spending.
5. **Quality gate before every push:** the shared package's tests, typecheck and lint must pass (use the repo's own scripts, e.g. `pnpm --filter` for the shared package, as `CLAUDE.md` describes). Report the exact commands and results.
6. **Content rules:**
   - **Don't use the name "Couch to 5K" or "C25K"** (it's a trademark). Call the beginner programme **"First 5K"**.
   - The programme must be **original**: don't copy any published plan's schedule or wording.
   - No medical, health-benefit or weight-loss claims.
   - Plain, friendly British English.
   - Workout cue text follows the same rules as the voice lines (original, no quotes or lyrics).
7. **Every commit message** starts with `codex:`. Every doc starts with "Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review."

## 3. What to build (in this order, each with unit tests)
| # | Module | What it does |
|---|---|---|
| 1 | `training/plans.ts` | **Training plan generator to a race date.** Input: race date, distance (5K/10K/21.1K), level (beginner/intermediate), runs per week (2–5), today's date, and recent activity summary (optional). Output: a week-by-week plan (dated sessions with type: easy / long / intervals / tempo / rest / race, and a target duration or distance). **Adapts** when sessions are missed (`adaptPlan(plan, completedSessions, today)`): no "make-up" doubling, no ramp of more than about 10% a week, and a taper in the last week. Handles races fewer than 3 weeks away (returns a short "race-ready" plan with a clear flag). |
| 2 | `training/workouts.ts` | **Guided workout definitions and a step engine.** Workouts are lists of steps (warm-up, run, walk, recover, cool-down), each with a duration or distance. `nextCue(workout, elapsedSeconds, distanceM)` returns the cue events for the voice coach (step start, halfway through a step, the last 30 s, workout complete). Includes **"First 5K"**: an original walk-run beginner programme (about 8–9 weeks, 3 sessions a week) as data. |
| 3 | `training/racePacePlan.ts` | **Race-day pace plan.** Input: the target finish time or a recent tracked best, the course points (lat, lng, optional elevation), and an optional heat factor (call the existing `heat.ts` functions **read-only**; don't modify them). Output: per-km target splits adjusted for climbs and descents and heat, plus a total. If elevation is missing, use even splits with a flag. |
| 4 | `training/stats.ts` | **Advanced stats (personal only).** Weekly and monthly totals and trends, pace zones from the user's own runs, **PB predictions** (an established distance-time model, documented, with the input run's distance and age limits), year-in-review aggregates, and streaks (weeks with ≥1 activity). Input: a list of the user's own runs (distance, moving time, date, type run/walk). |

Each module gets edge-case tests: empty input, a single run, missed weeks, a leap year, time zones (use `America/Port_of_Spain` dates), and very slow or very fast inputs (reject the impossible, as the speed checks do).

## 4. Hand-back (by Friday)
- `docs/phase-7/codex/README.md`: what was built, the design choices, the test commands and results (copied output), known limits, and **open questions for Nicholas**.
- `docs/phase-7/codex/FIRST-5K.md`: the full programme in readable form for Nicholas to approve.
- A list of what Claude Code must wire later (exports, settings, the database, screens, free/premium switches per 2026-12-13-08).

Nicholas then asks the Main Reviewer to "review the Codex Phase 7 branch".

---

# VERSION 2 (14 Dec 2026, 11:32): Codex builds ALL of Phase 7; Claude Code only integrates

**Owner decision:** Codex builds **every** Phase 7 feature. After the Main Reviewer's review and Nicholas's approval, Claude Code's only Phase 7 job is to **integrate** it into `main` (merge, device checks, APK). Claude Code has been told not to build Phase 7.

**Where this conflicts with version 1 above, version 2 wins.** Modules 1–4 (already built) stay. The ChatGPT interim reviewer keeps reviewing against this brief.

## V2.1 Scope (add to modules 1–4)
The full Phase 7 scope is in `owner-inbox`: `docs/owner/history/2026-12-13-07.md` §2 and `2026-12-13-08.md`. **Read both.**

| # | Feature | Notes |
|---|---|---|
| 5 | **Free/Premium switches**: `premium.features.<id>` = free or premium, set in the settings table. The **never-paywalled list** is enforced in code and tests (leaderboards, badges, basic tracker, safety including live location sharing, data download, lock-screen stats, basic race alerts). A "Premium (free during the pilot)" label. A paywall screen behind `premium.enabled` (**off**). **No billing**, no product IDs, no RevenueCat. | Changing the split must never need a new APK |
| 6 | **Screens for modules 1–4**: training plans tied to calendar races, guided workouts and **First 5K** using the existing voice coach (`coach.ts`), the race-day pace plan on the race page, and an advanced stats screen | Wire modules 1–4 into the app |
| 7 | **Live location sharing** (free, safety): share live position with chosen contacts during a run, via a link that expires when the run ends (or after a maximum time), with a stop button and a clear on-screen indicator | **Sensitive.** Minimal data, RLS, expiry, no history kept after expiry; a draft legal text |
| 8 | **Smart race alerts**: new races matching your area and distance, and registration deadlines. **Basic race alerts stay free.** | Uses the existing push notifications |
| 9 | **Health Connect import** (exercise, distance and heart rate **only**): heart-rate zones | Document the Play health-permission declaration for Phase 8 |
| 10 | **Personalisation**: premium finisher-card designs, profile themes, badge showcase | Use only the approved palette and assets |
| 11 | **Club and organiser tools**: club dashboards and announcements, organiser event analytics, **Featured listings** (website; bank transfer only, no card payments), workplace leagues (building on 6.22) | Respect the race-only counting rule |
| 12 | **"Open music" button** on the run screen: a deep link to the user's chosen music app (no Spotify API) | Small |
| 13 | **Legal drafts (L7)**, as each feature is built, under `docs/legal/drafts/phase-7/` | Not published |

## V2.2 Rules (these replace V1 rules 1–2 for this work; all other V1 rules still apply)
1. **Branch `codex/phase-7-logic` only** (keep the name). You **may** edit existing files **on this branch** where a feature needs it (screens, navigation, settings, the database). **Never** push to `main`, `phase-6`, `owner-inbox` or `design/*`. Don't open or merge pull requests.
2. **Keep current:** merge `main` into your branch at least daily (Claude Code is fixing Phase 6 on `main` from the owner's testing). Resolve conflicts in favour of `main`'s behaviour, and record what you did.
3. **Database:** new migrations only (never edit old ones), with timestamps after the latest migration on `main`. RLS on every new table, with **pgTAP tests** for each policy. Every new setting is a row in the settings table, with a default.
4. **No credentials, secrets, environment variables, outside accounts or spending.** No EAS builds. No changes to CI workflows, `CLAUDE.md`, legal text in force, or the app icon and logo.
5. **Tests:** unit tests, pgTAP (if you can run local Supabase; if not, say so plainly so the reviewer and Claude Code run them) and end-to-end tests where the repo has them. **Report the exact commands and results.** Never mark a test as skipped to make a suite pass.
6. Follow `CLAUDE.md` for style, plain British English, the 18+ rule, the race-only counting rule, and the privacy and safety defaults.
7. **Hand-back:** `docs/phase-7/codex/README.md`, updated per feature (what was built, files, migrations, settings, tests and their output, screenshots if you can, known limits, open questions), plus an **integration checklist for Claude Code** (what to run, migrate, configure and check on a device).
