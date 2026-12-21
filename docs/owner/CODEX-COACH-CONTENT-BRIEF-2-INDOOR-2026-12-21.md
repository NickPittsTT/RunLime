# Codex brief 2: indoor run content for rainy days (21 Dec 2026)

Prepared by the Main Reviewer for the owner (Nicholas Gibson). Codex is reopened for ONE small content job. Same rules as brief 1 (docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md): content only, no code.

## Why
Coach offers an indoor swap on rainy days (and, from build 10, automatically when the forecast shows rain or a thunderstorm). Today there is no indoor session that replaces a RUN, so a rainy run day falls back to the indoor walk. Fill that gap.

## Branch and files
- Create branch `codex/coach-content-2` from the LATEST commit of `claude/phase-7-integration` (it already contains your first content and schema v2).
- Write ONLY `packages/shared/src/training/content/*.json` (new file `indoor-run.json`, or new entries where the schema expects them) and `docs/phase-7/coach/content/INDOOR-RUN.md`. Update `docs/phase-7/coach/content/README.md` with a short "Brief 2" section.
- Run `pnpm --filter @runlime/shared test:content` before every push; it must pass. Do not edit schema.ts, tests, code, CI or settings. If you need a schema field, list it under "Schema requests" in the README.
- Push only to `codex/coach-content-2`. No pull requests or merges.

## What to write (each with levels 1, 2, 3 in the existing module format)
1. Stairs session: stair climbs with walk-down recovery (home stairs, apartment stairwell, mall stairs); safety on handrails, footing, wet steps.
2. On-the-spot run intervals: jogging on the spot, high knees, butt kicks in timed intervals, for when going out is not possible; low-impact option.
3. Treadmill run: easy, interval and incline versions; effort by the talk test; treadmill safety (clip, start slowly, straddle to stop).
4. Mixed indoor run session: on-the-spot running + stairs + a short bodyweight block, as a full replacement for a 20, 30 and 45 minute run day.
For every module: plain steps with warm-up, main part and cool-down; time or reps; talk-test effort; the exact stop sentence; one safety line; a hydration line ("Bring water for sessions over 45 minutes, and drink before you feel thirsty in the heat."); MET value and 2024 Adult Compendium code (add rows to SOURCES.md); cue scripts (under 8 words each, several variations).
5. Swap wording: short text for "Rain expected around [time]: here's an indoor option", the morning notification ("Rain likely this afternoon. Your indoor option is ready."), and the thunderstorm message ("Lightning risk: train indoors or wait it out."), each with one alternative.

## Wording rules
As brief 1: plain British/TT English, positive, no body-shaming, no medical claims, no guarantees, original text only (no branded plans, quotes, slogans or lyrics).

## Hand-back
README section with counts and open questions for the trainer; final commit hash. The Main Reviewer reviews; Claude Code integrates.
