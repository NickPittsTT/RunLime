> **13 Dec, early morning: install this APK (0ecc6915).** It replaces 4fc6599e. Every bug from message 2026-12-12-03 (§2e, §2f, §3) is fixed and tested; the checks on this exact APK are at the top of `docs/reports/LATEST.md`. You passed R1, R1b, R2, R7, R8 and R10 on d0b6bcf8: they count and are not repeated. This file moved from `docs/phase-4-5/RETEST.md`.

# Phase 4 + 5 re-test (owner message 2026-12-12-03)

**APK: https://expo.dev/artifacts/eas/_FXNpI5G_Q6EwwmN4zTsli0mSrUv1rGAiwDymrHI13E.apk** (EAS build `0ecc6915`, from main `f00761f`, 13 Dec 2026; checks on this exact APK are at the top of `docs/reports/LATEST.md`)

Install it over the app already on your phone. Expo links expire, so install soon after the link is posted.

**Already passed and signed off by you (not repeated):** R1, R1b, R2 (swipe-away and recovery), R7 (location permission), R8 (your data), R10 (side menu).

Only the items below. Report pass or fail per item, with a screenshot for any failure. Phases 4 and 5 stay **not approved** until you say so.

## Run tracker (walk outdoors; Auto-pause OFF unless an item says otherwise)

Before you start: Settings → Apps → RunLime → **Battery saver → No restrictions** (MIUI can otherwise hold back GPS while the screen is off).

**R0. Stop works**
1. On **Start run**, turn **Auto-pause off**. Start, and walk for **at least 10 minutes**. Lock and unlock the screen a few times along the way.
2. Tap **Stop**. The run screen itself shows **Stop this run?** with **Stop run** and **Keep running** (no pop-up box).
3. Tap **Stop run**.

Pass if the summary (with **Save run**) appears **within 3 seconds**. Then tap **Save run**.
Also during the walk: the map keeps drawing your route and never goes blank or reloads (review item T2: the map is no longer rebuilt every few minutes).
Fail if nothing happens, the panel doesn't appear, or the summary takes longer than 3 seconds. Note your battery level.

**R3. Timer with Auto-pause OFF**
1. On **Start run**, make sure **Auto-pause is OFF** (the switch is grey). Start.
2. Walk 2 minutes, then **stand still for 1 minute**, then lock the screen for 1 minute and unlock.

Pass if the **Time** keeps counting the whole time, matching your phone's clock (it should never stop, even while you stand still or the screen is locked), and the distance doesn't grow while you stand still.

**Auto-pause ON (new fix in this APK)**
1. On **Start run**, turn **Auto-pause on**. Start and walk 1 minute.
2. Stand still for 30 seconds.

Pass if, within about 10–15 seconds of standing still, the screen shows **Auto-paused while you're stopped.** and the Time stops; when you walk on, the notice goes and the Time counts again.

**Reopen after swipe-away**
1. Start a run (Auto-pause off) and walk for at least 10 minutes.
2. Open recent apps and swipe RunLime away. Walk 1 more minute.
3. Tap the RunLime icon once.

Pass if RunLime **opens within 5 seconds** and shows the run (still recording) or **You have an unfinished run** with Save / Continue recording / Discard. Fail if it doesn't open, opens to a blank screen, or you have to try more than once.

**Continue recording (review item T1)**
1. During a run (keep the run screen open), turn **Location off** in the quick settings. After about 1 minute the screen shows **Recording stopped at …** with **Continue recording**.
2. Turn Location back on and tap **Continue recording**.

Pass if the run screen comes back and the "Recording stopped" box does **not** reappear straight away; time and distance carry on (the gap counts as a pause). Fail if the box keeps coming back.

**Stats and calories (R4 and the new stats grid)**
After each of these runs, the summary and the saved run page show a grid: **Distance, Moving time, Total time, Avg pace, Avg speed, Calories**, then Splits (for runs of 1 km or more). Tap the **ⓘ** next to Calories to see how it's estimated.
1. **Normal run with your weight filled in:** Calories shows a number; ⓘ says it's from your weight, pace and distance.
2. **Weight box empty:** Calories still shows a number; ⓘ says a standard body weight was used and that adding your weight makes it closer.
3. **Recovered run** (swipe away, reopen, **Save** on the unfinished-run prompt): Calories shows a number.

Pass if all three show calories. Calories are now worked out the way exercise apps commonly do it (ACSM walking and running equations). For a slow walk they come out lower than before; see `docs/phase-5/CALORIES.md`.

**Distance compared with another app**
On one walk of at least 1.5 km, record with RunLime and MapMyRunner (or another app) at the same time, starting both together. Note both distances. Then, if you can, share both GPX files (RunLime: run page → **Export GPX**; MapMyRunner: its export) and I'll compare them point by point with the street distance on the map.
Target: within 5% of each other.
GPX now includes the time of each point (review item T3): when you open RunLime's GPX in another app (for example import it into MapMyRunner, or any GPX viewer), it shows the pace and duration, not just the line. Older runs still export without times.

**Totals in the side menu and passport (review item T7)**
Open the side menu: under your name it shows your real totals (for example "2 races · 7.4 km"), not "0 races · 0 km". On someone you follow (Followers → their name), the race passport shows their real races and km, with no "coming soon" note.

## Race check-in

**R5. Postponed race: date line**
1. [Website] Make a test race starting about 30 minutes from now at your location (setup in R9), publish it, and check in on the app.
2. [Website] **Change status → Postponed** with a new date tomorrow.
3. [App] Open the race page (or go back to it).

Pass if a **Check in again** notification arrives, and the race page says **Check-in opens at … (1 hour before the start)** with **tomorrow's** time (and no longer "Checked in").

**R6. Moving the pin of a live race**
1. [Website] On a published race, move the start pin about 1 km and save.
2. A box **Confirm the new pin** appears. It says how far the pin moved and that check-in keeps using the old pin. Both ticks are cleared.
3. [App] Check in near the **old** pin: it works. Near the new pin: "too far" (try it if you can).
4. [Website] Tick only one box and press **Confirm the new pin**: it is refused. Tick both: **New pin confirmed. Check-in now uses it.**
5. Try **Keep the old pin** on another move: the pin stays where it was.

**R9. Link a run to a race (with a foolproof setup)**
Setup (on your phone, about 3 minutes):
1. Open the RunLime website on your phone, sign in as admin (with your authenticator code), then **Admin → Events → New RunLime listing**.
2. Name: "Test race R9". Start: **today, 30 minutes from now**. Add any distance.
3. Under the map, tap **Use my current location** (allow location for the site when asked). The start pin is now where you're standing.
4. Save. On the race's page, tick both start-pin boxes ("on the start line" and "pin checked"), then **Publish**.
5. In the app, open the race and tap **Check in** (check-in opens 1 hour before the start, so it's open straight away).

Then:
- Open **Start run**. You see **Link this run to Test race R9**, switched on. Start, walk briefly, stop and save. The run shows **Race: Test race R9** once it has uploaded.
- Repeat with the switch **off**: that run shows no race.

## Known issue
"Saved." on the run page can take up to about a minute on this APK (27–57 seconds in the emulator checks). The run is saved on the phone straight away and reaches the server promptly (every check found it there as soon as it looked); only the confirmation on the screen is slow. If it takes longer than 2 minutes, note it with the time.
