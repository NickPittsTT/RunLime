# Build 11 check: sentences that depend on a fix

**DRAFT, pending legal review.** 23 December 2026 · Updated with the owner's answers L-1 to L-7

The drafts describe RunLime as it should work after build 11. **Every sentence below is not yet true, or not yet proved.** Recheck each one on the real build before anyone relies on it. If one fails, fix the app or change the sentence.

"New" means a build 11 feature. FA numbers are from the final audit. IR-09 is from the owner's queue.

> **Before any merge:** move this file and the two `REPORT-2026-12-*.md` files into a subfolder. The publishing script reads every top-level `.md` file here except three, so it stops with an error while they are in this folder.

## New: the emergency link (Q4 and Q11)

Not built yet. Check on a phone and in a browser that has no RunLime account.

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 1 | New | It opens in any web browser. The person doesn't need RunLime or an account. | `privacy-policy.md` | Open the link in a private browser window, and after forwarding it | ☐ |
| 2 | New, FA-04 | It shows your street or address first, with the time, and a map link. It updates while your phone has power and a connection. | `privacy-policy.md` | Street leads. No coordinates in the visible text. Position keeps updating | ☐ |
| 3 | New | It lasts 6 hours, or until you stop it. After 3 hours the app asks if you still need it. If you don't answer, it stays on. If you answer yes, it still ends at 6 hours. Shortly before it ends, the app reminds you that you can start a new link. | `privacy-policy.md` | Test the 3-hour question with yes, no and no answer, the reminder, and the 6-hour end | ☐ |
| 4 | New | While it is on, your phone shows that you are sharing. | `privacy-policy.md` | Visible with the app closed and the phone locked | ☐ |
| 5 | New, FA-05 | When you stop it, the link stops showing your location. If your phone has no connection when you stop, this may take until your phone reconnects. | `privacy-policy.md` | Stop online and in airplane mode. The 24-hour last street must not appear after a stop | ☐ |
| 6 | New | If nobody stops it, the link shows your last known street and its time for 24 hours after it ends. Then it is removed. | `privacy-policy.md` | Confirmed by the owner (L-3). Check the page and the stored data after 24 hours | ☐ |
| 7 | New | Emergency link position: Until you stop it. If nobody stops it, until 24 hours after it ends | `privacy-policy.md` | Check the stored data | ☐ |
| 8 | New | Anyone who has it can see your location until you stop it or 6 hours pass. To share for longer, start a new link. If nobody stops it, your last known street and time stay visible for another 24 hours. | `terms-of-use.md` | As above | ☐ |
| 9 | New | An emergency message goes only when you press send. | `terms-of-use.md` | The app never sends by itself | ☐ |
| 10 | New | An emergency link can be opened by anyone who has it. To stop either one, open the app and choose Stop sharing. An emergency link ends by itself after 6 hours. | `support.md` | The button name and place | ☐ |
| 11 | New | A block can't stop someone who has an emergency link. To do that, stop the link. | `moderation-policy.md` | As described | ☐ |
| 12 | New | Live sharing and emergency links are for the adult who has the account. | `child-safety-policy.md` | No conflict in the app text | ☐ |
| 13 | New | Use the emergency link only in an emergency, and stop it when you are safe. | `moderation-policy.md` | As described | ☐ |
| 14 | New | It lasts 6 hours or until you stop it. Use it only in an emergency. | `drafts/phase-7/PILOT-NOTICE.md` | As above | ☐ |
| 15 | New | Any live sharing or emergency link that is still on | `account-deletion.md` | Delete an account while a link is on. The link must stop at once | ☐ |

## New: up to three saved emergency contacts

Today the app saves one, and the Emergency screen does not use it.

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 16 | New | Runners can save up to three people's names and phone numbers. We ask runners to tell you, and get your agreement, before they save you. | `privacy-policy.md` | The app must show this request on the contact screen | ☐ |
| 17 | New | Your details are encrypted, and no RunLime page shows them to our administrators. | `privacy-policy.md` | All three contacts encrypted. Check admin pages | ☐ |
| 18 | New | If they don't, we will delete the emergency contacts saved on their account. | `privacy-policy.md` | Done by hand during the pilot (L-2). Write down the steps, and try them once on staging | ☐ |
| 19 | New | Before you save someone as an emergency contact, tell them and get their agreement. Remove them if they ask. | `terms-of-use.md` | As above | ☐ |

## Emergency screen and messages

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 20 | FA-04 | An emergency message you send includes your street or address, the time of that position, and a map link. | `privacy-policy.md` | Old position, moving between two streets, no signal. Street and position must match. Coordinates only in the link | ☐ |
| 21 | FA-06 | The app shows you who can see it. It stays on if you close the message window without sending, until you stop it or it ends as in section 3.1. | `privacy-policy.md` | Names shown before sharing. Close the message window without sending | ☐ |
| 22 | FA-06 | Anyone who receives it, or has it forwarded to them, can read it. | `privacy-policy.md` | Warning shown before sending | ☐ |
| 23 | FA-14 | They are shown on the day of the race, and up to 12 hours after the start. | `privacy-policy.md` | Two races on one day, and a race near midnight. Only the right race's contact | ☐ |
| 24 | FA-14 | Your phone keeps a copy for that time so that it works without signal. | `privacy-policy.md` | The copy on the phone is now kept up to 14 hours. It must match 12 | ☐ |
| 25 | IR-09 | your phone shows that it is recording | `privacy-policy.md` | The run notification appears each time and stays | ☐ |

## Race medical details: deleted 2 days after the race (L-5)

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 54 | New | We delete them automatically 2 days after the race. If the race is postponed, we count from its new date. If it is cancelled, we count from the date it was planned for. | `privacy-policy.md` | Database test for a normal, a postponed and a cancelled race. The copy on the phone goes too | ☐ |
| 55 | New | We delete them automatically 2 days after the race. | `terms-of-use.md` | As above | ☐ |
| 56 | New | We delete it automatically 2 days after the race. | `support.md` | As above | ☐ |

## Live sharing

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 26 | FA-06 | You choose up to five approved followers, and the app shows you who they are. | `privacy-policy.md` | Names visible before and during sharing | ☐ |
| 27 | FA-05 | The app tells you while this is still being closed, and keeps trying. | `privacy-policy.md` | Stop in airplane mode, close the app, reconnect | ☐ |
| 28 | FA-05 | When you stop, your phone stops sending at once. | `privacy-policy.md` | It must not start again by itself | ☐ |
| 29 | FA-05 | Live sharing position: Until sharing ends | `privacy-policy.md` | Check the stored data after stop and after expiry | ☐ |

## Consent and versions

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 30 | FA-07 | The versions and dates of the terms and notices you accepted | `privacy-policy.md` | The stored version equals the text on screen | ☐ |
| 31 | FA-08 | If they change in an important way, we will ask you again. | `drafts/phase-7/PILOT-NOTICE.md` | Change a version. Two accounts on one phone are each asked | ☐ |
| 32 | FA-07 | If we make an important change, we will tell you in the app before it takes effect. | `privacy-policy.md` | As above | ☐ |

## Coach, weight, steps and challenges

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 33 | FA-01 | If you tell Coach that an outing caused pain or made you unwell, it pauses your plan. | `health-disclaimer.md` | Every plan type pauses, including race plans | ☐ |
| 34 | FA-02, FA-03 | Coach, training plans, guided workouts, step goals, challenges, the heat guide and the voice coach use general fitness guidance and the answers you give. | `health-disclaimer.md` | Recovery walks give walking cues. Days and minutes match the answers. Strength days are explained | ☐ |
| 35 | FA-09 | this removes Coach data, plans, weight, step readings and rain messages from the phone. | `privacy-policy.md` | Sign out, and switch account without signing out. Look for the old weight and Coach data | ☐ |
| 36 | FA-09 | On the phone you use to delete the account: your runs, Coach data, plans, step readings and weight | `account-deletion.md` | Delete from the app and check the phone. For deletion on the **website**, the phone clears only when the app next notices | ☐ |
| 37 | FA-15 | They are encrypted on your phone and never sent to RunLime, so we can't see them or recover them. | `privacy-policy.md` | Close the app during a save. A long history must reopen | ☐ |
| 38 | FA-10 | turn off location, notifications, steps, health access, usage counts, alerts, leaderboards or live sharing at any time | `privacy-policy.md` | No more step readings after steps are off, including after a restart | ☐ |
| 39 | FA-10 | Turn steps off on the steps screen. | `support.md` | As above | ☐ |
| 40 | FA-11 | We remove the entry when you turn it off or leave the challenge, or after the month ends. If your phone has no connection when you leave, the app shows that this is still waiting and tries again. | `privacy-policy.md` | Leave online and offline. Check from a friend's account | ☐ |
| 41 | FA-14 | the forecast and rough position are kept on your phone for up to 12 hours, then deleted. | `privacy-policy.md` | Old places are really deleted, also if the app isn't opened | ☐ |
| 42 | FA-17 | The weight itself is not. | `privacy-policy.md` | Look at a saved run on the server. Also check whether the unused weight field on profiles holds old data | ☐ |
| 43 | FA-17 | Distance, pace, steps, calories and predictions are estimates and can be wrong. | `terms-of-use.md` | Calorie wording in the app says the same | ☐ |

## Downloads and deletion

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 44 | FA-12 | After you save or share it, the app deletes its own copy. | `privacy-policy.md` | Data file, Coach export, run file and shared pictures. Cancel the share window too | ☐ |
| 45 | FA-13 | If one can't be deleted at that moment, we record it and delete it later. | `account-deletion.md` | Make a file deletion fail, from the app and from the website | ☐ |
| 46 | FA-13 | We will tell you when it is done. | `account-deletion.md` | Decide how, and test it | ☐ |
| 47 | FA-14 | Copies of reported chat messages: 12 months after the report is closed | `privacy-policy.md` | Check the nightly deletion | ☐ |
| 48 | FA-14 | We may take a little longer to remove feedback that has a screenshot | `privacy-policy.md` | An administrator must press a button today. No limit is built | ☐ |

## Privacy statements that need evidence

| # | FA | Sentence | File | How to check | Passed |
|---|---|---|---|---|---|
| 49 | FA-21 | When you turn it off, counts not yet sent are deleted | `privacy-policy.md` | Turn it off offline, then reconnect | ☐ |
| 50 | FA-21 | Clubs, teams and employers see only group totals, shown as ranges and hidden for small groups. | `privacy-policy.md` | Groups of 4, 5 and 6 members | ☐ |
| 51 | FA-21 | If we ever restore a backup, deleted data can come back until we remove it again. | `privacy-policy.md` | Backups are not switched on. Test a restore first | ☐ |
| 52 | FA-22 | Health Connect (Android) or Apple Health (iPhone): | `privacy-policy.md` | Nothing has been tested on an iPhone | ☐ |
| 53 | FA-22 | Heart rate is a separate choice. | `privacy-policy.md` | Refuse heart rate and allow workouts, on the real build | ☐ |

## FA items with no sentence in the drafts

| FA | Why |
|---|---|
| FA-16 | This work: the drafts themselves |
| FA-18, FA-19, FA-20 | About history, watch workouts and praise messages. No legal text depends on them |
