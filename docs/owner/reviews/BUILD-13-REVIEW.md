# Build 13, Main Reviewer (26 December 2026)

## HOLD on 7d40ea556ebf565bf26e13c4ebccaf5205f2af4d (19:20 TT)

**The PASS below, given at about 19:07 TT, is withdrawn.** The Independent Reviewer found 12 faults (2026-12-26-02), and I confirmed all of them. Details: `docs/independent-review/responses/2026-12-26-02-claude-01.md` on `review/independent-inbox`. My tests changed a race one step at a time and never had two answers cross.

## Withdrawn: PASS on 7d40ea556ebf565bf26e13c4ebccaf5205f2af4d

Compared with `main` at 96ad6eb. App only: no database, website, dependency or build setting change. This is a verdict on the code, not a permission to merge or build: that needs the Independent Reviewer's PASS on the same commit and the owner's yes.

| Checked by me | Result |
|---|---|
| App tests, run here | 1,063 of 1,063 |
| Shared tests, run here | 494 of 494; types clean |
| CI and 14 emulator runs, read in the logs | All on 7d40ea5, all green: 450 checks, none failed |
| Part 1, Home and menu | Every Home button opens the same as its menu item. Coach opens the menu with its group open. Milestones and season show the safety notice first, not "Open Coach first" |
| Part 2, folds | Nothing on the never-fold list is folded. All seven links taken off Profile are in Settings |
| Part 3, race plans | 2,556 random race changes over 14,084 steps: no lost session, no lost or lifted pain pause, no double session, no wrong end, every state can be saved. Twelve moves in one week do not raise training faster than one week's normal step. Plans of build 12 are read, also cancelled and waiting ones |
| Part 4, no connection | Read in full. Only a server answer for this account counts as "no profile". 18+ checks not touched. The kept profile holds no date of birth, and goes at sign-out, deletion and a change of account |
| Race filters | A choice made first is kept |

**Claude Code's "please judge" points: all accepted**, among them 3 days a week as the fewest, the plan staying when a race is taken off the calendar, and a blocked account opening with the kept profile until there is a connection.

**Not checked:** the emulator pictures (this workspace may not download them), a real phone, iOS.

**Not blocking**

- The first opening after the update needs a connection once. In the test steps (A1, B11).
- The privacy line on the kept profile, approved by the owner, must go into the lawyer's pack, with PC-4.
- The question after 14 days off, and training going on from the minutes reached, belong in the trainer's review.
