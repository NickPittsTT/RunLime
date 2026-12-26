# Owner queue: items held for the Phase 7 (build 10) testing round

NOT instructions for Claude Code yet. The Main Reviewer collects these and sends them in one inbox message when the owner says so (after or during build 10 testing).

| # | Date | Item | Source |
|---|---|---|---|
| Q1 | 21 Dec | Run screen map: a clear "you are here" location dot with a faint accuracy ring (none shows today); follow-me on by default (centred, street-level zoom while moving); recentre button after the person drags or pinches away; free pinch zoom pauses follow-me until recentre. Also on the live-sharing viewer map. | Owner on a walk, build 9 screenshot |
| Q2 | 21 Dec | Lock screen: during a walk on build 9 (Redmi, HyperOS 3.0) with MapMyRun also recording, RunLime's run notification did not show on the lock screen (MapMyRun's cards did). Lock-screen stats passed on build 8. Test with and without another tracking app; consider Android's live progress-style notification; confirm recording continues. Independent reviewer also asked to look. | Owner on a walk, build 9 screenshot |

## Added 22 Dec 2026 (owner asked for these to follow the build 10 test)

Q1 is built and is in build 10 (C-88). Q2 is IR-09 below. Assessment: `docs/independent-review/responses/2026-12-22-01-claude-01.md` on `review/independent-inbox`.

| # | Item | Priority |
|---|---|---|
| Q2 / IR-09 | Run notification: detect when the card is missing, recover or warn; refresh on pause and resume; assess Expo change 52051. Checklist A3 and C1 give the Redmi evidence | High |
| Q3 / IR-10 | Stop sharing must stay stopped, even when the close request fails | High (privacy) |
| Q4 / IR-11 | **Address first (owner, 22 Dec 06:29 TT):** coordinates are not used by people or dispatchers in Trinidad, so the street or address leads everywhere: Emergency screen, lock-screen sheet, and the message to emergency contacts. It must match the current position. Design still under discussion with the owner | **Highest (safety)** |
| Q5 / IR-12 | Activity and pilot notices tracked per account and version | Medium, before outside testers |
| Q6 / IR-13 | A batch of old positions must not add distance or route before Start | Medium |
| Q7 / IR-07 | Pace calculator finish row and total agree for tiny fractions | Low |
| Q8 | Steps: a reading that finishes during opt-out must not be saved (check and test) | To check |
| Q9 | Emulator: nothing to fix. Run 50968873617 passed 81 of 81 on Android 14 and 16. "Continue recording" after a force stop is untested there; owner checks it (D4) | Info |
| Q10 | SIGNING-KEY-PLAN step 11 (old public key, old Google client) once build 10 passes, before outside testers | Required |
| Q11 | The saved emergency contact is not used on the Emergency screen: "Send my location by message" opens the general share window, so the person must find the contact. Under discussion | High (safety) |

### Q4 and Q11 design notes (emergency location; not an instruction yet)

- Owner decided 22 Dec 06:37 TT: emergency-only link that opens without RunLime; lasts 6 hours or until the user stops it.
- Address first everywhere; coordinates only inside the map link; an old address is labelled with its age; no address means "say the street, junction or landmark".
- "Tell [name] where I am" opens WhatsApp or SMS to the saved contact with the address and link already typed.
- To design: sharing must work without a run and must not end when a run is stopped (today it belongs to a run and stops at 240 minutes); hard-to-guess link, not indexed, dead after stop or expiry; last position and its time stay visible if the phone dies; battery use over 6 hours; visible "you are sharing" notice; IR-10 fixed first; privacy draft and lawyer question.
- To confirm: up to three contacts; the person presses send.
- Owner decided 22 Dec 06:38 TT: after 3 hours a notification asks "Still need to share your location?".
- Proposed by the planning assistant, not yet confirmed: no answer never stops sharing (the person may be unable to answer); "Yes" restarts the 6 hours; "I'm safe, stop" ends it and offers a message to the contacts; a second reminder shortly before the end; after the end, contacts still see the last known street and time for 24 hours unless the person stopped it.
- **Q12, driving (owner asked 22 Dec 08:33 TT; not decided).** The recorder has no car detection. It only drops single jumps above 43 km/h. Simulated by the Main Reviewer on `summarise` at 48603b9, 5 m accuracy: steady 30 km/h, 5.00 km driven, 4.98 km counted; 80 km/h for 5 minutes then a stop, 6.67 km driven, 6.62 km counted once the car stopped (one straight line); 80 km/h without a stop, nothing counted. The server keeps a run off the boards when its average or any full km is faster than 2:35 per km, so most of these would be rejected there. A 30-minute walk plus 0.8 km by car passes, and so does a slow crawl. Personal totals still count it and the runner is told nothing. Idea: GPS speed with no steps, ask "Were you in a vehicle?", and offer to cut that part.
- **Q13, steps are hard to find (owner asked twice, 22 Dec 10:14 and 10:16 TT; not decided).** Today: Home > Training > Daily steps and goal. The lock screen shows only the run card (time, distance, pace), never steps. Options put to the owner: steps on the Home screen; steps on the run card; an all-day lock-screen steps card, off by default.

**FEATURE FREEZE, owner, 22 Dec 17:55 TT.** Build 11 = Q2 to Q8, Q10 and Q11, with the emergency link. Q12, Q13, emergency detection and watch apps wait until after the pilot starts. New ideas go to a post-pilot list.

## Added 22 Dec 2026, 21:34 TT: final audit FA-01 to FA-22 (after the build 10 test)

Assessment and order: [PHASE7-FINAL-AUDIT-RESPONSE.md](reviews/PHASE7-FINAL-AUDIT-RESPONSE.md). Corrections only; the feature freeze stands; legal text stays draft.

- **Group A, before anyone else installs:** FA-01, 02, 04 (Q4), 05 (Q3), 06, 07, 08 (Q5), 09, 10 (Q8), 11, 12, 14, 15 (interrupted save), 16 (draft text).
- **Group B, before the wider pilot:** FA-03, 13, 15 (size), 17, 21.
- **Group C, before public launch or iOS:** FA-18, 19, 20, 22.
- **Owner decided, 22 Dec 21:43 TT:** the emergency link stays in build 11. Build it only after FA-04, FA-05 and FA-06 are fixed and tested.

## After the pilot starts (new ideas held by the feature freeze)

- **Q14 (owner, 23 Dec 08:58 TT, while testing build 10):** he likes Coach. The Workout library is one long list and is hard to scroll. Make each group (Walks, Runs, Strength circuits, Mobility and so on) fold open and closed, one at a time, like the app menu already does. Layout only, no change to content. He also could not find strength training: Coach > Workout library > Strength circuits. The Main Reviewer suggested holding it under the freeze; the owner may make an exception.
- **Q15 (owner, 23 Dec 10:13 TT, menu screenshot):** Followers is hard to find. His idea: a "Social" drop-down right under Coach, holding race photos, followers and following. Today Followers sits inside the Community group and Race photos is a top-level row. Layout only. Do together with Q14.
- **Owner decided, 23 Dec 10:15 TT:** Q14 and Q15 go into build 11 as the only exception to the freeze.

## Q16 (after the pilot): export a run for a spreadsheet

Owner, 23 Dec 14:08 TT: exporting GPX was hard, could it be Excel. Not in build 11 (feature freeze). GPX stays, because other running apps read it. Idea: a CSV beside it, which Excel opens. If the difficulty turns out to be a fault in the export itself, that part is a bug and comes sooner.

## Q12, real result (owner's C6 test, build 10, 23 Dec 13:24 to 13:36 TT)

Counted 6.95 km in 12 min 46 s, about 1:50 per km, as a normal outing, with no question. 5.3 km of it is three straight lines (44, 166 and 234 s) where the car was faster than 43 km/h: positions are dropped until the average falls to that limit, then the whole stretch is added. This matches the simulation. The boards are safe (the server refuses under 2:35 per km); personal totals and Coach are not. Not a build 11 fault: known limit. Recommended first on the after-pilot list. No location is stored here.

## Q17 to Q19 (owner, 24 Dec 03:15 and 03:16 TT, while testing build 11; not decided, feature freeze applies)

- **Q17, Workout library without a plan.** Confirmed in code at 40c494d: until the Coach set-up is answered, `coach.tsx` shows only the set-up form; the links to the Workout library, Plans and Train for an event appear after it. First 5K and the guided workouts under Training work without a plan. Idea: a first Coach screen with "Build me a plan" and "Choose my own workout". The caveat and the pain rule must still apply. Layout change in the app, so it needs a new APK.
- **Q18, walk and run for beginners.** Already there: Coach walk-run stages 1 to 9 (from run 1 min, walk 2 min), beginner race plans, First 5K (starts at run 1 min, walk 90 s) and the library's "Walk and short jog". The gap: the other library runs are not filtered by ability. "Easy run" level 1 is 10 minutes of continuous jogging between two 5-minute walks, with only a sentence that walk breaks are fine. Idea: put "Walk and short jog" first under Runs, label it for beginners, and mark the continuous ones. Any new run/walk timings go to the trainer review.
- **Q19, app language switch.** No translation support exists in the app or website today. Every screen, notice, spoken cue, workout, server message and legal text is English. Safety, emergency, health and legal wording needs a human translator. After the pilot; suggested first language: Spanish.
- **Q19, owner decided 24 Dec 03:20 TT:** Spanish is the first extra language, and it is important to him because of the large Venezuelan community in Trinidad and Tobago. Timing not decided by him. Main Reviewer's proposal: first feature after the pilot, before public launch; order: emergency and safety screens, sign-up and legal, races and runs, then Coach and voice cues; Venezuelan Spanish speaker checks the emergency and health wording, the lawyer the legal text.
- **Q19, pilot (owner's idea, 24 Dec 03:22 TT; not decided):** include a few Spanish speakers in the pilot to see whether they understand the app. Main Reviewer: yes, two or three of the ten or so. Condition: nobody joins without understanding the pilot notice, privacy, health questions and emergency screen. So either they read English well enough for those, or they first get a checked Spanish version of those texts as a document. The full language switch stays after the pilot; their notes on unclear words become its starting list.
- **Q17, owner's design, 24 Dec 06:32 TT:** Coach becomes a folding group in the side menu, like Social. Inside: Coach building your exercise plan, and the existing Coach destinations (Workout library, Plans, Train for an event). Everything else stays the same. For build 12, with the labels of Q18 (his yes on Q18 not explicit). Main Reviewer's condition: someone who opens the library or a plan directly must first have accepted the Coach caveat, because today that comes with the set-up.

## Q20 (owner, 24 Dec 06:32 TT): the daily step total looks wrong

| Day | RunLime (from Health Connect) | Map Runner |
|---|---|---|
| 23 Dec | 9,782 | 7,961 (RunLime 1,821 or 23% higher) |
| 24 Dec, 06:30 | 62 | 43 |

- Code read at 40c494d: `RunLimeHealthModule.kt` `steps` asks Health Connect for one total per Trinidad and Tobago day and shows it unchanged. RunLime adds nothing itself. The day limits are right.
- Not known which number is right. Possible causes: Health Connect merges several step sources (on Android 14 and up it can also count steps itself once an app may read them), or Map Runner missed steps while HyperOS had it closed.
- Next: owner looks at the sources and total in Health Connect for 23 Dec, then does a counted 200-step walk. Severity: Medium (personal only; not on boards, badges or runs), to settle before the pilot. Likely fix if sources are merged: show the source and let the person choose one.

## Build 11, owner's walk of 24 Dec (13:16 to 14:37 TT)

| Step | Result | Evidence |
|---|---|---|
| A1 | Pass | Owner |
| A2 | Open | No Autostart under Apps › RunLime on his phone. Xiaomi's own help puts it under Settings › Apps › Permissions › Background autostart. `STOPPED_HELP` in `apps/mobile/src/lib/stepSensor.ts` gives the old path: wording fix for build 12 |
| C1 | Pass | Owner, and the GPX: no recording gap over 30 s in 81 minutes (one line break, at his 5 s pause). Yesterday about 24 minutes were lost |
| C2 | Pass on the data (owner has not ticked it) | Total time 1:21:02, Map Runner 1:20:54 |
| C3 | Open | 3.06 km against 2.08 miles (3.35 km): RunLime 8.6% lower. Not a fair C3: apps cleared, and about 31 minutes with hardly any movement. GPX length 3.07 km agrees with the app |
| C4, C6, D1, D2, D3 | Pass | Owner |
| C7 | Half | Owner ticked it, but the walk has only one pause, of 5 s, so "Show it again" while paused may not have been done, or was done on another walk |

- **Q21, to check:** in his screenshot of the saved walk the map shows an area without the route line. Either the map was dragged while scrolling the page, or it did not open on the route. Owner to look at the same walk in Run history. No coordinates are kept here.
- Auto-pause was off, so Moving time (1:20:57) includes the standing time.
- **Q22, Plans screen folds (owner, 24 Dec 17:23 TT).** `plans.tsx` shows the groups (Goals, then each race distance) as chips with one long list. He wants drop-downs like the Workout library. Main Reviewer: build 12, small, reuse `FoldHeader`; all closed at first, one open at a time.
- **Q23, the owner's own voice (owner, 24 Dec 17:23 TT; not decided).** Today every spoken line is the phone's own text-to-speech (`expo-speech` in `voiceCoach.ts`, `Journey.tsx`, `session-timer.tsx`); it is free, works offline and says changing numbers. Options: (A) he records the fixed coach and workout lines, the phone's voice keeps the numbers; (B) a cloned voice for all lines, needs a paid service. Main Reviewer: A, after the pilot and after the lines are final. No voice sample goes in the public repository. Voice files in an app can be copied and cloned, so he should accept that first.
- **Q24, more drop-downs (owner, 24 Dec 17:23 TT; not decided).** Screens read at 40c494d. Proposed, all with `FoldHeader`:

| Screen | Fold | When |
|---|---|---|
| Training and insights (`training.tsx`) | Guided workouts; First 5K | Build 12 |
| Daily steps (`steps.tsx`) | History (up to 30 rows); today and the goal stay open | Build 12 |
| Settings (`settings.tsx`) | Account, Notifications, Your data, Help | After pilot feedback |
| Profile (`profile.tsx`) | Nine links under the badges, most of them also in Settings; better removed than folded | After pilot feedback |
| Race page (`RaceDetailView.tsx`) | Flyer and photos, Sponsors | After pilot feedback |

  Never folded: Emergency and emergency contacts, pain or unwell, the run screen, check-in, race cancelled or postponed notices, the weekly check-in, safety and sharing notices.

## Build 12 list (owner agreed 24 Dec 17:25 TT; closed except for faults his build 11 tests find)

1. "Show it again" fix (independent review 2026-12-24-01, finding 2).
2. Coach as a folding menu group (Q17), with the Coach caveat first for anyone going straight to the library or a plan.
3. Beginner labels in the library: "Walk and short jog" first, continuous runs marked (Q18).
4. Plans folds (Q22).
5. Training and insights folds; Daily steps history folds (Q24).
6. Autostart help text: the right Xiaomi path (A2).

Waiting on his tests: C3 distance, Q20 step totals, Q21 map on the saved walk. One message for Claude Code goes out only when the build 11 tests are done.

## Q25 (owner, G3 note, 24 Dec 17:44 TT): signing out clears the Coach plan

- Works as designed: Coach answers, weights and progress are kept on the phone only and `accountData.ts` clears them on sign-out (rule in 2026-12-21-06 §4). The owner finds that counter-productive, and the app gives no warning first.
- Main Reviewer's proposal, build 12: ask on sign-out, "Keep my Coach plan on this phone" or "Remove it". Kept data stays encrypted and tied to that account (`coach.v1.<user>`), so another account never sees it. Account deletion still removes everything. Race plans the same. A fault or an expired sign-in must never remove or show it wrongly.
- Changes the privacy text (`docs/legal/drafts/phase-7/PRIVACY.md` "Your control"), which the lawyer is reading.
- Keeping it on RunLime's server, so it also survives a new phone, would mean storing health data: after the pilot, with the lawyer.
- Not decided.

## Build 11 checklist, final reading (25 Dec, 06:40 TT): 28 good, 2 not good

| Step | Owner's note | Main Reviewer's reading |
|---|---|---|
| **F1** notices after check-in only | "No notification neither on my lock screen nor in app" (24 Dec 22:13 TT) | Open, key step. F2 (Going) is good, so notices reach the phone. Nothing in the app either means no notice was made for him. Most likely he was not checked in: check-in opens 60 minutes before the start, closes 3 hours after it and needs GPS near the start. Not proven. pgTAP 030 covers the case and passes |
| F1, correction 25 Dec 07:06 TT | Owner misread the step: he flagged it because no notice came when the race was created | F1 is **not tested**, not failed |
| **G1** link lasts 6 hours | "This would require constant movement for at least 3 hours" | Not tested. A misunderstanding: the link needs no run and no movement (`emergencyLink.ts`). My step text did not say so |

- C3 marked good; no figures sent. Steps (Q20) and the map (Q21): no answer yet.
- His G1 screenshot is of a run, 1:10:19, auto-paused, "No position for 27 min". Not explained; ask whether it was C8 or D8, indoors.

## Q26 (owner, 24 Dec 22:20 TT): live sharing like Instagram or TikTok

He expected one tap that shows him live to everyone who follows him, not a choice of people. Today: approved followers he picks, at most 5. Main Reviewer: a "Go live" to all approved followers is possible after the pilot; never public, because it shows where a person is right now. Not decided.

## Q27 (owner, 25 Dec 07:10 TT): new-race alerts on by default

He saw Smart race alerts, believed he had turned it on, and found it off. On the screen a switch only counts after **Save alerts**, so leaving the page loses it. He wants the New races alert on by default. Main Reviewer agrees, for the areas and distances chosen at sign-up, with a clear off switch; registration deadlines to be asked. Each switch should save at once, and the setting belongs in Notification settings. Under discussion. Nothing sent to Claude Code.
- **Q27, 25 Dec 07:22 TT:** retest with the setting on: the new-race alert came (floating, unlocked phone, bell). Independent message 2026-12-25-01 records the owner's choice as **all new races by default**, with All / Only matching my preferences / Off. **Confirmed by the owner to the Main Reviewer, 25 Dec 07:23 TT.** Open: existing accounts, deadlines default, bulk grouping (advice: after the pilot).

## Independent review 2026-12-25-01 (notices), Main Reviewer's reading

Accepted: IR-N01 (second postponement tells a check-in-only runner nothing; reproduced), IR-N02 (deleting the inbox notice stops later "cancelled" and "back on"; reproduced), IR-N04, IR-N05, IR-N06, IR-N07; IR-N03 in part; IR-N08 text only. N01, N02 and N05 before the pilot; server side, no APK. Reply: `docs/independent-review/responses/2026-12-25-01-claude-01.md` on `review/independent-inbox`. Under discussion with the owner; nothing sent to Claude Code.
- **Q27, owner's answers 25 Dec 07:26 TT:** existing accounts: switch new-race alerts on once for everyone. Registration deadline reminders: on by default too. Several races published together: one notice for each race, not grouped (this replaces the grouped alert in independent message 2026-12-25-01). Look at grouping again only if people find it too much.
- **Q26, owner's meaning, 25 Dec 07:33 TT (replaces both readings above):** "Go live" means **live video**, as on Facebook or TikTok: selfie camera, switch to the back camera, talking to viewers from a race. Sharing a live **location** is something else and should be for emergency contacts only.
  - Live video: Main Reviewer advises not before the pilot or launch. It needs a paid streaming service, live moderation and reporting, rules for filming other people, and lawyer review; free tiers only today. Cheaper first step to discuss: a "I'm live" link to the person's own Instagram, TikTok or Facebook live, shown to followers or on the race.
  - Location to emergency contacts only: the emergency link already does this without the app. It would mean taking away live location for followers (E1 to E3). To be decided.

## Owner's answers, 25 Dec 07:35 TT, and the build 12 list as it now stands (not closed: F1 is outstanding)

- Q26: live video on hold (cost). The free "I'm live" link waits with it, after the pilot. **Live location for followers comes out in build 12**, also from the Emergency screen; location goes to emergency contacts only, through the emergency link.
- Q25: yes, ask on sign-out whether to keep the Coach plan on this phone.

Build 12, app:
1. "Show it again" fix.
2. Coach as a folding menu group, Coach caveat first.
3. Beginner labels in the library.
4. Drop-downs on Plans, Training and insights, Daily steps history.
5. Autostart help text.
6. New-race alerts: All / Only my preferences / Off, saved at once, in Notification settings and from the calendar; registration deadlines on by default (Q27, IR-N07, IR-N08).
7. Sign-out question for the Coach plan (Q25).
8. Take out live location for followers (Q26).
9. Bell and inbox refresh (IR-N03).

Server, no APK: midnight fix (PASS dc0c0c8, waiting to be merged); IR-N01, IR-N02, IR-N05; IR-N04 report; Q27 defaults and existing accounts.

Lawyer: the privacy text changes in three places (Coach data at sign-out, live location, new-race alerts on by default).

## F1 result (owner, 25 Dec 07:49 TT): half

Notices after check-in only came **in the app** and on the phone once it was in use, but **not on the lock screen**. So the server part of T-1 works on a real phone. Lock screen: open. Phone settings allow it (screenshots 06:53), and the run card does show there. To find out: did the notices reach the phone while locked (time shown on them), and do other apps' notices show on his lock screen?

**F1 lock screen, 25 Dec 07:52 TT:** the phone's main lock-screen setting is right and RunLime is allowed there; a WhatsApp message does show on the locked phone. So the fault is on RunLime's side of the delivery (Main Reviewer had guessed the phone's setting, 0.65; wrong). For Claude Code to find out: whether the notices reach the phone while it is locked or only on unlocking (provider receipts, delivery priority, doze and HyperOS limits, how the notice is shown with the app in the background). F2 was marked good on 24 Dec on a locked phone, so compare the two. To be fixed or explained before the pilot.
- 07:53 TT, owner: on unlocking, the notice was there and floated. A floating banner comes when a notice arrives, so it may have been held until the unlock, or simply come just then (the server sends once a minute). Not decided between RunLime, HyperOS and timing. Suggested a repeat without the laptop: a RunLime chat message to him while the phone is locked and left alone for 3 minutes.
- 08:02 TT, owner repeated it with the phone locked and left alone: **nothing on the lock screen, but the notices do come in.** Not timing. WhatsApp shows on the same lock screen. Item for Claude Code, before the pilot. **F1 result: notices made and delivered, lock screen not good.**

## Agreed for one message to Claude Code (owner, 25 Dec)

**Server, no APK:** (S1) merge and deploy the midnight fix `dc0c0c89bfb7a35140591ea1cdf40e14330f4a0f`; (S2) IR-N01 and IR-N02, one durable record per race and person; (S3) IR-N05; (S4) IR-N04; (S5) Q27: new-race alerts and registration deadlines on by default, also for people without a settings or preferences row, existing accounts switched on once, one notice for each race.

**Build 12, app:** the nine items listed under "Owner's answers, 25 Dec 07:35 TT", and (10) race notices on the locked phone.

Existing accounts and the three choices belong together: "Only my preferences" and "Off" must work on the server before the default changes for everyone.

## Rule from the owner, 25 Dec 08:30 TT: fixes are for every phone, not only his

He noticed fixes aimed at Xiaomi phones. His Redmi is where a fault was seen, not who the fix is for. This corrects items 5 and 10 of the message for build 12, which named his phone.

- Find the cause and fix it the standard Android way first. A step for one maker is an addition, never the fix itself.
- Seen at 9eb2ff2: `XIAOMI_HELP` in `apps/mobile/app/(app)/run.tsx` (lines 429 and 533) is shown on every Android phone; `STOPPED_HELP` in `apps/mobile/src/lib/stepSensor.ts` gives the Xiaomi path to everyone. Proposed: help for the maker of the phone in hand, plain Android wording for all others.
- Item 10 (lock screen): check on plain Android too, and say on which phones it was seen.
- Tested so far: one Redmi and emulators with plain Android. The pilot should have other makes.

## Owner's decisions, 25 Dec 08:36 TT

- **Part B: yes to merge and staging deploy** of `ac3c9c42e801aa07b8882e08fa33b5d66558449c`, after a fresh real backup with restore test. No APK.
- **PB-1: new-race alerts stay free forever.** `smart_alerts` (new races and registration deadline reminders share it) goes on the never-paywalled list, in the database and the app, with a test. With Part C.

## Item 10, answers to Claude Code's three lock-screen questions (already tested on build 11, 25 Dec)

The Part C note says the owner has not yet looked at the switch for "Race updates". He has: screenshots sent 06:53 to 06:55 TT.

| Question | Answer |
|---|---|
| 1. Is there a "Lock screen" switch under Race updates, and is it on? | Yes, and it is **on**. Sound and vibration are on too |
| 2. With it on and the phone locked, does the next race notice show? | **No.** Tested with race notices (07:49 TT), then with a RunLime chat message, phone locked and left alone (08:02 TT): same result. The notices do come in and float after the unlock |
| 3. Does WhatsApp show its message text there, or only that there is a message? | WhatsApp **does show** on the same lock screen. Whether the text shows or only "new message" was not recorded: asked the owner 08:58 TT |

So the switch is not the cause. Build 11 has the switch on and still shows nothing. The cause on that phone is not proven, and marking race news as public is not proven to fix it.

- 11:21 TT, 25 Dec: build 12 has the Main Reviewer's PASS at c5769ec. Item 10 open. Claude Code's phone test (sound while locked, time of arrival) is still to be done on build 11, best before the APK. Follow-ups PC-1 to PC-4 are in PART-C-REVIEW.md.

- 11:55 TT, 25 Dec: build 12 is on HOLD at c5769ec (IR12-01 to IR12-05, see PART-C-REVIEW.md). Menu audit of 2026-12-25-02: not decided; advice is after the pilot, first Past races, Retired shoes and the admin console.

## Build 12, fixes after the two reviews (owner, 25 Dec 11:56 TT)

| ID | What must be true |
|---|---|
| IR12-01 | `checkin_update` is off the public list. Only race postponed, cancelled, back on and new race are public |
| IR12-02 | No guided or Coach workout starts until the pain pause is known; Try again after a failed read. Training, race training and session timer. Ordinary runs stay open |
| IR12-03 | A failed read of notification settings is not taken for defaults; no Save until loaded |
| IR12-04 | Inbox label and Mark all as read use the full unread count. Older pages: later |
| IR12-05 | Sign-out asks first. Cancel or closing the question leaves the recording, its service and the link untouched |
| PC-2 | A failed later check shows on the bell, also when it showed nothing new before |

Not in build 12: the menu ideas of 2026-12-25-02 (after the pilot).

- 13:59 TT, 25 Dec: 27dafc1 is on HOLD. Left for build 12: a saved pain pause ends only by Resume or by deleting the plan (IR12-02), and PC-5. Owner to choose A, B or C for Coach data that cannot be understood.

## Build 12, third round (owner, 25 Dec 14:09 TT)

| ID | What must be true |
|---|---|
| IR12-02 | A saved pain pause ends only by Resume, or by deleting the plan after the warning. No older copy from any screen can wipe it. Enforced in the one place that saves Coach data |
| IR12-02 | A late race answer does nothing after the screen is left or the account has changed |
| PC-5 | Sign-out removes the saved sign-in also when the phone's secure store refuses a read |
| Decision | Coach data that cannot be understood: A, as built |

- 15:23 TT, 25 Dec: 02589e6 is on HOLD. Left for build 12: the pause must not travel with plain saves of Coach data (IR12-02, last part). PC-5 closed. Item 10 open.

## Build 12, fourth round (owner, 25 Dec 15:29 TT)

| What must be true |
|---|
| An ordinary save of Coach data can neither end a pain pause nor bring one back |
| Only a pain answer turns it on; only Resume, or deleting the plan after the warning, ends it |
| Each pain answer is told apart by a number that never goes down, not by the time. Resume ends only the pause that the person saw |
| It stays on the phone and is never sent to the server |
| A pause from build 10 or 11 is kept after the update |
| Random-step test: 0 lost pauses, 0 refused Resumes, 0 resumed pauses that come back |

- 17:20 TT, 25 Dec: build 12 has a PASS from both reviewers at f9bea2f. Next: owner's yes (backup, merge, database deploy), lock-screen phone test on build 11, then the APK. PC-4 (old wording on live sharing in five drafts) before the pilot. Trainer's list: a pain answer counts as "hard" when its week closes after a Resume.

- 26 Dec, 11:05 TT: **NI-1** goes in before the build 12 APK: RL notification icon, choice A, on top of f9bea2f as a commit of its own. Every RunLime notice must use it, on any Android phone. Lock screen: a race notice showed on the owner's locked phone after about 2 minutes locked; the 30-minute test is still to come. Item 10 stays OPEN.

- 26 Dec, 11:21 TT: item 10 moves to build 12: on the owner's phone and on a second Android phone, a race notice and a chat notice after at least 30 minutes locked. The owner installs build 12 first and does the key steps before the second phone gets it.

## Build 12 findings (owner's phone, from 26 Dec 2026)

- **B12-1, Coach extras without a plan (owner, 26 Dec 12:36 TT, with a picture of the bottom of the Coach screen).** He expects these links without answering the set-up questions, in the main menu or else under Training. Read in the code at 96ad6eb: side menu, Coach, does open Workout library, Plans and Train for an event without a plan (Q17). Gaps: the Coach shortcut on Home and "Build my exercise plan" still go straight to the set-up form, which has none of these links; "Milestones, reviews and this month's challenge" is not in the side menu; Training has no link to any of them. Asked him to look in the side menu first. Suggested fix if he agrees: the Coach shortcut opens the same four choices, and Milestones joins the Coach menu group. Needs a new APK. Not decided; nothing sent to Claude Code.
- **B12-1, owner 12:37 TT:** he used the Coach button on Home, not the side menu. Rule from him: **every Home button must work the same as the same item in the side menu.** Compared in the code at 96ad6eb: Coach is the only one that differs (the side menu gives four choices, the button opens the set-up form). Race photos, Training, Shoes, Leaderboards and Profile open the same screens. "New-race alerts" and "Share a race photo" are on Home but have no item of their own in the side menu. Proposed: the Coach button opens the side menu with Coach folded open; Milestones joins that group; New-race alerts joins the Races group. Waits for the end of his tests, one fix list, one APK. Nothing sent to Claude Code.

- **B12-1, owner 12:41 TT: agreed, all five points, and one new build after the fix.** Message for Claude Code given to him (below). Main Reviewer's condition: no APK until his build 12 key steps are done, so that other findings go into the same build.

```
Build 12 is on my phone and I am testing it. First finding, B12-1, agreed with my Main Reviewer.

MY RULE: every button on Home must work the same as the same item in the side menu.

Please fix, on a new branch from main (96ad6eb):

1. COACH ON HOME. The Coach button opens the side menu with the Coach group already folded open, so it is the same list. It must not go straight to the set-up questions. "Build my exercise plan" still opens the questions.

2. MILESTONES. Add "Milestones, reviews and this month's challenge" to the Coach group in the side menu. It must work without a plan. Someone who has not accepted the Coach safety notice sees that notice first, and then goes on to Milestones, the same way as the Workout library. Not "Open Coach first". The same goes for the screens that Milestones links to: no crash and no dead end without a plan.

3. NEW-RACE ALERTS. Add it to the Races group in the side menu. It opens the same screen as the Home button.

4. SEASON BUTTON ON HOME. It opens the season itself, without asking for a plan first. The safety notice comes first if it is not accepted. If I am paused for pain, the pause and Resume Coach show there, and no guided session can start. Use the season card that exists already. If there is a season, it also gets a place in the Coach group, so that my rule holds.

5. "Share a race photo" stays as it is.

KEEP: the pain pause rules, one group open at a time, groups closed when the menu is opened normally, and the guard against a double tap when the menu opens. Everything hides as today when Coach or New-race alerts is switched off. It must fit and scroll on small phones and with large text. This is for every phone, not only mine.

TESTS: every Home button compared with its side menu item, with and without a plan, before and after the safety notice, and while paused for pain. Android 14 and 16 emulator checks with screenshots of the open Coach group and the season screen.

NOTHING ELSE goes in: no new features and no other clean-up. App only, no database change. If you find you need one, stop and ask me.

THEN: give me the exact commit for both reviewers. Do NOT merge and do NOT build an APK yet. I am still testing build 12 and may add findings to the same fix. There will be ONE new APK, after both reviewers pass it and I say yes. Report the commit, the checks and how many Expo builds are left this month.
```

## Check of all agreed redesigns against build 12 (owner asked 26 Dec 12:44 TT)

Read in the code at 96ad6eb; app tests run again there: 907 of 907.

| Agreed | In build 12 |
|---|---|
| Workout library folds (Q14), Social group with photos and followers (Q15) | Yes, since build 11 |
| Coach group in the side menu, safety notice first (Q17) | Side menu yes. Home button, season button and Milestones no: B12-1 |
| Beginner labels in the library (Q18) | Yes |
| Plans (Q22), Training and insights, Daily steps history (Q24) fold | Yes |
| Phone help for each make | Yes |
| New-race alerts: three choices, on by default, always free (Q27, PB-1) | Yes; not in the side menu yet: B12-1 |
| Question about the Coach plan at sign-out (Q25) | Yes |
| No live location for followers in the app (Q26) | Yes. Website page `/live/[id]` and five legal drafts still name it: PC-4, no APK needed as far as known |
| Bell and inbox refresh, "Show it again" fix, RL icon | Yes |

Agreed to wait until after the pilot, so not in build 12 and not in the B12-1 fix: past races, retired shoes, race page photos and sponsors, Help and legal, Advanced stats, Milestones folds, filters, Settings, Profile, club members, admin pages. The owner was asked whether that still stands.

## Build 13 (owner, 26 Dec 12:53 TT): all ten held app folds go in now

He chose all ten, against the Main Reviewer's advice (after the pilot), because build 13 is the build he wants to give to testers. This replaces "after the pilot" for the app screens only; the website stays as it is. Build 13 = B12-1 + the ten folds + any faults from the build 12 tests. The message below replaces the B12-1 message of 12:41 TT.

Main Reviewer's conditions: build 12 key steps go on now; no APK before both reviews and his yes; the PC-4 wording is corrected before testers join.

```
This note REPLACES my earlier B12-1 note. If you have already started on that one, carry on and add Part 2.

I am testing build 12. I agreed the following with my Main Reviewer. It becomes build 13, the build I want to give to testers.

Work on a new branch from main (96ad6eb). Make Part 1 and Part 2 separate commits, so that each can be reviewed by itself.

PART 1: HOME AND THE SIDE MENU (B12-1)

My rule: every button on Home must work the same as the same item in the side menu.

1. COACH ON HOME. The Coach button opens the side menu with the Coach group already folded open. It must not go straight to the set-up questions. "Build my exercise plan" still opens the questions.
2. MILESTONES. Add "Milestones, reviews and this month's challenge" to the Coach group. It must work without a plan. Someone who has not accepted the Coach safety notice sees that notice first and then goes on to Milestones, the same way as the Workout library. Not "Open Coach first". The screens it links to must also work without a plan: no crash and no dead end.
3. NEW-RACE ALERTS. Add it to the Races group in the side menu. Same screen as the Home button.
4. SEASON BUTTON ON HOME. It opens the season itself, without asking for a plan first. The safety notice comes first if it is not accepted. If I am paused for pain, the pause and Resume Coach show there, and no guided session can start. Use the season card that exists already. When there is a season, it also gets a place in the Coach group.
5. "Share a race photo" stays as it is.

PART 2: FOLDING LISTS IN THE APP

I have decided to do these now and not after the pilot. Use the same fold heading as Plans and the Workout library. Layout only: no words, data or rules change unless I say so here.

1. MY RACES. Coming up stays open. Past races folds, with a count. If there is nothing coming up, Past races starts open.
2. SHOES. Current shoes stay open. Retired shoes folds, with a count. If there are only retired shoes, it starts open.
3. RACE PAGE. The first flyer or photo stays visible. Any others fold under "More photos", with a count. Sponsors folds, with a count. Never fold the race status, date, place, check-in, registration, organiser contact, safety or emergency information.
4. HELP AND LEGAL. Contact support and Report a safety concern stay visible. The policies fold together. Follow RunLime folds separately.
5. ADVANCED STATS. The summary at the top and the active weeks stay open. Recent weeks and months, Year in review, Your recorded run paces, and Finish estimates each fold.
6. MILESTONES. This month's challenge, any review that is due and the newest milestone stay open. Older milestones fold, with a count. The switch that turns milestones on or off stays easy to find.
7. RACE FILTERS. Areas folds and shows how many are chosen. All, None, Clear and choosing several still work, and choices are never lost when it closes. Distances and More stay open.
8. SETTINGS. Group into Account, Your data, and Help. These stay visible and are never folded: Notification settings, Emergency contacts, Manage or cancel subscription, Report a safety concern, Delete account, and the pilot survey when it is open.
9. PROFILE. Remove the links that are also in Settings and put one Settings link in their place. Keep Followers and following, Edit profile and privacy, and Sign out. Before you remove a link, check that it really is in Settings.
10. CLUB PAGE. Members folds, with a count. Requests to join and the leader's actions stay visible.

FOR ALL FOLDS: a heading never shows when it has nothing in it. The count is right while it is closed. The heading you open stays in view. What someone has typed or chosen is kept when a fold closes. An error inside a closed fold opens it. Links and notices that lead to something inside a fold still land on it. It works with TalkBack, large text, small phones, and light and dark. This is for every phone, not only mine.

NEVER FOLD: Emergency, the pain pause, check-in, notices that a race is postponed, cancelled or back on, and the run screen.

KEEP: the pain pause rules, side menu groups closed when the menu is opened normally with one open at a time, the guard against a double tap when the menu opens, and everything hidden as today when a feature is switched off.

NOT IN THIS BUILD: the website and admin pages stay as they are. No other new features or clean-up. No database change. If you find you need one, stop and ask me.

TESTS: every Home button against its side menu item, with and without a plan, before and after the safety notice, and while paused for pain. Every fold with nothing, one item and many items. Android 14 and 16 emulator checks, with screenshots of each changed screen closed and open, one set in large text.

THEN: give me the exact commit for both reviewers, the checks and the number of Expo builds left this month. Do NOT merge and do NOT build an APK yet. I am still testing build 12 and may add faults to this same fix. There will be ONE APK, build 13, after both reviewers pass it and I say yes.
```

- **Race preparation screen (owner asked 26 Dec 13:20 TT whether it uses today's date; picture from build 12).** Yes, read in `race-training.tsx` and `plans.ts` at 96ad6eb: today's date in Trinidad and Tobago is taken from the phone when Create is pressed, the race date comes from the race, and the plan is counted back from race day. Under 21 days it is a short "race-ready" plan. The start date is saved with the plan and does not move; today's date is read again when the screen draws, for the current week and the Start link. Small display points seen, not faults in the plan: the 2, 3, 4, 5 buttons have no visible heading (they are runs per week; only screen readers get the label), and the date reads 2027-01-11. Offered to the owner for build 13; not decided, nothing sent to Claude Code.
- **B12-2, a race plan made from the race page does not follow a postponed race (owner, 26 Dec 13:22 TT; fault, Medium).** Read in the code at 96ad6eb; not run on a phone. The app has two race plan makers:

| | Race page, "Training plan and race pace" (`race-training.tsx`) | Coach, Train for an event (`event-plan.tsx`) |
|---|---|---|
| Race postponed to a new date | The link goes from the race page and the screen says "Race unavailable". The plan is stored under the old date, so it is not found under the new one either | Re-dated around the new date, weeks done carried over, with a message (`applyRaceChange`; covered by tests) |
| Postponed without a date, or cancelled | Same; the saved plan can no longer be opened or removed | Paused, and it goes on when the race is back on |
| Side effect | `raceTakesPriority` keeps the Coach goal plan aside until the OLD race date has passed | None |

  Choices given to the owner: (A) one plan maker: the race page opens Train for an event with that race already chosen, and the pace splits stay; (B) teach the old one to follow the race; (C) leave it. Main Reviewer: A, in build 13. Costs of A: at least 3 days a week instead of 2; plans made with the old screen need a way out. Not decided, nothing sent to Claude Code.
  - **Owner's rule, 13:26 TT:** a race plan is always based on the race date in the race calendar and adjusts to it. It ends on race day, or when the race is cancelled.
  - Read as choice A (one plan maker, Train for an event). What that one does today differs in three places: a cancelled race **pauses** the plan; after race day it adds easy recovery days (4 for a 5K, up to 14 for a marathon); and it looks at the race calendar only when the plan screen is opened. Proposed: cancelled ends the plan and the ordinary Coach plan goes on; recovery days stay, shown as after the race and not as part of the plan; the race date is also checked when RunLime opens. Postponed without a date: waits. Waiting for his yes; nothing sent to Claude Code.
  - **Owner chose A, 13:28 TT:** the training plan ends on race day; the easy days stay, shown separately as "After your race". Message for Claude Code given to him, as Part 3 of build 13:

```
ADDITION to build 13. Everything in my build 13 note stays. Add this as PART 3, as its own commit on the same branch (claude/home-menu). Agreed with my Main Reviewer as B12-2.

WHAT IS WRONG: a race plan made from the race page ("Training plan and race pace", race-training.tsx) does not follow the race. When a race is postponed or cancelled, the link goes away, the screen says "Race unavailable", and the saved plan can't be opened or removed. It also keeps the ordinary Coach plan on hold until the OLD race date has passed (raceTakesPriority).

MY RULE: a race plan is always based on the race date in the race calendar and adjusts to it. The plan ends on race day, or when the race is cancelled.

1. ONE PLAN MAKER. "Training plan" on the race page opens Train for an event with that race already chosen. If the race has more than one distance, the person picks. If they already have a plan for this race, it opens that plan. If they have a plan for another race, ask before replacing it. The Coach safety notice comes first if it is not accepted. The old plan maker goes. Race pace and splits stay on the race page.

2. RACE MOVES, later or earlier. The plan is rebuilt around the new date, the weeks already done are kept, and the person is told once. This must also work from the race page of a postponed race that has a new date.

3. POSTPONED WITH NO NEW DATE. The plan waits, and goes on when there is a date.

4. CANCELLED. The plan ends, it does not pause. The person is told once, the sessions they did stay in their history, and the ordinary Coach plan goes on. If the race comes back later, they can make a new plan from the race page.

5. RACE DAY. The training plan ends with race day. The easy recovery days stay, shown separately as "After your race" and not as part of the training plan. After them, "What's next?" as today.

6. CHECK THE RACE DATE when RunLime opens or comes back to the front, not only when the plan screen is opened. With no connection, or when the race can't be read, change nothing and try again later. Never end a plan because of a failed read. Coach data stays on the phone.

7. PLANS ALREADY MADE WITH THE OLD SCREEN. They must not be stuck and must not hold back the ordinary Coach plan after the update. Tell the person once, and let them move the plan to Train for an event or remove it. Saved runs are never touched.

8. DATES IN WORDS. In race plans and their messages, write 11 January 2027 and not 2027-01-11.

KEEP: the pain pause through every change of date, cancellation and update. No guided session starts while it is on. Do not change training amounts, timings or the plan rules. Do not change what is free or Premium: if the move changes that for anyone, stop and ask me.

TESTS: later, earlier, no date, no date and then a date, cancelled, cancelled and then back on, race day, the day after, a race moved to less than 3 weeks away, no connection, sign-out and another account, paused for pain in each case, an old plan from build 12, and a race with several distances. Include midnight in Trinidad and Tobago. Add one emulator check: make a plan from the race page, postpone the race on staging, open RunLime, and see the new date.

No database change. If you find you need one, stop and ask me. As before: do NOT merge and do NOT build an APK. Give me ONE final commit with all three parts for both reviewers, and list anything from this note that you did differently.
```

- **B12-3, opening RunLime with no connection (found by Claude Code on the emulators, 26 Dec; High).** A signed-in person who opens RunLime from closed with no connection gets "Finish setting up" with the date of birth question, not the app. Confirmed by the Main Reviewer in the code of 96ad6eb: `loadProfile` in `session.tsx` treats a failed read as "no profile yet". While that screen is up, Start run, a walk that is still being recorded, and the Emergency screen inside RunLime can't be reached. Older than build 12. Main Reviewer: into build 13, before any tester. Idea: keep the person's own profile on the phone for this account and open with it; the set-up screen only when the server has answered that there is no profile; otherwise a clear "no connection" with Try again. The 18+ checks stay. Waiting for the owner's yes; nothing sent to Claude Code.
