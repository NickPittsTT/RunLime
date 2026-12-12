> **⚠ 12 Dec, message 2026-12-12-03: do NOT install APK d0b6bcf8.** It has the same Stop problem you hit on your walk. Wait for the next APK with the Stop fix; its link will replace this note. Report for 2026-12-12-03 is in progress.

# Phase 4 + 5 re-test (owner messages 2026-12-11-01 and 2026-12-12-02)

**APK: https://expo.dev/artifacts/eas/V4D_-oNeFTdIz6uGZ7nXQq7EAaZF1odRzqaIR7ViW9g.apk** (EAS build d0b6bcf8, from main `b3af41d`, 12 Dec 2026; secret scan: none found; no "Allow all the time" permission in the APK)

This APK replaces 1e3d941c (not installed; skip that one). It has **every Phase 4+5 fix**: the 11 Dec fixes, the run-page "Saved." fix (`0eee879`) and the deep-link decoder replacement (decode-uri-component shim). **Not in this APK: live time and distance on the lock screen (A5.3)**: its emulator check failed, so it is held back for the next APK (see R11).

Install it over the app already on your phone. Expo links expire, so install soon after the link is posted.

Only the items below need re-checking. Everything else you passed on 11 Dec stays passed. Report pass or fail per item, with a screenshot for any failure. Phases 4 and 5 stay **not approved** until you say so.

**Website and database changes are live on staging** (last deployed 12 Dec 2026, about 08:20 Port of Spain).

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

**R4. Calories (B5.1) and "Saved."**
After a short run with your weight filled in, the summary says **About N kcal · Estimate based on your weight**. With the weight box empty it says **· General estimate**. The saved run page shows the same.

With mobile data or Wi-Fi on, the run page should change to **Saved.** within about a minute of stopping. **Known issue under investigation (12 Dec):** the emulator check on this APK saw it stay on "Saved on this phone. It uploads when you're online." If you see that, go back to Runs, wait a minute and reopen the run. Note whether it then shows as saved; that tells us whether the upload is slow or failing.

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

## Lock screen (A5.3)

**R11. Live time and distance on the lock screen: NOT IN THIS APK, skip.**
The emulator check failed (the notification kept its normal text with the screen off), so this APK leaves it out and records runs exactly as before. When it comes back in a later APK, the check will be: start a run, lock the phone and walk for 3 minutes; the recording notification on the lock screen shows the time and distance and they go up; unlock and stop: the run is saved with the whole walk. It will be free, never Premium.

## Not in this build
- **Live time and distance on the lock screen (A5.3):** built, but held back after a failed emulator check (`docs/phase-4-5/LOCK-SCREEN-STATS-PLAN.md`). Next APK.
