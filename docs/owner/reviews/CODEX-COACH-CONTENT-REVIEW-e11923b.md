# Main Reviewer: Codex Coach content review, commit e11923b (21 Dec 2026)

Verdict: PASS for integration, with one content fix (MR7-07) and the CX-32 to CX-35 dispositions below. Read with the ChatGPT reviewer's CX-COACH-REVIEW-001-e11923b.md (chatgpt/owner-week-2026-12-14).

Checked: scope (only packages/shared/src/training/content/*.json and docs/phase-7/coach/content/*.md, branched from 643ead2); inventory against the brief (35 core modules, 30 long-term, 195 levels, 30 exercises, 11 cue scripts / 345 lines, 10 themed programmes, 31 catalogue entries = 25 distance x level + 6 goals, 6 seasons, 24 challenges, 30 milestones, 17 next paths, 3 review heading groups); banned wording (no branded plans, body-shaming, guarantees or medical claims found); MET pairs (ChatGPT reviewer matched all 23 to the 2024 Adult Compendium).

## Finding
| ID | Severity | Finding | Fix |
|---|---|---|---|
| MR7-07 | LOW | No hydration guidance anywhere in the content (0 mentions), despite TT heat. | Claude Code adds one owner-approved safety line, in RunLime's own words, to long sessions (45+ min), long runs/walks, hill and interval sessions in hot weather, and the heat-related season text: e.g. "Bring water for sessions over 45 minutes, and drink before you feel thirsty in the heat." Keep it in content files and run the content test. |

## Dispositions of the ChatGPT reviewer's findings
| ID | Disposition |
|---|---|
| CX-32 | ACCEPT. Owner wants motivational milestones and speeches (his addendum). Claude Code extends the schema per the README "Schema requests": `active-days` milestones counted once per distinct TT date (no streaks, no resets, no penalties), `return-outing` after a user-marked pause and explicit resume, short message variants, and a `motivational-speeches` kind (stable id, linked milestone, transcript, en-TT). Opt-in and private, once per person and milestone, no retroactive or duplicate delivery, no replay, no autoplay, transcript with stop and skip, no pause reasons collected, opt-out and deletion. Promote the Markdown speeches into JSON. |
| CX-33 | ACCEPT. "Back-to-back long runs" only inside advanced/expert marathon plans built by the event engine, never auto-recommended or offered in browse/start paths otherwise. No guided audio playback for pool/swimming modules (enforced in code, not by wording). Long-term unlock rules enforced in the engine. |
| CX-34 | PARTLY ACCEPT. Owner decision stands: Coach is ON for the pilot; the certified trainer tests as a pilot user and returns one marked-up trainer pack. Calorie figures stay labelled estimates. The engine must never treat "marathon base" or a goal choice as marathon readiness (event engine ability levels decide). The activation hold is declined by the owner. |
| CX-35 | ACCEPT. Claude Code reruns `pnpm --filter @runlime/shared test:content` on the integrated revision and reports output; milestone de-duplication tests; voice timing with transcript, stop and skip on the Android emulator and the owner's Redmi. Lawyer review runs in parallel (owner's approach), not a gate. |

## iOS
Owner: pilot is Android (direct APK). Everything must be built iOS-ready (no Android-only assumptions in shared logic; iOS paths implemented where the platform allows) so little work remains when iOS starts. Report iOS as "not tested" until an iOS build exists.
