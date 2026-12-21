Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Coach content hand-back

For Nicholas, the Main Reviewer and the certified trainer. Content only for adults 18+. Based on the 21 December Coach content brief and the updated Coach Content Development Handoff including Motivational Milestones and Personalised Speeches.

- Branch `codex/coach-content` from `claude/phase-7-integration` at `643ead23dc8dcb5c0365cbdb4747e61794d404e1`, a verified descendant of `5601fb587a1678c59a974df5db88cb2303f59c3f`.
- Content schema v1. No changes to the schema, editor schema, code, tests, fixtures, data collection, playback or billing. No merge or PR. Main Reviewer to return CX findings. Integration stays with Claude Code after Nicholas approves.
- Free throughout the pilot. Basic recognition proposed free permanently. Longer personalised reflections are only a possible future Premium option. Any policy goes to the certified lawyer.

## Inventory

All data in `packages/shared/src/training/content/`. Ten kinds in eleven files.

File | Kind | Items
---|---|---
exercises.json | exercises | 30
cue-scripts.json | cue-scripts | 11
core.json | modules · core | 35
long-term.json | modules · long-term | 30
programmes.json | programmes | 10
catalogue.json | catalogue | 31
seasons.json | seasons | 6
challenges.json | challenges | 24
milestones.json | milestones | 30
next-paths.json | next-paths | 17
review-headings.json | review-headings | 3

- [Core](CORE.md) and [long-term](LONG-TERM.md) cover 65 modules, 195 levels. Long-term material is intended for the six-month library with advanced access subject to engine rules and readiness.
- [Movement](MOVEMENT.md) pairs each exercise with the module IDs using it and lists each spoken cue rotation.
- [Sources](SOURCES.md) maps the 23 code and MET pairs to publisher tables for the 2024 Adult Compendium and explains mixed-session limitations.
- [Programmes](PROGRAMMES.md) covers ten six-week blocks and twelve example weeks across six seasons. [Personal](PERSONAL.md) covers the catalogue, challenges, 30 short milestones, 17 next paths and block, six-month and yearly reviews.
- [Speeches](SPEECHES.md) adds eight short alternatives for four proposed occasions and 16 longer drafts across ten occasions. All 24 additional texts are Markdown only. The 30 JSON messages include first outing, five and ten outings, cumulative distance, time, strength and programme recognition.

## Schema requests

Proposals only. Await the Main Reviewer and owner decision. No new keys in v1.

1. Add a milestone rule measure `active-days` with a positive integer amount. Request `day-five` at 5, `day-ten` at 10 and `day-thirty` at 30 lifetime qualifying dates. Count eligible completed personal training once per distinct start date in `America/Port_of_Spain`. A session across midnight counts once. Deduplicate records before counting. Exclude scheduled, cancelled, deleted and incomplete sessions, passive totals and days with no qualifying log. Five outings on one date remain five outings and one day. Thirty distinct dates can span months or years. Never require a streak, reset on gaps or penalise recovery, illness or pauses.
2. Request `return-outing` with a `first-outing-after-resume` rule, amount 1. Require prior completed training, a user-marked pause and explicit resume followed by a new completed personal outing. Never infer a break from missing data. Suppress if this history is unavailable. Propose one recognition for the first qualifying return.
3. Support optional short message variants with stable IDs (occasion plus a or b) and a separate `motivational-speeches` kind with stable ID, validated milestone ID, plain transcript and locale (proposed en-TT). Reject dangling links. Target 15–30 seconds after voice review. Keep these out of timed cue events. Link only to the ten occasions listed in the speech cards.
4. Engine decisions for Claude Code after approval — make recognition opt-in and private. Offer a single choice at a new qualifying completion, once per person and milestone ID across devices. Prefer a programme finish over a simultaneous count. Avoid queues, retroactive notifications, duplicates after sync or edits, and replay on screen visits. Respect opt-out and deletion. Review minimum delivery state and retention before implementing. Do not collect pause reasons. Keep essential guidance independent. Speech needs a separate listening choice with transcript, stop and skip. No autoplay or pressure to continue.

## Catalogue matrix

Each cell occurs once. Cell values are event ID suffixes following `event-`. The 15k group also covers the 10-mile event name.

Distance | Beginner | Novice | Intermediate | Advanced | Expert
---|---|---|---|---|---
5k | 5k-beginner | 5k-novice | 5k-intermediate | 5k-advanced | 5k-expert
10k | 10k-beginner | 10k-novice | 10k-intermediate | 10k-advanced | 10k-expert
15k | 15k-beginner | 15k-novice | 15k-intermediate | 15k-advanced | 15k-expert
half | half-beginner | half-novice | half-intermediate | half-advanced | half-expert
marathon | marathon-beginner | marathon-novice | marathon-intermediate | marathon-advanced | marathon-expert

The six unique non-event entries are `walk_more`, `start_running`, `run_further`, `lose_weight`, `get_stronger`, `maintenance`. The voluntary activity habit entry avoids body targets.

## Calendar and programme coverage

Year | Jan | Feb | Mar | Apr | May | Jun | Jul | Aug | Sep | Oct | Nov | Dec
---|---|---|---|---|---|---|---|---|---|---|---|---
1 | choice-1 | choice-2 | choice-3 | choice-4 | choice-5 | choice-6 | choice-7 | choice-8 | choice-9 | choice-10 | choice-11 | choice-12
2 | choice-13 | choice-14 | choice-15 | choice-16 | choice-17 | choice-18 | choice-19 | choice-20 | choice-21 | choice-22 | choice-23 | choice-24

Season IDs — carnival-ready, lent-reset, vacation-season, back-to-routine, christmas-countdown, holiday-maintenance.

Programme | Monday | Wednesday | Saturday | Planned minutes in weeks 1–6
---|---|---|---|---
hill-strength | hill-repeats | foot-control | easy-run | 60 → 65 → 69 → 55 → 60 → 65
speed | strides | trunk-control | easy-run | 60 → 65 → 69 → 55 → 60 → 65
back-after-break | walk-run | joint-check | easy-walk | 49 → 52 → 57 → 46 → 49 → 52
strong-runner | easy-run | floor-push | recovery-run | 50 → 54 → 59 → 47 → 50 → 54
walk-further | long-walk | balance | lighter-week | 61 → 65 → 71 → 57 → 61 → 65
rainy-season | indoor-walk | indoor-circuit | joint-check | 47 → 50 → 55 → 44 → 47 → 50
holiday | easy-walk | chair-circuit | lighter-week | 46 → 50 → 52 → 42 → 46 → 50
five-focus | timed-intervals | foot-control | easy-run | 60 → 65 → 69 → 55 → 60 → 65
ten-focus | event-rhythm | lower-body | easy-run | 60 → 65 → 69 → 55 → 60 → 65
marathon-base | long-run | trunk-control | easy-run | 72 → 78 → 83 → 67 → 72 → 78

## Voice and references

All 30 exercises and 11 scripts are used. The 345 cue entries include shared wording across scripts. Three options per event, including start and finish. Across every exercise substitution the longest lines reach six words and 40 characters. Only emit cues appropriate to the actual step.

Script | Module IDs
---|---
walk-cues | easy-walk, brisk-walk, power-walk, long-walk, active-recovery, indoor-walk, stairs, flat-loop, alternating-walk, trail-time, field-hike, day-pack, pace-check, steady-walk, lighter-week
run-walk-cues | walk-run
run-cues | easy-run, recovery-run, long-run, progression, first-loop, distance-day, second-day
intervals-cues | timed-intervals, distance-intervals, ladder, pyramid, event-rhythm
fartlek-cues | fartlek
hills-cues | incline-walk, hill-repeats, hill-loop
strides-cues | strides
tempo-cues | tempo, threshold
circuit-cues | walk-strength, whole-body, lower-body, upper-core, core, indoor-circuit, chair-circuit, sideways, split-stance, floor-push, push-control, back-line, band-round, pack-round, foot-control, trunk-control
mobility-cues | pre-run, post-run, rest-day, balance, seated-reset, hip-release, joint-check
general-cues | easy-cycle, cycle-flow, pool-lengths, pool-walk, stair-loop, dance-step, dance-loop

## Reconciliation and review

- [x] Compared all eleven data files to the items used for trainer copies. Checked uniqueness of 25 event pairs, six non-event goals and 24 monthly slots. All references pass the content validator.
- [x] Checked warm-up and cool-down order and stop wording across all levels. Expanded repeated work and recovery including final rests. Distance intervals show timed minutes plus metres. No assumed speed in weekly totals.
- [x] Reviewed all 60 planned weeks. Four days off each week, at most one faster session, no consecutive training days. Weekly increases at most 10% by total scheduled minutes. Week four drops 19.2–20.4% rounded outwards. Individual movements and working minutes can change more. Staying within a single stage and repeating after a difficult week take priority.
- [ ] Trainer to compare every ID and level with the linked cards, including talk tests, timing, alternatives, equipment, progression, accessibility, heat and wet surfaces. Are faster intervals and changing circuit rounds appropriate even where overall minutes rise little? Review the proposed return block and long-distance prerequisites. No automatic progression.
- [ ] Hold the back-to-back pair outside schedules. It conflicts with normal post-run rest. Should it remain excluded entirely? Confirm supervised pool use, dry stair descents, transitions, support needs and whether any MET proxy should be withheld. Stability work makes no injury prevention claim.
- [ ] Certified trainer, Main Reviewer and Nicholas to review all language, including timing and return semantics. Refer clinical or nutritional questions to qualified professionals. No safety approval inferred. RunLime is not a doctor. Stop and seek medical help if you feel pain, dizziness, chest discomfort or shortness of breath.
- [ ] Shared text only. No Android or iOS playback, device, accessibility, offline deduplication or trigger tests. Check quiet mode, explicit playback, hill walking versus running, separate walking and jogging warm-ups and safe handling of pool and cycling cues before release.

## Validation

Ran `pnpm --filter @runlime/shared test:content` from the repository root. Exit code 0. Final output follows.

```text

> @runlime/shared@0.0.0 test:content /workspace/RunLime/packages/shared
> vitest run test/training/content.test.ts


 RUN  v4.1.12 /workspace/RunLime/packages/shared


 Test Files  1 passed (1)
      Tests  14 passed (14)
   Start at  17:28:07
   Duration  744ms (transform 203ms, setup 0ms, import 322ms, tests 205ms, environment 0ms)
```

## Brief 2 — indoor run alternatives (21 December 2026)

- Base: `fb5474514c6d52d1663c52cd3d3a15de89478796` from `claude/phase-7-integration`, schema v2. Content-only assignment for `codex/coach-content-2`.
- Added `indoor-run.json`: six rain-day module entries in four activity families, 18 levels. Mixed 20, 30 and 45 minute days each have three levels. Added `indoor-run-cues.json`: four scripts, 94 cue alternatives. All modules have the exact stop and hydration lines, time-based steps and MET references. [INDOOR-RUN.md](INDOOR-RUN.md) contains trainer cards, six weather-copy drafts, safety notes, five source rows (four existing codes and one new code), and open integration/trainer questions.
- Four activity families: rail-supported stairs, on-the-spot intervals with marching alternative, treadmill easy/interval/incline, mixed spot/stairs/bodyweight sessions. No new code, tests, schema, CI or settings, no PR or merge. All content remains free in the pilot.
- Trainer review: confirm stairs exposure and transitions, low-impact substitutions, timing and readiness, equipment safety, MET applicability, weather and heat wording. Keep derived energy estimates and activation on hold until approved.
- Validation: `pnpm --filter @runlime/shared test:content` — 15 passed, 0 failed, exit 0. Reconstructed the complete content/fixture validator inputs from immutable GitHub files (direct Git clone unavailable); pnpm 10.28.0, Vitest 4.1.12, Zod 4.6.6 and Vite 7.3.8 matching lockfile versions. The initial pnpm 11 auto-install was blocked; first pnpm 10 run exposed one extra newline introduced by local file retrieval; restored the exact editor-schema bytes and reran. No repository tests or schema changed. Integration progressed from 869a6c2 to fb54745 during preparation; comparison verified no changes to content/test inputs or dependency versions. Full integrated checkout and device testing remain with Claude Code.

### Schema requests (Brief 2)

1. Add a treadmill equipment option with an explicit required-equipment check. Until then treadmill has an empty equipment array (not equipment-free); hold automatic/browse activation, and never offer powered treadmill use during lightning.
2. Support weather copy with a safe forecast-time placeholder and separate primary/alternative variants for rain, morning notification and thunderstorm, plus the safety note. Drafts stay in INDOOR-RUN.md only; no unrecognised JSON kinds/fields.
3. Support safe duration/effort-matched swaps, relevant indoor timer/cue semantics (ascent/descent, circuit movement including spot drills, treadmill transitions), and indoor distance handling; validate integration on Android and iOS. User confirmation and rest always take priority. No schema changes made here.
4. The brief's SOURCES.md row request conflicts with the explicit write-only list, so source rows are in INDOOR-RUN.md for Claude Code to consolidate.
