> **12 Dec, about 12:15 pm: OK to install 4fc6599e** (the APK below; not d0b6bcf8). The re-check on this exact APK passed **Stop → Stop run → summary within 3 seconds (R0)**. One known issue: the run page may stay on "Saved on this phone…" (see R4). Your runs are kept on the phone, so nothing is lost.

# Phase 4 + 5 re-test (owner messages 2026-12-11-01, 2026-12-12-02 and 2026-12-12-03)

**APK: https://expo.dev/artifacts/eas/IawTNvEtQEFhzjC6KA3MntJJ-Wt1uE3q5cq76wdx5a8.apk** (EAS build 4fc6599e, from main `9a1c2d0`, 12 Dec 2026; checks on this exact APK are listed at the top of `docs/reports/LATEST.md`)

This APK replaces d0b6bcf8 and 1e3d941c (skip both). It has **every Phase 4+5 fix** plus the **Stop fix** from your walk (message 2026-12-12-03). **Not in this APK: live time and distance on the lock screen (A5.3)** (see R11).

Install it over the app already on your phone. Expo links expire, so install soon after the link is posted.

Only the items below need re-checking. Everything else you passed on 11 Dec stays passed. Report pass or fail per item, with a screenshot for any failure. Phases 4 and 5 stay **not approved** until you say so.

**Website and database changes are live on staging** (last deployed 12 Dec 2026, about 08:20 Port of Spain; this APK needed no new server changes).

## Run tracker (outdoors or walking around)

**R0. Stop works (message 2026-12-12-03)**
1. Start a run and walk for at least 15 minutes, as on your walk. Turn the screen off and on a few times along the way.
2. Tap **Stop**. The run screen itself shows **Stop this run?** with **Stop run** and **Keep running** (no pop-up box any more).
3. Tap **Stop run**.

Pass if the summary (**Save run** / **Discard**) appears **within 3 seconds**. Then tap **Save run** and check the run is saved.
Also try once: Stop → **Keep running**; the run carries on.
Fail if nothing happens, the panel doesn't appear, or the summary takes longer than 3 seconds. If it fails, note your battery level and take a screenshot.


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

With mobile data or Wi-Fi on, the run page should change to **Saved.** within about a minute of stopping. If it stays on "Saved on this phone. It uploads when you're online.", go back to Runs, wait a minute and reopen the run, and note whether it then shows as saved. (The emulator saw this once on d0b6bcf8 during a staging deploy; the same APK passed when re-checked, and the Stop-fix APK passed it too.)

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
- **A Stop button in the recording notification:** planned only, not a small change (`docs/phase-4-5/NOTIFICATION-STOP-PLAN.md`).
- **Live time and distance on the lock screen (A5.3):** built, but held back after a failed emulator check (`docs/phase-4-5/LOCK-SCREEN-STATS-PLAN.md`). Next APK.
