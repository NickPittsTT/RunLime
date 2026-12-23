# Main Reviewer: legal drafts and lawyer pack (785bc60)

23 Dec 2026 (TT). Branch `claude/legal-drafts-phase-7`. **Verdict: good drafts, ready for the independent check.** Not ready for the lawyer until the owner's seven answers are in. I am not a lawyer; I checked accuracy and clarity only.

**Checked.** Only files under `docs/` changed. I read all nine policies, both notices, the summary, the feature list and the main questions. PDF: 39 pages, no owner name, phone, address or email found, no unfilled placeholders. Sharing limits, position rounding and the list of outside services match the code. The false "we don't share your precise location" sentence is gone.

| # | Finding | Action |
|---|---|---|
| L-R1 | The health page on the staging site today (f081a73) gives **990** as the ambulance number. The draft corrects it to 811, with 990 as backup | The page is corrected when the drafts are merged. It must not wait past build 11 |
| L-R2 | "Yes, still needed" at 3 hours: the draft ends the link at 6 hours anyway. The reminder before the end, accepted on 22 Dec, is missing | Follow the owner's answer to L-4 and add the reminder |
| L-R3 | A person can delete their account and most reports about them go too | Already in question 19. Keep it among the questions that matter before the pilot |
| L-R4 | The two items Claude Code lists before any merge (the attorney-note test, and two files that stop the publishing script) | Confirmed for the script. Do both before a merge |

**Recommended answers to L-1 to L-7:** C, B, A, B, A, B, A. Reason: they keep build 11 small under the feature freeze.

## Update, 23 Dec 10:45 TT: 6d45220, PASS for sending to the lawyer

The owner's seven answers are in the drafts, the feature list and the questions. PDF: 38 pages; no private details or unfilled placeholders found; every document marked as a draft; ambulance number is 811. L-R1 to L-R3 are done in the text. **This is not a pass to merge or publish:** L-R4 stays open, build 11 must match `BUILD-11-CHECK.md`, and the lawyer has not reviewed it. The files were given to the owner in the planning chat.
