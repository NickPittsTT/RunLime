# Phase 4 + 5 re-test (owner message 2026-12-11-01)

**APK: https://expo.dev/artifacts/eas/3qGtmYLAR9_0sekd1RzMQSWDVPMNK0R6dsw3W4mJW9E.apk** (EAS build 1e3d941c, from main `7c90d32`; secret scan: none found; no "Allow all the time" permission in the APK)

**Known issue in this APK (cosmetic; fixed on main in `0eee879`, not in this APK):** after you stop and save a run, the page may keep saying "Saved on this phone. It uploads when you're online." even though the run has uploaded. Go back and reopen the run: it then shows as saved. Don't fail R1–R4 for this alone, but note it if you see it.

Install it over the app already on your phone. Expo links expire, so install soon after the link is posted.

Only the items below need re-checking. Everything else you passed on 11 Dec stays passed. Report pass or fail per item, with a screenshot for any failure. Phases 4 and 5 stay **not approved** until you say so.

**Website and database changes are live on staging** (deployed 11 Dec 2026, about 21:40 Port of Spain).

## Run tracker (outdoors or walking around)

**R1. Swipe-away (B5.6), first with your phone's settings as they are now**
1. Start a run and walk for about 2 minutes.
2. Open recent apps and swipe RunLime away. Walk 1 more minute.
3. Open RunLime again.

Pass if you see **one** of these:
- **You have an unfinished run**, with distance and time up to where recording stopped, and **Save** / **Continue recording** / **Discard**. Tap **Save**: the run opens and is saved. Note the distance.
- Or the run is still recording, and its distance includes the walk after the swipe.

The prompt can take up to about a minute to appear if the run screen first shows the old numbers. Fail if the run is gone, if Start appears with no prompt, or if the screen shows numbers that don't change for more than 2 minutes with no prompt.

Optional: repeat, and tap **Continue recording** instead of Save. The run should carry on (the time while it was stopped counts as a pause); stop and save it as usual.

**R2. Swipe-away with the Xiaomi settings**
On the Start run screen, read the new battery tip and tap **Open RunLime's phone settings**. Set **Battery saver → No restrictions** and turn on **Autostart**, then repeat R1.

Expected: the run keeps recording after the swipe. Note whether it did. This tells us how your Redmi behaves with those settings. Our emulator can't check that, because it isn't a Xiaomi phone.

**R3. Auto-pause off (B5.3)**
On Start run, turn **Auto-pause** off, start, and stand still for 60 seconds.

Pass if the **Time keeps counting** the whole minute (it stuck at 6 s before) and the distance stays near 0.

**R4. Calories (B5.1)**
After a short run with your weight filled in, the summary says **About N kcal · Estimate based on your weight**. With the weight box empty it says **· General estimate**. The saved run page shows the same.

## Race check-in (indoors is fine)

**R5. Postponed race (B4.4)**
1. [Website] Make a test race starting about 30 minutes from now, with both pin ticks, and publish it.
2. [App] Stand inside 500 m of its pin and check in.
3. [Website] **Change status → Postponed** with a new date tomorrow.

Pass if:
- [App] a notification **Check in again: [race]** arrives;
- [App] the race page no longer shows "Checked in"; it says **Check-in opens at … (1 hour before the start)** for tomorrow's time;
- [Website] **Back on** (original date): the app still shows you as not checked in, and **Check in** works again. "Back on" does not bring the old check-in back.

**R6. Moving the pin of a live race (P0.3)**
1. [Website] On a published race, move the start pin about 1 km and save.
2. A box **Confirm the new pin** appears. It says how far the pin moved and that check-in keeps using the old pin. Both ticks are cleared.
3. [App] Check in near the **old** pin: it works. Near the new pin: "too far" (try it if you can).
4. [Website] Tick only one box and press **Confirm the new pin**: it is refused. Tick both: **New pin confirmed. Check-in now uses it.**
5. Try **Keep the old pin** on another move: the pin stays where it was.

**R7. Location permission (P0.5)**
After installing, the first location request offers only **While using the app / Only this time / Don't allow**. There is no "Allow all the time". The new build is checked for this automatically too (see the report).

**R8. Your data (B4.5)**
Menu → **Your data** shows the line **Your data downloads as a JSON file (a standard format other apps can read).**

## New: link a run to a race (A5.2)

**R9.** On a race day, after checking in, open **Start run**. You see **Link this run to [race]**, switched on.
- Start, run briefly, then save. The run shows **Race: [race]** once it has uploaded.
- Repeat with the switch **off**: that run shows no race.

## Side menu (OBS-01, OBS-02)

**R10.**
- Open the menu and tap quickly where your name is: nothing opens (the profile header is no longer a button).
- Tap the small **View profile** link: your profile opens.
- Tapping **Open menu** never opens your profile by accident.
- Leaderboards shows a chart icon, not a trophy.

## Not in this build
- **Live time and distance on the lock screen (A5.3):** planned only. See `docs/phase-4-5/LOCK-SCREEN-STATS-PLAN.md`; your decision is needed.
