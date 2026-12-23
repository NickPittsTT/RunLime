# Main Reviewer: response to the Phase 7 final audit (FA-01 to FA-22)

22 Dec 2026 (TT). Audit: `docs/phase-7/final-audit/` on `codex/phase-7-final-audit` (20270d6), against `f081a73` (main, build 10).
**Method.** "Ran" = reproduced by me with synthetic data at f081a73. "Read" = I followed the named code. Nothing was seen on a phone.
**Status.** For after the owner's build 10 test. Not an instruction to Claude Code yet. No merge, deploy, publication or build is approved here.

## Result

17 confirmed, 3 partly confirmed, 1 intentional, 1 needs evidence. No sign of an actual leak or injury. **I agree: no outside testers yet.**
My Part 4 and Part 5 reviews missed FA-01 and FA-02. Both should have been caught there.

| ID | Answer | How | What I found | Group |
|---|---|---|---|---|
| FA-01 | Confirmed | Ran | "Pain or unwell" on a race plan leaves the stage active. `eventStage` never looks at pain, so a goal plan beside it does not help (read). A focus programme shows the warning but still offers Start | **A** |
| FA-02 | Confirmed | Ran | 380 of 380 recovery walks contain an `easy` step, whose cue is "Ease off. Run easy." | **A** |
| FA-03 | Partly | Ran | Extra day: in all 75 plans it is only the strength session; running days never exceed the choice, so this is wording. Minutes: real. 42 of 2,300 training weeks prescribe over 110% of the headline; worst is beginner marathon, 6 days, 75 shown and 107 prescribed. Cause: the 15-minute minimum per session | B |
| FA-04 | Duplicate of IR-11 (Q4) | Read | Adds: the message says "this is where I am" with no time | **A** |
| FA-05 | Confirmed; includes IR-10 (Q3) | Read | Adds: a failed close is never retried, and at run end the failure is hidden | **A** |
| FA-06 | Confirmed | Read | Followers are chosen before names are shown; closing the share window leaves sharing on; anyone with the message can read the position. One tap is intentional; the notice and policy text are not right | **A** |
| FA-07 | Confirmed | Read | Website stores "unpublished" if the legal rows fail to load, and `complete_signup` accepts any non-empty version | **A** |
| FA-08 | Duplicate of IR-12 (Q5) | Read | Same fault | **A** |
| FA-09 | Confirmed | Read | Account change without Sign out keeps Coach data and body weight. Weight is one value for the whole phone | **A** |
| FA-10 | Confirmed; includes Q8 | Read | Sampling starts before the choice is saved; a failed stop is hidden and "Steps are off" is still shown | **A** |
| FA-11 | Confirmed | Read | Leaving a challenge ignores a failed server update, and the control to retry disappears | **A** |
| FA-12 | Confirmed | Read | `runlime-my-data.json` stays in the app cache after sharing; the Coach copy stays when sharing fails | **A** |
| FA-13 | Confirmed | Read | Website ignores failed file deletion, then deletes the account, so files could be left with no owner record | B |
| FA-14 | Confirmed | Read | Worst part: when the lookup fails, another race's saved medical contact can be shown. Also a 14-hour copy against a 12-hour window, and old rough forecast places kept | **A** |
| FA-15 | Confirmed | Ran | Two faults. A save interrupted part way returns nothing: the plan is lost. The sign-in uses the same storage. Over 115,200 characters also loses everything, but at about 123 characters a log that is roughly 900 logs, so it is unlikely in the pilot | **A** (interruption), B (size) |
| FA-16 | Confirmed | Read | The privacy draft says "we don't share your precise location with other users"; live sharing does. The 14 December lawyer pack calls Phase 7 features planned | **A** (draft text), lawyer |
| FA-17 | Partly | Read | Disclosure gap. I found no sending of the Coach weight | B |
| FA-18 | Confirmed | Read | `limited` is worked out but Advanced stats never shows it. Needs 500 outings, so unlikely in the pilot | C |
| FA-19 | Intentional | Ran | Longest session wins an overlap, and this is disclosed. A 1-second overlap can hide a real walk. Not a pilot blocker | C |
| FA-20 | Confirmed | Read | Date-only logs are treated as noon; a programme can be finished without recorded sessions. Message accuracy only | C |
| FA-21 | Partly | Read | Usage counts from a failed send can return after opt-out. They are not sent while off, but could be if turned on again. The rest needs evidence | B |
| FA-22 | Evidence needed | Read | iOS only. The pilot is Android. Gate before any iPhone build | C |

**Groups.** A = fix and retest before anyone except the owner installs. B = before the wider pilot. C = before public launch, or before iOS.

## Order for group A

1. **Stop and pain:** FA-01, FA-02.
2. **Emergency and location:** FA-04, FA-05, FA-06, FA-14.
3. **Data loss:** FA-15 (keep the last good copy until the new one is complete).
4. **Consent and accounts:** FA-07, FA-08, FA-09.
5. **Switches and copies that must really work:** FA-10, FA-11, FA-12.
6. **Draft legal text:** FA-16. Drafts stay drafts.

Each fix needs a regression test that fails first, then an independent retest by someone other than the author.

## Blockers before wider pilot participation

1. Group A fixed and retested. 2. The run notification (IR-09) works on the Redmi. 3. Real backups on and one restore proven.
4. SIGNING-KEY-PLAN step 11. 5. Group B fixed or accepted in writing by the owner. 6. Trainer has reviewed the corrected plans and cues (FA-01 to FA-03).
7. Lawyer has a current pack. 8. Owner's build 11 test passed.

## Freeze check

All 22 are corrections, evidence or wording. None adds a feature. The only new feature in build 11 is the emergency link the owner approved on 22 Dec. It rests on the live-sharing code that FA-05 and FA-06 must repair, so **I recommend moving the link to build 12**. Address first and the correct contact stay in build 11. **Owner decided, 21:43 TT: it stays in build 11**, after FA-04, FA-05 and FA-06 are fixed.

## Not checked

Deployed settings and policy versions, database tests (CI passed on f081a73), devices, and the audit's document counts.
