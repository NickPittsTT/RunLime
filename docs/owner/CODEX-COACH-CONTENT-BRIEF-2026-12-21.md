# Codex brief: RunLime Coach content (21 Dec 2026)

Prepared by the Main Reviewer for the owner (Nicholas Gibson). Codex is REOPENED for one job: writing Coach content as data files. Codex writes NO code.

## Context
RunLime is a free 18+ race calendar, run tracker and runner community app for Trinidad and Tobago. Personal Coach builds 90 to 180-day programmes for walking, running, strength, weight loss through activity and training for real TT races, with seasons tied to the TT year (Carnival Ready, Lent Reset, Vacation Season, Back to Routine, Christmas Countdown). Claude Code builds the engine and screens (owner inbox message 2026-12-21-11 on branch owner-inbox) and integrates your content. A professional trainer reviews everything once.

## Branch and files
- Wait until Claude Code has pushed `docs/phase-7/coach/CONTENT-SCHEMA.md` and `packages/shared/src/training/content/schema.ts` on branch `claude/phase-7-integration`. Create branch `codex/coach-content` from that branch's latest commit.
- Write ONLY: `packages/shared/src/training/content/*.json` (must match the schema; run the content validation test) and `docs/phase-7/coach/content/*.md` (readable versions for the trainer).
- Do NOT edit any code, migrations, tests other than adding content fixtures, CI, CLAUDE.md, settings, credentials or other branches. Do not open or merge pull requests. Push only to `codex/coach-content`.

## What to write
A. CORE MODULE LIBRARY (about 35 modules, each with levels 1, 2, 3)
 Walk: easy walk, brisk walk, power-walk intervals, hill/incline walk, long walk, walk + strength.
 Run: easy run, recovery run, long run, strides, fartlek, tempo run, intervals (time and distance versions), hill repeats, progression run.
 Strength and mobility: bodyweight circuit (full body), lower-body circuit, upper-body and core circuit, core, mobility and stretching (pre-run, post-run, rest day), active recovery.
 Rain-day options: indoor walking, stairs session, indoor circuit.
 Each level: plain-English steps (warm-up, main part, cool-down), time or reps, an effort guide using the talk test ("full sentences", "a few words", "hard to talk"), when to stop, one safety line, and a MET value with its Compendium of Physical Activities activity code.

B. EXERCISE INSTRUCTIONS (about 25 exercises)
 Squat, lunge (forward, reverse), glute bridge, step-up, calf raise, wall sit, push-up (wall, knee, full), plank, side plank, bird-dog, dead bug, superman, mountain climber (slow), high knees, butt kicks, leg swings, hip circles, hamstring stretch, quad stretch, calf stretch, hip flexor stretch, chest opener, and a few more. Each: how to do it (3 to 5 steps), common mistakes, easier version, harder version, safety line.

C. VOICE CUE SCRIPTS
 Short spoken cues for every guided module: start, interval changes ("Run now", "Walk now", "Ease off", "Pick it up"), halfway, last interval, cool-down, finish; circuit cues (exercise name, "10 seconds", "rest", "next up"). Original, encouraging, brief (under 8 words each), no quotes, slogans or lyrics. Several variations so they do not repeat.

D. LONG-TERM LIBRARY (unlocks after 6 months; about 30 modules plus 10 themed programmes)
 Advanced running (ladders, pyramids, threshold blocks, race-pace sessions, back-to-back long runs), advanced walking (long hikes, hill circuits, light backpack walking, pace challenges), strength level 2 (harder bodyweight progressions; optional resistance band and backpack versions), cross-training (cycling, swimming, stairs, dance fitness: how to log as time and feel), recovery and longevity (mobility routines, deload weeks, injury-prevention circuits).
 Themed programmes of 6 to 8 weeks, e.g. Hill Strength, Speed, Back After a Break, Strong Runner, Walk Further, Rainy Season Indoor Block, Holiday Maintenance, Get Faster at 5K, 10K Sharpening, Marathon Base. Each: purpose, who it suits, week-by-week outline using module ids.

E. CATALOGUE AND OTHER WORDING
 - Plan catalogue descriptions: one or two sentences for each combination of distance (5K, 10K, 15K/10-mile, half, marathon) × level (beginner, novice, intermediate, advanced, expert), plus the non-event programmes (Walk more, Start running, Run further, Lose weight through activity, Get stronger and fitter, Maintenance).
 - Season descriptions (5 seasons plus holiday maintenance week): name, short intro, focus, two example weeks.
 - 24 monthly challenges (two years), personal and opt-in.
 - About 30 personal milestone names and descriptions (kept separate from race badges).
 - "What's next?" path descriptions and the 6-month and yearly review headings.

## Wording rules (all content)
- Plain English, friendly, Trinidad and Tobago context where it helps (Savanna, Carnival, rainy season), British/TT spelling, metric units.
- Positive and inclusive: activity and consistency, never body-shaming; never "beach body", "burn off that food" or similar.
- No medical claims or diagnoses, no diet or food advice, no guaranteed results.
- Original text only: do not copy or closely paraphrase any branded plan (NHS Couch to 5K, Hal Higdon, Nike, Runna, Garmin, etc.), books, websites, quotes, slogans or lyrics.
- Effort, safety and stop wording must be consistent with: "RunLime is not a doctor. Stop and seek medical help if you feel pain, dizziness, chest discomfort or shortness of breath."

## Hand-back
- `docs/phase-7/coach/content/README.md`: what was written, counts per section, any open questions for the trainer, and the Compendium edition used.
- All JSON passes the schema test. Push to `codex/coach-content` and report the final commit to the owner.
- The Main Reviewer reviews it (findings as CX-IDs); Claude Code then integrates it.
