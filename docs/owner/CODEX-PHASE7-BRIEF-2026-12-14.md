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
