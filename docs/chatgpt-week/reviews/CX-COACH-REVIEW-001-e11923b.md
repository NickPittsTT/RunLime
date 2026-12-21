Prepared by ChatGPT for Nicholas, 2026-12-21. DRAFT: awaiting Main Reviewer review (Friday).

# CX-COACH-REVIEW-001 — Coach content v1
**Advisory verdict: READY FOR MAIN REVIEWER (content-only). NOT approved for pilot activation, integration or release.**

## Scope and provenance
- Reviewed immutable Codex commit `e11923b552982bed10220c6b847726e2d7a9147f`, verified equal to `codex/coach-content` tip at review time.
- Comparison base `643ead23dc8dcb5c0365cbdb4747e61794d404e1`, on Claude integration history after required schema commit `5601fb587a1678c59a974df5db88cb2303f59c3f`: one commit ahead, zero behind that base. 19 added files: 11 JSON and eight Markdown; all within permitted paths. No code/schema/test/CI/credential edits in the compared changes.
- Criteria: owner-inbox `docs/owner/CODEX-COACH-CONTENT-BRIEF-2026-12-21.md`; Claude's CONTENT-SCHEMA.md and schema.ts; owner-approved motivational addendum in `docs/chatgpt-week/coach-content-handoff-2026-12-21.md`.
- Separate content workstream. This does not close, reopen or change the 20 existing open logic findings in CX-STATUS.md.
- Reviewed all 11 JSON documents and all eight trainer Markdown documents using GitHub immutable file retrieval, inventory/references/structure scripting and targeted semantic inspection. No assertion of exhaustive clinical review, proof of originality or device execution.

## Evidence and checks
| Item | Observed |
|---|---:|
| Core modules | 35 |
| Long-term modules | 30 |
| Module levels | 195 |
| Exercises | 30 |
| Cue scripts / cue alternatives | 11 / 345 |
| Themed programmes / weeks | 10 / 60 |
| Catalogue | 31 (25 event/ability combinations + 6 goals) |
| Seasons | 6 |
| Monthly opt-in challenges | 24 |
| Schema-valid-kind milestone draft entries | 30 |
| Next paths / review heading groups | 17 / 3 |
| Additional short messages (Markdown only) | 8 |
| Additional speeches (Markdown only) | 16 |

- Independently expanded nested repeat steps; every level has initial warm-up, main step and final cool-down, and the exact required stop sentence. Module IDs unique; exercise step references and module cue-script references resolve. All 345 literal cue templates are below eight whitespace-separated words (placeholder expansion still needs runtime review).
- Confirmed all item IDs in corresponding trainer documents (not a byte-for-byte reconciliation). Speech word counts independently checked: all 16 match declared counts (37–45 words); timing remains unmeasured on physical devices.
- Tested timed weekly totals by recursively summing durationS with repeat multipliers, excluding distance-only steps and without assumed speed. All ten programmes have a lighter fourth week; fourth-week reductions 19.23–20.34%; largest increase 10.00% from previous week. This is scheduled time, not training load, not evidence of physiological safety. Review of individual repetitions, distance, effort and readiness remains essential.
- Compared all 23 unique MET/code pairs across 195 levels to the 2024 Adult Compendium publisher tables: [running](https://pacompendium.com/running/), [walking](https://pacompendium.com/walking/), [water](https://pacompendium.com/water-activities/), [conditioning](https://pacompendium.com/conditioning-exercise/), [cycling](https://pacompendium.com/bicycling/). All 23 numeric pairs match and appear in SOURCES.md. Activity-fit proxies and the use of population MET in mixed sessions remain subject to review; no personal calorie claim validated.
- Motivational drafts distinguish outings from distinct cumulative completed training dates; no consecutive-day condition, no reset, no guilt, no automatic audio, no requirement to train through recovery; return requires explicit pause/resume. Duration, privacy and delivery are proposals, not implemented behaviour.
- Codex reported exact command `pnpm --filter @runlime/shared test:content`: 14 passed, 0 failed, exit 0. Independent reviewer did not rerun it: current review workspace has no repository checkout (git status returned exit 128). GitHub source inspection confirms validator tests are not a substitute for professional review. Claude Code to rerun on exact integrated revision and provide output. No independent test pass claimed.

## Content findings and downstream release gates
No blocking content-only scope or inventory defect identified in the checks above. The following CX IDs are explicit downstream acceptance gates, separate from Phase 7 logic and not instructions for Codex to implement code. All OPEN.

| ID | Severity | Location at reviewed commit | Impact / required closure |
|---|---|---|---|
| CX-32 | High (activation) | `docs/phase-7/coach/content/README.md` L35–42; `SPEECHES.md` L7–24 | v1 cannot represent distinct active dates, return-after-resume occasions or speech variants. Do not substitute outing counts or enable Markdown drafts as a live feature. Main Reviewer to disposition schema requests; Claude Code to implement and test if owner authorises. Verify multiple sessions same day, delayed/duplicate sync, midnight, deleted/incomplete sessions, gaps, user-controlled local text/audio, no replay, no autoplay, no pause-reason collection, opt-out and deletion. Both Android and iOS parity. |
| CX-33 | High (activation) | `long-term.json` L959 (second-day), L3524 (pool-lengths), L3633 (pool-walk); trainer README L103–105 | Back-to-back session remains in JSON although held out of schedules; generic audio cues exist for swimming despite text instructions to leave audio off. Claude Code must exclude second-day from all automatic recommendations, browsing/start paths unless expressly cleared by trainer and owner, and enforce no guided playback for pool modules; verify the six-month unlock and readiness gates, rather than relying on warning copy. Trainer may elect to remove or rewrite the held item. |
| CX-34 | High (activation) | `SOURCES.md` L5–34; trainer README L102–105; `next-paths.json` L91 (marathon-base) | Correct numeric reference pairs do not establish individual energy expenditure or appropriate load. Professional trainer to sign off exercise execution, equipment, pace, recovery/progression, heat/rain, population applicability, marathon prerequisites and all 65 modules/10 programmes. Hold derived calorie estimates until trainer and engine review; marathon base is not marathon preparation and goal matching alone must not imply readiness. Verify eligibility and load adaptation. |
| CX-35 | Medium (verification) | trainer README L98–105 and `SPEECHES.md` L20–24 | Independent integrated schema run and device tests missing. Claude Code to provide exact test command/results, stable-milestone deduplication, local voice timing with transcript/stop/skip and accessible, optional playback on real Android and Apple devices. Certified lawyer to review applicable legal policies/participation acknowledgements and privacy/data processing before activation; trainer sign-off is not legal or clinical approval. |

## Hand-back
- Main Reviewer: review this exact content revision; obtain written certified trainer findings on the trainer pack; approve or return specific content edits to Codex. Only owner/Main Reviewer may approve integration.
- Codex: content assignment complete for review; hold branch and respond to any reviewer content findings, no code/schema edits/PR/merge. This report does not grant new authority.
- Claude Code: separately disposition CX-32–35 and existing Phase 7 findings; implement on authorised integration branch only after applicable approvals. Rerun validation, verify native device parity, and maintain integration checklist.
- Nicholas: pilot remains all features free; no motivational content paywall or added personal-data collection approved here. No pilot release approved. This review is advisory.
