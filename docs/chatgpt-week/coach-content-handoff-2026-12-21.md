Prepared by ChatGPT for Nicholas, 2026-12-21. DRAFT: awaiting Main Reviewer review (Friday).

# Codex handoff — Personal Coach content library, schema v1
Nicholas has relayed Claude Code's instruction to start content work. This is a separate content-only assignment, not a continuation of Phase 7 logic development or authority to integrate. The Main Reviewer's controlling content brief is docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md on owner-inbox; Claude Code published the schema and fixtures on claude/phase-7-integration. Checked GitHub on 21 December: integration tip 643ead23dc8dcb5c0365cbdb4747e61794d404e1 is one commit ahead of schema publication 5601fb587a1678c59a974df5db88cb2303f59c3f, with no divergence; codex/coach-content was not found at check time.

## Mandatory prerequisite — before writing anything
Read the owner-inbox file docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md in full and follow it exactly. Its enumerated modules, exercises, cue requirements, long-term modules, themed programmes and wording rules are the authoritative content scope; the summary table below is not a substitute for them. Original wording only, no code, push only to codex/coach-content, finish with the required README hand-back.

## Start here (read-only)
1. Read the [Main Reviewer brief](https://github.com/NickPittsTT/RunLime/blob/owner-inbox/docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md), project rules and relevant owner message 2026-12-21-11.
2. Create codex/coach-content from claude/phase-7-integration at 5601fb5 or a later verified descendant (643ead2 was the observed tip). Record precise base SHA and schema version. If the branch already exists, inspect ancestry and do not overwrite or reset.
3. Read [CONTENT-SCHEMA.md](https://github.com/NickPittsTT/RunLime/blob/claude/phase-7-integration/docs/phase-7/coach/CONTENT-SCHEMA.md) and [schema.ts](https://github.com/NickPittsTT/RunLime/blob/claude/phase-7-integration/packages/shared/src/training/content/schema.ts) in full. The TypeScript Zod schema controls. Read all ten worked sample kinds in packages/shared/test/training/fixtures/coach-content/*.json; examples are not approved content. Read the trainer pack for alignment.
4. Write only packages/shared/src/training/content/*.json and docs/phase-7/coach/content/*.md (including README.md). No code, schema or generated editor schema changes, no fixture/test edits, no migrations, CI, credentials, settings, dependency changes, PRs or merges. Push only codex/coach-content. Owner's latest instruction is stricter than the guide's future schema-merge paragraph: list requests, wait for explicit Main Reviewer/owner instructions about any schema update; no merge under this handoff.

## Required inventory (from brief)
| Workstream | Content | Coverage target |
|---|---|---|
| A | Core modules | About 35, exactly 3 levels each; walk/run, strength, mobility/recovery, safe indoor/rain-day substitutes |
| B | Exercises | About 25; original instructions, mistakes, easier/harder alternatives and safety |
| C | Voice | Script coverage for every guided type; suitable variations, start/finish, transitions and circuit events |
| D | Long-term modules and programmes | About 30 modules, 3 levels each; 10 distinct themed 6–8-week programmes, appropriate lighter weeks and progression, core/long-term references |
| E | Catalogue | 25 distinct distance × ability pairs plus 6 non-event goal descriptions |
| E | Seasons | All six named schema IDs, two example weeks each |
| E | Challenges | All 24 unique year/month slots, personal, voluntary |
| E | Milestones | About 30 personal recognitions; not competitive race badges |
| E | Next paths and reviews | Goal/programme pathways, block, six-month and yearly review headings |

Cover all ten kinds, not merely fixture-sized samples. Prioritise coherent dependency order: exercises and cue scripts → modules → programmes → catalogue/seasons/challenges/milestones/next paths/review headings. Content schema is a structural validator, not a clinical review or an inventory coverage checker. Explicitly audit coverage (including uniqueness of every catalogue pair and every non-event goal) and reconcile against the brief yourself.

## Quality and professional review
- Original plain British/TT English and metric distances. Respect age 18+, local setting, appropriate indoor alternatives and inclusive ability levels. No branded plan or third-party copied wording. Do not use schema-forbidden wording. Cues at most 8 words and 60 characters (brief says under 8; prefer 7 or fewer), varied, start and finish mandatory; only supported placeholders.
- Use schema v1 strictly: envelope kind/items, compendiumEdition on module files, stable kebab-case IDs, exactly levels 1–3, exactly one duration/distance/reps per step, valid step kind, resolve every referenced ID. Check actual expanded repeat loads, warm-up/main/cool-down order, appropriate effort, rest spacing, lighter weeks and whole-programme totals manually; schema length checks do not establish exercise safety.
- Verify every MET/code pair against a named edition of the Adult Compendium of Physical Activities (prefer consistent 2024 edition where supported), cite source URL, code, description and rationale in readable trainer docs. Do not invent or silently approximate codes; flag ambiguity. Do not use energy estimates as food compensation, weight-loss targets, calorie deficits, diets, body labels, promises or clinical claims. For lose_weight schema goal, write neutral voluntary activity-habit language only; no weight-loss prescriptions or guaranteed outcomes. No data collection or app changes.
- Keep activity content draft pending certified trainer review; do not mark safety or clinical approval inferred from a test. Flag medical, nutritional, high-intensity, recovery and accessibility questions for qualified professionals as appropriate. Preserve the published stop-and-seek-help wording, consistent with the brief. The certified lawyer reviews all RunLime legal policies; no legal changes or publication here.
- Personal challenges/milestones are opt-in, non-punitive and separate from race leaderboard, awards and badges. Do not assume a new paywall or change billing: owner previously confirmed all available pilot features free. Shared content must serve both Android and iOS; this branch writes data only, no runtime/platform claim.

## Hand-back and evidence
Before EVERY push run exactly: pnpm --filter @runlime/shared test:content
If it fails or cannot execute, fix content or report blocker; do not modify the validator or push unvalidated work. Record command, exit code and test results. Check git diff against the recorded base, including untracked files; only allowlisted data/docs paths. Commit content coherently; do not integrate. Submit final SHA.

docs/phase-7/coach/content/README.md must include schema version/base SHA, files and item counts by kind and by core/long-term, programme coverage and catalogue matrix, all challenge slots and season IDs, cue coverage, exercise/module references, Compendium edition/provenance, exact validation output, any manual verification gaps, trainer questions and a clearly labelled "Schema requests" section (state none if none). Provide readable trainer documents mirroring the actual JSON with module IDs and levels, all session/repeat/rest details and units, MET/code references, progression comparisons, safety notes and programme week outlines. Keep a reconciliation checklist so the trainer reviews the same content the engine consumes. No fabricated approvals. Main Reviewer reviews as CX findings, then Claude Code alone integrates with Nicholas's approval.
