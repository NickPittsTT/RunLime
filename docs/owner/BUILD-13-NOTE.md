# Build 13: the owner's notes in full (26 December 2026)

For Claude Code, when the owner says so in its chat. First the note of 12:53 TT (Parts 1 and 2), then the addition of 13:28 TT (Part 3). Both reached Claude Code cut off. The two answers that the owner gave Claude Code directly on 26 Dec (minutes go on from where the person is; the Coach plan goes on while a race has no date) also hold.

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

## Added 14:21 TT: a race plan after a long wait

```
Your question on build 13, a race plan after a long wait: my answer is A.

If someone has had 14 days or more with little or no training when the race plan starts again, ask the level question again first, the same way and with the same limits as the ordinary Coach plan does after 14 days off. The race plan is then built from that answer up to the race date. Sessions they did with the ordinary Coach plan while waiting count as training, so someone who kept training is not asked and goes on from where they are.

The pain pause stays on until Resume. Nothing guided starts until the question is answered. Add tests for 13 days, 14 days, someone who kept training, and someone paused for pain.

This goes into Part 3, in the same final commit. Still no merge and no APK.
```

## Added 14:50 TT: Part 4, opening RunLime with no connection (B12-3)

```
B12-3, opening RunLime with no connection: yes, fix it in build 13. My Main Reviewer has confirmed it in the code. Add it as PART 4, its own commit, on claude/home-menu.

MY RULE: someone who is signed in and has finished setting up can always open RunLime, with or without a connection.

1. Keep the person's own profile on the phone, encrypted, for this account only. With no connection, open the app with it. When the connection comes back, load the newest profile by itself, without a restart.
2. "Finish setting up" shows only when the server has answered that this account has no profile. A failed read, a timeout or a server error is never taken for "no profile".
3. If there is nothing kept on the phone yet and the read fails, show a clear screen: RunLime can't be reached, Try again, and the emergency numbers 811, 999 and 990. Not the date of birth question.
4. With no connection these must work after opening from closed: Start run, a run or walk that is still recording, saving it, the Emergency screen, and the Coach plan. The pain pause rules stay.
5. A sign-in that has expired while there is no connection does not sign the person out or show another account's data.
6. The kept profile goes at sign-out and account deletion, also after a failed removal, and another account never sees it.
7. The 18+ checks stay exactly as they are. An account without a profile can't get into the app this way. If the server says the account is gone or blocked, that answer wins as soon as there is a connection.

For the update from build 12: the first opening after the update may need a connection once. If so, use the screen in point 3.

TESTS: closed and opened with no connection, very slow connection, server error, connection back while open, expired sign-in, two accounts, sign-out, deletion, no profile yet, and a walk still recording. Emulator check on Android 14 and 16 in airplane mode: open from closed, start a walk, close the app, open it, save, connection back, uploaded.

If the privacy text needs a line for the kept profile, tell me the words. Do not change the published text. No database change. Still no merge and no APK. Then give me the ONE final commit with all four parts for both reviewers.
```

## 17:41 TT: the race filter check (from the Main Reviewer)

```
From my Main Reviewer, about the race filter check on faa153a (runs 52008793474 and 52008795683). The check never tapped an area, so its failures say nothing about the app.

Cause, read in the log: once() stops above the FIRST button called "Clear all". With Areas open, the first one is the small "Clear all" at the top of the Areas list (it starts at 493 on the screen), not the big one at the bottom. The areas are always below it, so the script never finds a free place and gives up. There is no "one tap on Port of Spain" line in either log. Use the LAST "Clear all" on the screen, or "Show races".

Please also look at one thing in the app: Home sets the filters from the saved preferences when those arrive (index.tsx, prefsLoaded). On a slow connection that can come after the person has already chosen a filter, and take the choice away. If you can confirm it, fix it with a test: a choice the person made always wins.

Then run the filter check again on Android 14 and 16 and give me the ONE final commit for both reviewers. Still no merge and no APK.
```

## Added 19:14 TT: fix all 12 findings of the Independent Reviewer (HOLD on 7d40ea5)

```
Both reviewers say HOLD on 7d40ea5. Fix ALL 12 findings now, in build 13, on claude/home-menu.

Read these two files on branch review/independent-inbox. My Main Reviewer reproduced or confirmed every finding:
docs/independent-review/messages/2026-12-26-02.md
docs/independent-review/responses/2026-12-26-02-claude-01.md

First a failing test for each fault, then the fix. One commit per finding or small group.

APP
01: race checks never overlap or undo each other. An older answer changes nothing, also an older "cancelled".
02: a deleted run never comes back: waiting, uploading, late reply, or after a restart. Keep the wish to delete until the server has it.
03: sign-out never loses a walk that could not be saved. Keep it for that account only and save it once when they are back. Signing out still works.
04: Remove plan keeps trying until it is done, for "gone" and "leaving". The old plan does not show meanwhile.
05: never show a plan or answer as saved when it is not. Say so and offer Try again. The pain pause stays on after a failed save.
06: adding and removing this phone for notices run one after another. An old removal can't undo a new registration.
10: My Stats never shows 0 races when the number is not known.
11: GPX name and file use the Trinidad and Tobago date. Times inside stay UTC.
12: repair the ServiceBack test. No overflow. Look at the worker warning too.

SERVER AND WEBSITE
07: check every reply after sending. A failed write is reported and tried again, without sending the notice twice on purpose.
08: a failed read never looks like an empty list, on every admin page, not only the five named. Reports and chat reports first.
09: next pages for races and suggestions, so none is out of reach. Also the public calendar's limit of 500.

Look for the same mistakes in other places, and list what you find.

KEEP: pain pause, 18+, privacy between accounts, and everything already passed in build 13. No new features, no new look. No database change: if you need one, stop and ask me.

THEN: run all tests, CI and all emulator checks again on ONE final commit. Update NOTE-FOR-REVIEWERS-BUILD-13.md with each ID, its test and its commit. Give me that commit for both reviewers. Do NOT merge, deploy or build an APK.
```
