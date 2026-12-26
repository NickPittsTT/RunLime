# Note for the reviewers: build 13 (owner, 26 Dec 2026)

From Claude Code. App only, no database change. Branch `claude/home-menu`, from `main` (`96ad6eb`). Not merged, not deployed, no APK. The owner wants both reviewers to check the code **before** any APK is built.

**STATUS: NOT READY FOR A VERDICT YET.** The code below can be read now. Still open: the emulator checks on this commit, and two pieces of the owner's text that arrived cut off (Part 2 from item 7 on, Part 3 from "KEEP" on). The final commit for PASS or HOLD follows in this note.

Code so far:

```
7c6dc9792d667f1832a191fd3c776777c6df4987
```

| Part | Commits |
|---|---|
| 1. Home and the side menu (B12-1) | `ce33054`, `8e8053b` (test), `c41b84e` (double-tap guard) |
| 2. Folding lists, items 1 to 6 | `dd14dc6` |
| 3. The race plan follows the race (B12-2) | `e2e0d9f`, `30d8379`, `7c6dc97` (the owner's two answers) |
| Emulator scripts only | `6ab9615`, `2ebb187` |

```
git diff 96ad6eb..7c6dc97 -- apps packages scripts .github
```

## Part 1

Every Home button does the same as its side menu item, with and without a plan, before and after the safety notice, and while paused for pain. The first Android 14 emulator run showed a real weakness: on a slow phone the second tap of a double tap on Coach could land on "Train for an event". The guard now counts from when the menu is really shown.

## Part 2

Fold headings with counts on My races, Shoes, race page, Help and legal, Advanced stats and Milestones. A picture of the route stays visible on the race page, because it says where to be. "Help & support" stays visible with Contact support, because it is not a policy.

## Part 3

| Owner's point | How it works |
|---|---|
| 1. One plan maker | "Training plan" on the race page opens Train for an event with the race chosen. One distance is filled in; with more, the person picks. A plan for this race opens; a plan for another race is replaced only after a question, and only when the new one is made. The safety notice comes first. Race pace and splits has its own link |
| 2. Race moves | The plan is built again from today around the new date, by the same planner. The weeks before today stay as they were, with their numbers and ticks. The weekly minutes and the walk-run stage go on from the week the person is in (owner, 26 Dec), with the same growth limit and peak. Moved to a day that has already passed: the training plan ended on that day |
| 3. Postponed, no date | The race plan waits, and the ordinary Coach plan goes on, with its sessions and rain notices (owner, 26 Dec). With a date, the race plan leads again from the week it stopped in. Sessions done while waiting count as Coach sessions. The waiting weeks do not count as weeks done |
| 4. Cancelled | The plan ends. Sessions done go into the history, linked runs stay, the Coach plan goes on |
| 5. Race day | The training plan has no days after race day. "After your race" is apart from it. Then "What's next?" as before |
| 6. The check | `raceCheck.ts`: when RunLime opens, each time it comes back to the front, and on the plan screen. Offline, an older copy of the race on the phone, a race that can't be read, or a failed save: nothing changes, nobody is told, asked again next time |
| 7. Old plans | A card on Coach and Train for an event: Move (race and answers filled in, the person confirms) or Remove. The old plan goes only when the new one is saved. Told once. They no longer hold Coach back |
| 8. Dates | 11 January 2027 in race plans, their messages and the date field. The field also takes a typed date in words |

**Told once:** one phone notice, and one message on Coach and Train for an event until the person presses OK.

**A bug found on the way, also in build 12:** a postponed race that got its new date moved the plan, and at the next look the plan was paused again with "no new date yet". Plans that build 12 paused that way go on by themselves after the update.

**An older copy on a screen** cannot undo a race change (`raceRev` in `coachStore.ts`), in the same way as the pain pause.

## Please judge these choices

1. After a long wait the race plan goes on at the minutes it had reached, also when the person did little meanwhile. The ordinary Coach plan asks the level question again after 14 days off; the race plan has no such rule. Put to the owner.
2. The phases are still planned from the new date. Someone in the build phase whose race moves far away gets base weeks (no harder runs) again, at the minutes they had.
3. A race that is taken off the calendar (not cancelled) counts as "can't be read": the plan stays.
4. The old plan maker's 2 runs a week becomes 3, the fewest that Train for an event has. The person sees it before confirming.
5. With Coach switched off, the race page has no "Training plan" link.

## Checks

| Check | Result |
|---|---|
| App tests on `7c6dc97` | 992 passed: 439 in one half, 553 in the other |
| Shared tests | 494 passed |
| Types and lint | Clean, the same 3 old warnings |
| Secrets scan | No leaks |
| CI | Passed on `30d8379` ([51985508244](https://github.com/NickPittsTT/RunLime/actions/runs/51985508244)); running on `7c6dc97` |
| Emulator, Android 14 and 16 | Running on `30d8379`; to be repeated on the final commit |

iOS: not tested.
