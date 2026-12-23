Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Reviewer note | RunLime Phase 7

**To the Main Reviewer, for Nicholas and Claude Code**

Please review the 22 findings against [the audited main commit](https://github.com/NickPittsTT/RunLime/commit/f081a73a7ade888392406fcafc1335325c13216d). I recommend holding wider pilot participation until the 16 P1 items have a verified remedy or an independently accepted control. Six P2 items remain for sign-off. These include evidence gaps and policy decisions as well as reproduced bugs. This review found no evidence of an actual data breach or injury.

Nicholas has frozen the feature set. Keep all available features free during the pilot. Please limit the work to corrections, regression tests and accurate draft disclosures. This branch does not authorise a merge, publication, deployment or expansion of scope.

## First decisions

1. **Coach safety and storage, FA-01–03 and FA-15.** An event plan stayed active after pain was recorded. Recovery walks generated running instructions. Some first weeks exceeded the selected days or minutes. A synthetic 1,200-entry history restored zero entries. Please reproduce these first, preserve the original test cases and have the trainer review corrected schedules and cues.
2. **Emergency and live location, FA-04–06 and FA-14.** Check stale fixes, mismatched addresses, recipient selection, the readable snapshot in a message, pending closure offline and cached race contacts. Use synthetic coordinates and accounts. Do not call emergency services or send a real position.
3. **Consent and data handling, FA-07–13.** Verify the exact text each account accepts, a second account on the same phone, step sampling after withdrawal, challenge visibility, export cleanup and incomplete deletion. A local confirmation alone cannot establish remote erasure.
4. **Legal coverage, FA-16.** All nine publishing inputs have draft versions. The 14 December lawyer pack still describes Phase 7 as planned. The base policy denies precise sharing while the emergency message can include coordinates. Please send counsel the [reconciliation list](AUDIT.md#reconciliation-list-for-counsel) together with the current app flows and both Phase 7 supplements. Preserve draft status until Nicholas and counsel approve the text.
5. **Remaining evidence, FA-17–22.** Resolve weight and calorie disclosures, incomplete history, watch overlap, return and completion messages, privacy assurances and signed-device parity. Record intentional behaviours explicitly so they are distinguishable from bugs.

## Review materials

- [Audit, source locations, closure criteria and exact test record](AUDIT.md)
- [Findings register for all 22 items](FINDINGS.csv)
- [Reproduction notes and hand-off checks](RETEST.md)
- [Documentation inventory at the audited commit](DOCUMENTS.csv)
- [Legal review routing sheet for counsel](LEGAL-REVIEW.md)
- [Earlier CX register](https://github.com/NickPittsTT/RunLime/blob/54f26af135bf060adb6fc84e7387c426a265de02/docs/chatgpt-week/reviews/CX-STATUS.md) and [Coach review](https://github.com/NickPittsTT/RunLime/blob/54f26af135bf060adb6fc84e7387c426a265de02/docs/chatgpt-week/reviews/CX-COACH-REVIEW-001-e11923b.md)

The inventory records text markers. A “Yes” alone cannot establish what was displayed or accepted. The audit maps the earlier CX findings to today's feature areas. Keep the original IDs and cross-reference duplicates instead of counting them twice.

## Requested return

For each FA ID, please record confirmed, duplicate, intentional with justification, or evidence required. For corrections, provide the responsible person, fix commit, test command, device or environment, result and independent retest date. For a duplicate, name its surviving ID. Record trainer and lawyer decisions where relevant, plus Nicholas's decision on residual risk. Please return an explicit list of unresolved blockers before recommending wider testing.

The original database checks were blocked. The mobile suite passed with a longer timeout after an earlier dependency mismatch and a separate timeout. The [subsequent default-timeout run](RETEST.md) passed all 647 tests. Signed devices, web end-to-end checks and review of deployed policy versions remain outstanding.
