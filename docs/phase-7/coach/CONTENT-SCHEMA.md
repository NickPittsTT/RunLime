# Personal Coach content schema (v1)

Owner message 2026-12-21-11 §0. Published by Claude Code on `claude/phase-7-integration` for Codex's content work on
`codex/coach-content` (brief: `docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md` on `owner-inbox`).

- **Schema (controlling):** `packages/shared/src/training/content/schema.ts` (zod). If this guide and the code differ, the code wins.
- **Editor schema:** `packages/shared/src/training/content/content.schema.json` (JSON Schema generated from the zod schema; add `"$schema": "./content.schema.json"` at the top of a file for editor hints). It does not check cross-references or wording; the test does.
- **Content files:** `packages/shared/src/training/content/*.json`. Any file name; a kind may be split over several files (for example `modules-walk.json`, `modules-run.json`).
- **Readable copies for the trainer:** `docs/phase-7/coach/content/*.md`, plus `docs/phase-7/coach/content/README.md`.
- **Validation:** `pnpm --filter @runlime/shared test:content`. It must pass before every push. It prints every problem as `file path: message`.
- **Worked example of every kind:** `packages/shared/test/training/fixtures/coach-content/*.json` (short samples only; not real content).

## 1. File envelope

Every file is one object:

```json
{ "$schema": "./content.schema.json", "kind": "modules", "compendiumEdition": "2024", "items": [ ... ] }
```

`kind` is one of: `modules`, `exercises`, `cue-scripts`, `programmes`, `catalogue`, `seasons`, `challenges`,
`milestones`, `next-paths`, `review-headings`. `compendiumEdition` (`"2011"` or `"2024"`) is required on `modules`
files only. `items` has at least one entry. Unknown fields are refused everywhere (typos fail the test).

## 2. Rules for every kind

| Rule | Detail |
|---|---|
| Ids | Lower-case words joined by hyphens (`brisk-walk`, `hill-repeats-2`), at most 60 characters, unique per kind across all files |
| References | Every module, exercise, cue-script and programme id used must exist in the content |
| Text | Plain strings, trimmed, never empty; each field has a maximum length (see tables) |
| Talk test | `full-sentences` (easy) · `a-few-words` (moderate/brisk) · `hard-to-talk` (hard) |
| Levels | `1`, `2`, `3` |
| Goals | `walk_more` · `start_running` · `run_further` · `lose_weight` · `get_stronger` · `train_for_event` · `maintenance` |
| Distances | `5k` · `10k` · `15k` (15K or 10-mile) · `half` · `marathon` |
| Abilities | `beginner` · `novice` · `intermediate` · `advanced` · `expert` |
| Equipment | `none` · `stairs` · `step` · `chair` · `wall` · `mat` · `resistance-band` · `backpack` · `bicycle` · `pool` (default `["none"]`) |
| Wording (checked) | Refused anywhere: "beach body", "burn off", "diet/diets/dieting", "calorie deficit", "ideal weight", "BMI", "guarantee", "no pain, no gain", branded plans or products (Couch to 5K / C25K, Hal Higdon, Nike, Runna, Garmin, Strava), and "mile/miles" (metric only; the race name "10-mile" is allowed) |
| Wording (not checked, reviewer) | British/TT spelling, positive and inclusive, no medical claims, original text only, stop wording consistent with "RunLime is not a doctor. Stop and seek medical help if you feel pain, dizziness, chest discomfort or shortness of breath." |

## 3. `modules` (brief A and D)

| Field | Type | Notes |
|---|---|---|
| `id` | id | |
| `type` | `walk` · `run` · `strength` · `mobility` · `recovery` · `rain-day` · `cross-training` | |
| `name` | text ≤ 60 | |
| `summary` | text ≤ 280 | One or two sentences: what it is and why |
| `library` | `core` · `long-term` | Long-term unlocks after 6 months (day one for advanced) |
| `equipment` | equipment[] ≤ 4 | Optional |
| `replaces` | module id[] | **Required for `rain-day`**: the outdoor modules it can replace (June–December swaps) |
| `cueScript` | cue-script id | Optional default for all levels |
| `levels` | exactly 3, in order 1, 2, 3 | See below |

Each level:

| Field | Type | Notes |
|---|---|---|
| `level` | 1 · 2 · 3 | Must match its position |
| `steps` | 1–20 steps or blocks | See below |
| `effort` | talk test | |
| `effortText` | text ≤ 200 | e.g. "Brisk: you can talk in short sentences." |
| `stopIf` | text ≤ 240 | When to stop |
| `safety` | text ≤ 200 | One safety line |
| `met` | number 1–23 | MET value for the main part |
| `compendiumCode` | 5 digits as a string, e.g. `"17200"` | Compendium of Physical Activities activity code for that MET |
| `cueScript` | cue-script id | Optional, overrides the module's |

**Step:** `{ "part": "warm-up"|"main"|"cool-down", "kind": <kind>, "text": "<= 160", and exactly one of "durationS" (5 s–3 h), "distanceM" (20 m–50 km) or "reps" (1–100), optional "exercise": <exercise id>, optional "effort": <talk test> }`.

Step kinds: walking `walk`, `brisk-walk`, `power-walk`, `hill-walk`, `stairs`, `recover`, `rest`; running `easy-run`,
`run`, `tempo`, `fast`, `stride`, `hill-run`, `race-pace`; other `exercise`, `stretch`, `mobility`, `cross-training`.
`reps` only on `exercise`, `stretch`, `mobility`, `stride`, `hill-run` or `stairs`; `exercise` only on `exercise`,
`stretch` or `mobility` steps. A `run` module level needs at least one running step.

**Block (repeats):** `{ "part": "main", "repeat": 2–30, "text"?: "...", "steps": [ 1–12 steps ] }`, e.g. 6 × (run 1 min, walk 2 min) or 3 rounds of a circuit.

How the app uses it: walk and run levels made only of timed or measured steps become guided run-screen sessions
(warm-up and cool-down keep their names; walking kinds say "Walk now", running kinds "Run now"). Levels with reps use
the circuit/mobility timer. kcal = MET × kg × hours (21-11 §4).

## 4. `exercises` (brief B)

| Field | Type |
|---|---|
| `id`, `name` (≤ 60) | |
| `area` | `legs` · `glutes` · `core` · `upper-body` · `full-body` · `mobility` · `stretch` · `cardio` |
| `equipment` | equipment[] ≤ 3, optional |
| `how` | 3–5 steps, each ≤ 200 |
| `mistakes` | 1–4, each ≤ 160 |
| `easier`, `harder`, `safety` | text ≤ 200 each |

## 5. `cue-scripts` (brief C)

`{ "id", "for": "walk"|"run-walk"|"run"|"intervals"|"fartlek"|"hills"|"strides"|"tempo"|"circuit"|"mobility"|"general", "cues": { <event>: [1–10 variations] } }`

Events: `start`, `run`, `walk`, `ease-off`, `pick-up`, `hill-up`, `hill-down`, `stride`, `halfway`, `last-interval`,
`cool-down`, `finish`, `exercise`, `ten-seconds`, `rest`, `next-up`, `last-round`. Every script needs `start` and
`finish`. Each cue is **at most 8 words** (≤ 60 characters). Placeholders: `{exercise}` (exercise name, counts as one
word) and `{n}` (a number). The app rotates the variations so they do not repeat.

## 6. `programmes` (brief D, themed 6–8 weeks)

| Field | Type | Notes |
|---|---|---|
| `id`, `name` (≤ 60) | | |
| `purpose`, `suits` | text ≤ 280 | Purpose; who it suits |
| `library` | `core` · `long-term` | Default `long-term` |
| `goals` | goal[] 1–7 | Goals it fits |
| `weeks` | 6–8 | |
| `outline` | one entry per week, `week` numbered 1..weeks | `{ "week", "focus" (≤ 160), "lighter": bool (about 20% lighter week), "sessions": [1–7 × { "module": id, "level": 1–3, "note"?: ≤ 160 }] }` |

## 7. `catalogue` (brief E, plan descriptions)

Event: `{ "id", "kind": "event", "distance", "ability", "title" (≤ 60), "description" (≤ 320) }` — one per distance × ability (25).
Goal: `{ "id", "kind": "goal", "goal", "title", "description" }` — the non-event programmes.

## 8. `seasons` (brief E). Dates are engine rules, not content

`{ "id": "carnival-ready"|"lent-reset"|"vacation-season"|"back-to-routine"|"christmas-countdown"|"holiday-maintenance", "name" (≤ 40), "intro" (≤ 320), "focus" (≤ 200), "exampleWeeks": [ 2 × { "title" (≤ 60), "sessions": [1–7 × session ref] } ] }`

## 9. `challenges` (brief E, 24 monthly, personal and opt-in, never on boards)

`{ "id", "year": 1|2, "month": 1–12, "name" (≤ 50), "description" (≤ 280), "target": { "measure", "amount" > 0 }, "safety"?: ≤ 200 }`.
One challenge per year/month slot. Measures: `outings`, `active-minutes`, `km`, `active-days`, `walks`, `runs`,
`strength-sessions`, `mobility-sessions`, `steps-days`.

## 10. `milestones` (brief E, personal, separate from race badges)

`{ "id", "name" (≤ 50), "description" (≤ 200), "rule": { "measure", "amount" > 0 } }`. Measures: `outings`,
`active-minutes`, `km`, `active-weeks`, `streak-weeks`, `first-run`, `longest-outing-minutes`, `programme-complete`,
`block-complete`, `strength-sessions`, `season-complete`.

## 11. `next-paths` and `review-headings` (brief E)

Next path: `{ "id", "name" (≤ 60), "description" (≤ 280), "after": goal[] (at least one), and exactly one of "goal" or "programme" (programme id) }`.
Review headings: `{ "id": "block"|"six-month"|"yearly", "title" (≤ 60), "headings": [2–12 × { "id", "title" (≤ 60), "intro"?: ≤ 200 }] }`.

## 12. Expected counts (brief; not enforced by the test)

About 35 core modules, 25 exercises, a cue script for every guided module type, about 30 long-term modules, 10 themed
programmes, 25 event + 6 goal catalogue entries, 6 seasons, 24 challenges, about 30 milestones, "What's next?" paths,
and review headings for block, six-month and yearly. Claude Code checks coverage when integrating.

## 13. Changes to this schema

Codex does not edit `schema.ts`, the test or this guide. If content needs a field the schema lacks, list it in
`docs/phase-7/coach/content/README.md` under "Schema requests"; Claude Code adds it on `claude/phase-7-integration`
(the schema version goes up and this guide is updated), and Codex merges that commit into `codex/coach-content`.

## 14. Version 2 (21 Dec 2026, message 2026-12-21-14; review dispositions CX-32, CX-33, MR7-07)

Codex's "Schema requests" (`docs/phase-7/coach/content/README.md`) were accepted (CX-32) and are now in the schema:

| Change | Where | Rule |
|---|---|---|
| `active-days` milestone measure | `milestones` | Distinct Trinidad and Tobago dates with a completed personal outing, ever. Five outings on one date are one day; never a streak, never reset. New milestones `day-five`, `day-ten`, `day-thirty` |
| `first-outing-after-resume` measure | `milestones` | Only after the person paused Coach and pressed Resume (never inferred from a gap). New milestone `return-outing` |
| `variants` | `milestones` | Optional, 1 or 2 short messages with ids `<milestone id>-a` and `-b` |
| `motivational-speeches` kind | new file `speeches.json` | `{ "id": "speech-…", "milestone": <milestone id>, "locale": "en-TT", "transcript": 25–90 words }`. The 16 speeches in `content/SPEECHES.md` were promoted to JSON unchanged |
| `hydration` | `modules`, `seasons` | MR7-07: required on modules with any level of 45+ minutes, the long, hill and interval modules, and the hot seasons (Carnival Ready, Vacation Season). The owner-approved line: "Bring water for sessions over 45 minutes, and drink before you feel thirsty in the heat." |
| `eventOnly` | `modules` | CX-33: `{ "distances": [...], "abilities": [...] }`. The module appears only inside an event-engine plan for a matching distance and ability; never when browsing or starting. Set on `second-day` (back-to-back long outings): marathon, advanced and expert |

Enforced in code (`packages/shared/src/training/content/library.ts`), not by wording: the long-term unlock (6 months on
Coach, or day one for advanced and expert), `eventOnly`, no guided audio for pool modules, opt-in milestone delivery
once per person and milestone with nothing stacked, queued or offered retroactively, and no programme counting as
marathon readiness (CX-34).

## 15. Version 3 (21 Dec 2026, message 2026-12-21-17; Main Reviewer review of Codex fae951a)

| Change | Where | Rule |
|---|---|---|
| `treadmill` equipment | `equipment` (modules, exercises) | Set on `indoor-run-treadmill`. The app offers treadmill modules only to people who answered yes to the optional Coach question "Do you have a treadmill or gym access?" (changeable later), and never while a thunderstorm or lightning alert is active |
| `weather-copy` kind | new file `weather-copy.json` | `{ "id": "rain" \| "morning" \| "thunderstorm" \| "lightning-safety", "primary", "alternative" }`. `rain` lines carry `[time]` exactly once (the forecast hour); no other line may. `morning` is the lock-screen notification: no numbers, minutes, distance or pace, at most 90 characters. A `thunderstorm` line never mentions a treadmill. Without a reliable forecast time the app uses the `morning` wording |
| Indoor swaps | engine (`indoorSwaps` in `packages/shared/src/training/content/sessions.ts`) | Run days: matched by planned minutes (never longer) and effort (never harder), never by distance or calories; the person always chooses; rest always wins. Indoor sessions use the circuit timer and cues; no distance is recorded indoors and nothing counts for boards or badges |
| Sources | `content/SOURCES.md` | The five Compendium rows from `INDOOR-RUN.md` moved to the section "Indoor run alternatives (brief 2)" |
