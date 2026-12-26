# Build 12 test steps (26 December 2026)

For the owner's phone (sections 1 to 5), then a second Android phone (section 6). Build 12 = `main` at 96ad6eb. **Key** steps decide whether build 12 can go to testers. The owner marks the results on his private checklist page; the reading goes in QUEUE-PHASE7-TESTING.md.

Not in the list: "Show it again" while a left-over walk still waits for an answer (rare, hard to set off by hand; covered by automatic tests), and Coach data that cannot be read (cannot be set off by hand).

## 1. Install

5 minutes.

### A1 Install over build 11 (key)

Phone

1. Don't uninstall build 11. Open the build 12 link and install it.
2. Open RunLime. Look at Run history and at Coach.

**Good if:** It installs over the old one. You are still signed in, and your runs and Coach plan are still there.

If Android refuses, stop and tell Claude. Don't uninstall.

### A2 RL icon

Phone

1. Press Start run, choose Walk and press Start.
2. Pull down the notifications and look at the small icon on the run card.
3. Stop the walk. You can discard it.

**Good if:** You see RL, not a plain square or a blank shape. A white RL on green is right. The Emergency card shows it on red.

## 2. At home

20 minutes. No walking.

### B1 Coach menu

Menu

1. Open Coach.
2. Open each of the four items: Build my exercise plan, Workout library, Plans, Train for an event.

**Good if:** Coach folds open like Social, and all four open.

### B2 The other folding lists

Menu

1. Menu → Coach → Plans. Open one group, then another.
2. Menu → Run → Training and insights. Open Guided workouts, then First 5K.
3. In the same screen, open Daily steps and goal and tap History.

**Good if:** Everything starts closed. In Plans and in Training, opening one closes the other. History opens and closes.

### B3 Pain pauses Coach, and it stays paused (key)

Menu → Coach → Workout library

1. Open Cross-training. On any session tap Log it (time and feel), choose Pain or unwell, and save.
2. Close RunLime from the recent apps list, then open it again.
3. Look in Workout library, and at Guided workouts in Training and insights.

**Good if:** Coach is still paused after you reopened the app, and no guided workout can start. An ordinary walk from Start run is still allowed.

This pauses your real plan. When you resume, Coach restarts one week back. That is on purpose.

### B4 Resume Coach (key)

Menu → Coach → Workout library

1. Tap Resume Coach, then Resume.
2. Close RunLime from the recent apps list and open it again.
3. Under Logged lately, remove the test session.

**Good if:** Guided workouts can start again, and the pause doesn't come back.

### B5 New-race alerts

Home → New-race alerts

1. Choose Only my preferences. Wait for Saved.
2. Leave the screen and come back.
3. Choose All again. Wait for Saved.

**Good if:** Your choice is still there when you come back. It ends on All.

It must be on All for the lock screen tests.

### B6 No live location for followers

Start run, and the Emergency screen

1. Look for a way to share your live position with a follower.

**Good if:** There isn't one. The emergency link is still on the Emergency screen.

### B7 Help for your make of phone

Start run, scroll to the bottom

1. Read the battery help.
2. Tap Open RunLime's phone settings.

**Good if:** It gives a step for any Android phone first, then one for your make of phone. The button opens RunLime's page in phone settings.

### B8 Lock screen button

Settings → Notification settings

1. Tap Lock screen, banner and sound.

**Good if:** Your phone opens its own settings for Race updates.

## 3. Phone locked

About an hour, mostly waiting. You need the laptop. Unplug the phone and don't change any battery setting first.

### C1 New race after 30 minutes locked (key)

Laptop and phone

1. Lock the phone. Leave it lying still and unplugged for 30 minutes. Don't touch it.
2. On the laptop, publish a race named TEST with a date next week. Write down the time.
3. Wait 5 minutes without touching the phone. Watch for the screen or a sound.
4. Press the power button only. Don't unlock. Take a screenshot.

**Good if:** New race on the calendar is on the lock screen.

The most important step. Write the time you published and the time on the notice. If nothing came, unlock and write whether it arrives then. After that, set Battery saver to No restrictions for RunLime and do it once more.

### C2 Postponed and cancelled (key)

Same TEST race

1. On the phone, open the race, tap Going, then tap Save RSVP.
2. Lock the phone and leave it for 10 minutes.
3. On the laptop, postpone the race to a new date. Wait 3 minutes and look at the lock screen without unlocking.
4. Cancel the race. Wait 3 minutes and look again.

**Good if:** Both notices are on the lock screen: is postponed to, then is cancelled.

Without Save RSVP, no notice comes. Use Cancel, not Unpublish. This also clears up the TEST race.

### C3 Bell and inbox

Home

1. Before you open the bell, look at the number on it.
2. Open the bell and read one notice. Go back to Home.

**Good if:** The new notices are in the list, and the number goes down by itself.

## 4. Walk outdoors

15 minutes. A short check that build 12 broke nothing.

### D1 Locked walk, then clear all apps (key)

Outside

1. Start a walk, note the time on your watch, and lock the phone for 5 minutes.
2. Clear all your apps. Lock the phone and look after one minute.
3. Walk 5 more minutes. Open RunLime, lock again and look.
4. Stop and save. Compare the total time with your watch.

**Good if:** The red Emergency card comes back within a minute. After you open RunLime the run card is back too, with the time moving. The total time matches your watch.

Add a screenshot of the lock screen.

### D2 Emergency screen (key)

Outside, same walk

1. Tap Emergency once and look. Don't press a call button.

**Good if:** It opens at once with 811, 999, 990 and your street, and calls nobody.

## 5. Over a day

Leave E1 running while you do other things. Do E2 last.

### E1 Emergency link lasts 6 hours

Emergency screen

1. Tap Start an emergency link and send it to yourself. Write down the time.
2. Leave the phone as it is. You don't have to walk.

**Good if:** A question comes after about 3 hours, a reminder about 15 minutes before the end, and the link stops at 6 hours.

Still not tested from build 11. You don't have to keep moving. Don't run it during C1.

### E2 Sign out and keep the plan (key)

Menu → Settings and help → Sign out

1. Tap Sign out and read the question. Tap Cancel.
2. Tap Sign out again, then Keep plan.
3. Sign in again with the same account and open Coach.

**Good if:** Cancel leaves you signed in. After Keep plan, your Coach plan is still there.

Don't tap Remove plan. It deletes your plan for good. Test that on the second phone.

## 6. Second Android phone

After your own key steps pass. A different make from yours, ideally a Samsung, and an owner who is 18 or over.

### F1 First install and sign-up (key)

Second phone

1. Install build 12 and make a new account.
2. Accept the pilot notice and allow location and notifications.

**Good if:** They reach Home without help from you.

Write the make and model, not the person's name.

### F2 Locked walk (key)

Second phone, outside

1. Walk for 10 minutes with the phone locked.
2. Clear all apps once, open RunLime, then stop and save.

**Good if:** The run card and the red Emergency card are on the lock screen, and the walk is saved with the right time.

### F3 New race after 30 minutes locked (key)

Second phone and laptop

1. Do C1 on this phone, with another TEST race. Cancel the race afterwards.

**Good if:** New race on the calendar is on the lock screen.

If nothing came, follow the phone help in RunLime for that make, then try once more.

### F4 Chat while locked (key)

Both phones

1. Follow each other and start a chat.
2. Lock your phone for 10 minutes. Send a message from the other phone.
3. Swap and do it the other way.

**Good if:** The chat notice is on the lock screen within about 2 minutes, on both phones.

### F5 Sign out and remove the plan

Second phone

1. Make a small Coach plan.
2. Sign out, tap Remove plan, sign in again and open Coach.

**Good if:** Coach starts empty. Their runs are still there.
