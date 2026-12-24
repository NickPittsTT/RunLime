# Main Reviewer: build 11, first review (23 Dec 2026)

Reviewed: `48603b9..198af66` on `claude/phase-7-integration` (last code commit `ea919ad`).

**Result: HOLD. Not approved for merge, deploy or build yet.** The audit fixes are sound in the code. Open: T-4, T-5, BR-1, BR-2 and the emulator checks.

**Methods.** "Ran" = my own check, not Claude Code's test. "Read" = I followed the changed code. Nothing was seen on a phone except the owner's own report (T-4).

## Audit findings

| ID | Fixed in the code? | How checked |
|---|---|---|
| IR-07 pace table finish | Yes | Read |
| IR-09 run notification | **Partly. See T-4** | Read, owner's phone |
| IR-10 sharing after Stop | Yes | Read |
| IR-11 / FA-04 street first, own position | Yes. No written coordinates left in the app | Read, searched |
| IR-12 / FA-08 notices per account | Yes | Read |
| IR-13 old positions | Yes. Real distance still needs C3 | Read |
| FA-01 pain pauses plans | **Yes for every plan. Library sessions still start: BR-1** | Read |
| FA-02 recovery walk says run | Yes. 190 recovery walks played through, 0 with a run cue | Ran |
| FA-03 plan minutes | Yes. 6,000 plans, 100,800 weeks: 0 over the allowed minutes, 0 with a wrong total, 0 with extra running days | Ran |
| FA-05 stop is retried | Yes | Read |
| FA-06 names before sharing | Yes | Read |
| FA-07 Terms and Privacy versions | Yes, checked by the server | Read |
| FA-09 shared phone | Yes | Read |
| FA-10 steps off | Yes | Read |
| FA-11 leaving a challenge | Yes | Read |
| FA-12 shared files deleted | Yes. No other place in the app shares a file directly | Read, searched |
| FA-13 file deletion | Yes | Read |
| FA-14 race contact | Yes | Read |
| FA-15 save cut short | Yes. Cut at every step, 480 cases: 0 lost, 0 mixed | Ran |
| FA-16 privacy draft | Yes, in the drafts. Waits for the lawyer | Read |
| FA-17 weight | Yes | Read |
| FA-21 usage counts | Counts part: yes. The rest still needs evidence | Read |
| FA-18, FA-20, FA-22 | **Not fixed, by decision:** after the pilot, or before iPhone | |
| FA-19 | Intentional, no change | |

"Fixed in the code" is not "closed". The author of a fix cannot close it: an independent retest and the phone tests come after the build.

## Open

| ID | Level | What | Needed |
|---|---|---|---|
| **T-4** | High | Owner, Redmi, build 10, 12:46 to 12:49 TT: he cleared all apps during a walk. The run card left the lock screen and did not return when he opened RunLime and locked again. The Emergency card stayed | See message 2026-12-23-05 |
| **T-5** | High | Same walk, finished 13:00 TT: the summary shows Total time 40:59 for about 65 minutes. About 24 minutes had no positions, and the app never said so. Not changed in build 11 code | See message 2026-12-23-05, item 1.4 |
| **BR-1** | Medium | After "Pain or unwell", Workout library sessions still start, with no pause notice. Seen in `library.tsx`, which never checks `painPaused` | Same pause and Resume as elsewhere |
| **BR-2** | Low | A new emergency link started within 24 hours of one that ended by itself: the phone forgets the old one, so "Remove it now" is gone while its last street stays readable | Delete the old one when a new one starts |
| **EM-1** | Gate | Run 51365934947 failed (Android 14, 16 and 11): library circuit, event plan, 30-day view | Green run |
| **EM-2** | Gate | Run 51372469522 (emergency link, one-tap Emergency) failed: 14 checks on Android 14 and 16, among them the sharing notifications | Each explained, then a green run |

**EM-1, likely cause (Medium):** the test reports pain earlier and never taps Resume, so the event plan and the 30-day view are now correctly paused. That is FA-01 working. The library circuit failure is separate and unexplained.

## Other checks

| Check | Result |
|---|---|
| App tests, run by me at 198af66 | 747 of 747 |
| Shared tests, run by me | 485 of 485 |
| CI on ea919ad, with database tests | Passed (51370433977) |
| Seven migrations | Read. No fault found. They do not delete runs or accounts. The new hourly job deletes race contacts 2 days after a race, as decided |
| Emergency link | Read. Only a hash is stored, the secret is not sent to the website, wrong and stopped links look the same, only the owner can write. No fault found except BR-2 |
| Legal pack 0610a83 | Passed. Given to the owner to send |

## Not checked

The emergency link on a real phone, a real follower, account switching on a phone, iPhone, hosted settings.

## Second review, first part (e1b12d8, 23 Dec 13:55 TT)

T-4, T-5, BR-1 and BR-2 are sound in the code. App tests 765 of 765 and shared tests 486 of 486, run by me. CI on 5167046 passed. Emergency emulator on Android 14 (ee288ae): 51 pass, 1 fail, and that one is a script fault. The sharing notification checks passed there. **Still HOLD:** BR-3 (missing database test 071), EM-3 (script), and the T-4 emulator runs. T-4 on HyperOS can only be proved on the owner's phone.

## Second review, second part (bbcb1e9, 23 Dec 16:30 TT)

BR-3 and BR-4 closed in the code; test 071 exists and passed in CI at 7ce77b2. HyperOS case passed on Android 14 and 16 (51411382205, as reported by Claude Code). New fault found and fixed there: after a gap, Stop sat half under the Emergency bar. App tests 765 of 765, shared 486 of 486, run by me. **Still HOLD:** CI on bbcb1e9 is red (one app test, probably timing) and three emulator runs are not finished. Message 2026-12-23-07.

## Thorough review of the fixes (bbcb1e9, 23 Dec, asked for by the owner at 16:29 TT)

Read whole: the patched Android service and consumer, the run recorder, every app and database change since ee288ae.

| Fix | Result | How checked |
|---|---|---|
| T-4 run card and recording come back | Sound. New side effect: **BR-5** | Read; emulator result as reported |
| T-5 real total, missing time said | Sound. Two small gaps: **BR-6** | Ran: 14 made and 19,975 random outings |
| BR-1 pain pause, BR-4 reason beside the button | Sound. Every place that starts a guided session is held | Read all callers |
| BR-2 new link closes the old one | Sound | Read, functions compared |
| BR-3 test 071 | There, passed in CI at 7ce77b2 | Read |
| Database functions | `upsert_run` and `open_emergency_link` differ from the old versions only in the intended lines | Compared by script |
| Stop in reach after a gap | Sound | Read |

**HOLD:** BR-5 (High), BR-6, BR-7 (Low), CI red, emulators running. Message 2026-12-23-07.

## Release candidate 4 (24 Dec, 02:25 TT)

MAIN REVIEWER: PASS 40c494d4dc6c4f11adf789e860cffff941aee632

Scope: `bbcb1e9..40c494d`. BR-5, BR-6, BR-7, the T-4 wording and service fixes, the independent review 2026-12-23-04 points.

| Checked | Result |
|---|---|
| CI and seven emulator runs on this commit | All green; four restart and emergency logs read, no FAIL lines |
| Old app with the new checks (51435612868) | Red, as it must be |
| App tests, run by me | 780 of 780 |
| Shared tests, run by me | 487 of 487 |
| 20,000 made outings, four modes each | No negative times, no second counted as both moving and missing |
| Database rehearsal (51475212583) and first real backup (51474664758) | Passed |
| `main` (baac025) is an ancestor; legal drafts branch | Yes; not included |

Confidence in the pass: 0.85. Not proved, for the phone walk: the Emergency card through real deep sleep on HyperOS, real network changes, battery. iPhone not tested.

Not blocking, after build 11:
1. A race running past midnight: an unlinked run loses the race's tent and contact on the Emergency screen from 00:00 (`my_race_day` compares calendar days). Emergency numbers and the place are unaffected. Needs a migration. No pilot race falls before that fix can be made.
2. `apps/mobile/src/lib/tracker.ts` `restoreRecordingCard` (line 211) starts the service without checking `askedAt`, so "Show it again" on a run waiting for its answer would resume recording. It takes the runner's own tap; tidy later.

Merge, deploy and build still rest on the owner's conditions: fresh real backup with restore test just before the merge, `main` moved to exactly this commit, one Android build.
