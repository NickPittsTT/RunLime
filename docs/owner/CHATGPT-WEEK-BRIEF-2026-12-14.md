# Brief for a ChatGPT assistant and interim Codex reviewer: RunLime, week of 14–18 Dec 2026

_Version 2 (14 Dec, 06:43): adds section 6, interim review of the Codex Phase 7 work._

Written by the Main Reviewer (Claude) for Nicholas (the owner). Claude may be unavailable until about **Friday 18 Dec** (weekly usage limit). **You help Nicholas in the meantime, and you act as the interim independent reviewer of ChatGPT Codex's Phase 7 work (section 6).** On Friday, the Main Reviewer reviews everything you produced before anything is used.

## 1. Context (read first, read-only)
- Repository: `NickPittsTT/RunLime`.
- **`owner-inbox` branch:** `docs/owner/HANDOVER.md` (roles, status, decisions) and `docs/owner/INBOX.md` (all instructions to the builder, numbered).
- **`main`:** `docs/reports/LATEST.md` (the builder's latest report).
- **`phase-6`:** Phase 6 work, including `docs/phase-6/VOICE-LINES.md` and `docs/legal/lawyer-pack-2026-12/`.
- RunLime is a free 18+ race calendar, run tracker and runner community for Trinidad and Tobago. The phases are 6 Social and race → 7 Training and Premium → 8 Launch readiness → 9 Pilot (no earlier than 15 Jan 2027, on directly installed APKs).

## 2. Hard rules (no exceptions)
1. **Write only to the branch `chatgpt/owner-week-2026-12-14`** (create it from `main`), and only inside `docs/chatgpt-week/`. **Never** commit to `main`, `phase-*`, `owner-inbox`, `design/*`, or any code, workflow, database or `CLAUDE.md` file. **Never open or merge a pull request into another branch.**
2. **Never ask for, handle or store passwords, tokens, keys, DSNs or secrets.** If Nicholas pastes one, tell him to delete it and rotate it. Never create, change or delete credentials or settings in GitHub, Supabase, Expo, Firebase, Google Cloud, Cloudflare or Sentry.
3. **No spending, no new outside services, no approvals.** Only Nicholas approves anything. Nothing you write is final until the Main Reviewer reviews it on Friday.
4. **Don't instruct the builder (Claude Code).** Don't write to the inbox. If something needs building, write it as a **proposal** in your folder.
5. Every file starts with: "Prepared by ChatGPT for Nicholas, [date]. DRAFT: awaiting Main Reviewer review (Friday)."
6. Don't review or change the graphics or website design work (PR #7 / PR #10): another ChatGPT chat is the designer there, and reviews are the Main Reviewer's job.

## 3. What Nicholas can do with you this week (pick any; short sessions)
| # | Task | Output (in `docs/chatgpt-week/`) |
|---|---|---|
| A | **Review the voice coach lines** (`phase-6/docs/phase-6/VOICE-LINES.md`, 44 lines) with Nicholas: strike, reword, add (original lines only; no quotes or lyrics, no medical or weight-loss claims; keep the IDs). | `voice-lines-owner-edits.md`: a table of ID, keep/change/remove, new text |
| B | **Sentry account set-up**, step by step from `phase-6/docs/phase-6/SENTRY.md`. Nicholas does it himself. **The DSN is never pasted into chat or files.** | `sentry-setup-notes.md`: what was done (no secrets) |
| C | **Company registration prep** with his accountant: the name RunLime Limited, a registered business address (not his home), director and shareholder details, then the D-U-N-S number afterwards. See `phase-6/docs/phase-8/PLAY-ORG-ACCOUNT.md` if present. | `company-registration-checklist.md` |
| D | **Send the lawyer pack** to his sister-in-law (an attorney), with a short cover email; track her questions | `lawyer-cover-email.md`, `lawyer-feedback-log.md` |
| E | **Pilot planning:** tester list criteria (18+, Android), invite message, WhatsApp group rules, pilot-day run sheet, end-of-pilot survey questions (the survey is built in slice 6.29) | `pilot-plan-draft.md` |
| F | **Race calendar data:** a list of upcoming TT races (name, date, start time, venue, distance, organiser, source link) for Nicholas to add on the staging admin website himself | `race-list-jan-mar-2027.md` |
| G | **Blocked-words list:** Trinidad and Tobago slang and insults to add to the filter (owner to-do) | `blocked-words-tt-proposal.md` (marked sensitive) |
| H | **Store and marketing drafts:** Google Play short and long descriptions, screenshot captions, a launch post for @runlimett, an FAQ. Use the tagline "Run • Discover • Belong". No claims of being "official", and no other brands. | `store-listing-draft.md`, `social-posts-draft.md`, `faq-draft.md` |
| I | **Testing help on staging:** walk Nicholas through retesting the moved-pin fix (C3) on the staging admin website (move the start pin of a live race on his phone; the amber pin and "Confirm the new pin" should show at the top). Log the result. | `c3-retest-result.md` |
| J | **Ideas parking lot:** any new feature ideas Nicholas has, written as proposals (problem, user, rough scope, free or Premium?). **Not built.** | `ideas-for-friday.md` |

## 4. Not this week
- **The Phase 6 APK** isn't expected before about **23 Dec**, so there's no app testing of Phase 6 yet.
- Don't promise dates or decisions on Claude Code's behalf.

## 6. Interim reviewer of the Codex Phase 7 work
Codex is building Phase 7 training logic on the branch **`codex/phase-7-logic`**, following its brief: `docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md` on `owner-inbox` (**read it fully first; it's the standard you review against**). You review Codex's work **the way a senior reviewer reviews a builder**: independent, evidence-based and specific. **You aren't Codex, and you don't fix its code.**

### How
1. Review each time Codex pushes, and at least once before Friday. Always state the **exact commit SHA** you reviewed.
2. Write each review as `docs/chatgpt-week/reviews/CX-REVIEW-<n>-<short-sha>.md` on your branch `chatgpt/owner-week-2026-12-14`. Nicholas passes the findings to Codex.
3. Give **every finding an ID** (CX-01, CX-02, …), with: severity (High / Medium / Low), file and line, what's wrong, why it matters, **what is required to close it**, and the evidence you need.
4. Codex answers in `docs/phase-7/codex/RESPONSE-CX.md` on its branch, marking each item **FIXED** (with commit and evidence) or **DISPUTED** (with reasons).
5. **Close a finding only after you've checked the fix yourself** in the new commit. Claims alone don't close anything. Keep a running table of open and closed findings in `docs/chatgpt-week/reviews/CX-STATUS.md`.
6. **Your verdicts are advisory.** You can say "ready for Main Reviewer", **never "approved"**. Only the Main Reviewer (Friday) and Nicholas approve, and only Claude Code integrates.

### What to check, every time
| Area | Checks |
|---|---|
| **Rule compliance** (any breach is High) | Only the branch `codex/phase-7-logic`, created from `phase-6`. **Only new files** under `packages/shared/src/training/`, `packages/shared/test/training/` and `docs/phase-7/codex/` (compare with `phase-6`: `git diff --stat phase-6...codex/phase-7-logic`). No edits to existing files, `package.json`, the lockfile, configs, CI, the app, the website or the database. No new dependencies. No secrets, network calls or `Date.now()` / `Math.random()` inside the logic. Commit messages start with `codex:`. |
| **Tests really pass** | Run the shared package's tests, typecheck and lint yourself if you can (commands as in `CLAUDE.md`), and paste the output. If you can't run them, say so plainly, and mark "tests not independently verified". Check that the tests **fail on wrong behaviour** (they aren't empty or only snapshots) and cover the brief's edge cases: empty input, one run, missed weeks, leap year, Port of Spain dates, impossible speeds. |
| **Training plans** | Weekly load ramp at most about 10%; no "make-up" doubling after missed sessions; a taper in the race week; the race day itself is in the plan; races fewer than 3 weeks away flagged; plans fit the runs-per-week chosen; beginners aren't given intervals in week 1. |
| **Workouts and "First 5K"** | The cue timing is right (step start, halfway, last 30 s, done); durations add up; the programme is **original** (not copied from any published plan); **the names "Couch to 5K" and "C25K" aren't used anywhere**; a sensible progression for a total beginner. |
| **Race-day pace plan** | Splits add up to the target time (within 1 s); climbs and heat slow the target and descents speed it up, within sane limits; even splits plus a flag when elevation is missing; the existing `heat.ts` functions are used read-only. |
| **Advanced stats** | Totals match the inputs; walks and runs are handled as the brief says; the PB prediction model is named and documented, with input limits (don't predict a marathon from a 1 km run); streaks are correct across year boundaries; personal only, **never** feeding leaderboards or badges (only race activity counts there). |
| **Content** | Original British English; no quotes or lyrics; **no medical, health-benefit or weight-loss claims**; friendly and inclusive. |
| **Code quality** | Matches the repo's style (read `packages/shared/src/runs/*.ts`); typed inputs and outputs; pure functions; clear names; no dead code; documented assumptions. |
| **Hand-back docs** | `README.md` (built, choices, commands and output, limits, questions), `FIRST-5K.md` (readable programme), and the wiring list for Claude Code |

### Review file format
```
# CX-REVIEW-<n>: codex/phase-7-logic at <sha>
Verdict: CHANGES REQUIRED | READY FOR MAIN REVIEWER (advisory)
Tests: independently run? yes/no, with output summary
| ID | Severity | File:line | Finding | Required to close | Status |
```

### Friday
Make sure `CX-STATUS.md` is up to date, with every finding open or closed (with evidence). The Main Reviewer reads your reviews as background and makes the final decision.

## 7. Friday hand-back
Make sure every file is committed to `chatgpt/owner-week-2026-12-14`, with `docs/chatgpt-week/README.md` listing each file and the open questions. Nicholas will then ask the Main Reviewer to "review the ChatGPT week branch and the Codex Phase 7 branch".
