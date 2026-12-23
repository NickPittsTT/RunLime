# Features and data

**DRAFT, pending legal review.** 23 December 2026

This list describes RunLime as it should work after build 11. "**Build 11**" marks something that is not built yet or is being corrected. Nothing here is on sale.

## Location and emergencies

| Feature | What it does | Data | Who can see it | How long |
|---|---|---|---|---|
| **Live sharing** | Shares the latest position during a run with up to 5 chosen followers | Exact position and time | Those followers, inside the app | Until stopped, the run ends or 4 hours. **Build 11** makes stopping reliable without signal |
| **Emergency screen** | Shows emergency numbers and the runner's street. Opens the dialler. Never calls | Position to about 1 metre, sent to OpenStreetMap to find the street | Anyone holding the phone | Not kept by RunLime |
| **Lock-screen sheet** (Android) | Opens the emergency screen from the run notification without unlocking | As above, plus race medical details | Anyone holding the phone | While recording |
| **Emergency message** | A message that the runner sends. **Build 11** puts the street first and adds the time | Street, time, map link | Anyone who receives it | Held by the messaging app |
| **Emergency link** (**Build 11**) | Shows the runner's location in any browser | Street, time, map link | **Anyone who has the link** | 6 hours or until stopped. Answering "still needed" at 3 hours does not extend it. If not stopped, last street and time for 24 hours more |
| **Emergency contacts** | Saved people to message. One today, up to three in **Build 11** | Name, phone, relationship | The runner. Encrypted on the server | Until removed. If the contact asks us, we do it by hand in the pilot |
| **Race medical details** | Medical tent and a contact, entered by the organiser | Name and phone of a third person | **Public on race day**, and up to 12 hours after the start | **Build 11:** deleted 2 days after the race, on the server and on phones. Counted from the new date if postponed, or from the planned date if cancelled |
| **Check-in** | Confirms that the runner was at the race | Position rounded to about 100 m | Administrators | Until deleted. Failed tries: 30 days |

## Running, training and health

| Feature | What it does | Data | Who can see it | Where it is kept |
|---|---|---|---|---|
| **Run and walk recording** | Route, distance, pace, steps, calories | Exact route and times | The runner | RunLime's database |
| **Coach** | Training plans for fitness, weight loss or a race | Goal, age band, health answers, weight, height, check-ins | The runner | **Phone only**, encrypted |
| **Weight in the tracker** | Calorie estimates | Weight | The runner | **Phone only**. The calorie result is saved with the run |
| **Race plans, guided workouts** | Weekly plans and spoken cues | Plan and linked runs | The runner | **Phone only** |
| **Daily steps** | Daily totals. On Android, can use the phone's own sensor about every 15 minutes, also when the app is closed | Step counts | The runner | **Phone only**, up to 31 days |
| **Workouts and heart rate** | Shows recent workouts from Health Connect or Apple Health | Workouts and, if chosen, heart rate | The runner | Shown, then forgotten |
| **Monthly challenge** | Personal goal. Can show friends "I joined" | Account and month, only if turned on | Friends who also turned it on | Until turned off, or the month ends |
| **Heat guide, rain messages** | Weather suggestions | Position rounded to 11 km or 5 km | Open-Meteo | Phone, up to 12 hours |

## Community

| Feature | What it does | Data | Who can see it | How long |
|---|---|---|---|---|
| **Account and profile** | Sign-in by email code, Google or Apple | Email, date of birth, name, area, optional photo | By privacy setting. Date of birth is private | Until deleted |
| **Photos, comments, cheers** | Race galleries and profiles | Photos that may show other people | Followers, or everyone signed in | 12 months |
| **Chat** | One-to-one and groups of up to 25 | Messages and photos. Not end-to-end encrypted | People in the chat. Administrators only after a report | Until deleted. Reported copies: 12 months after closing |
| **Race times, leaderboards, badges** | Race activity only. No prizes | Name, time, distance | Everyone signed in, or followers | Until withdrawn |
| **Official results** | Published by the organiser | Names, bib numbers, times, including non-users | Everyone | Until removed |
| **Clubs and teams** | Membership, messages, group totals | Membership | Leaders see names. Totals hidden for small groups | Until the person leaves |
| **Organiser tools** | Race listing, exact totals, free Featured listing | Organisation contact details | Administrators. Totals: the race's team | Not limited |
| **Reports and moderation** | Report, block, review | Reports and decisions | Administrators | **No fixed limit yet** (question 19) |

## Running the service

| Feature | Data | Notes |
|---|---|---|
| **Usage counts** | Daily totals per feature | No link to a person or phone. On by default, with an off switch |
| **Support, feedback, survey** | Messages, optional screenshot, phone model | No location added |
| **Notifications** | Push token and message text | Sent through Expo and Google |
| **Data download** | Everything on the server for that person | Includes emergency contacts and 24-hour photo links |
| **Account deletion** | See D08 | **Not instant for everything:** files that fail, other phones, backups |
| **Backups** | Encrypted copy of the database, 30 days, stored with GitHub | **Not switched on yet** |
| **Consent records** | Version and date of each notice accepted | **Build 11** corrects how versions are checked and which account they belong to |

## Outside services

| Service | Purpose | What it receives | Where |
|---|---|---|---|
| Supabase | Database, sign-in, files | Account data | United States |
| Cloudflare | Website | Visits and internet addresses | Worldwide |
| Google (Gmail) | Sign-in codes, report alerts | Email address and code | To confirm |
| Google, Apple | Sign-in | Sign-in details | Worldwide |
| Expo, Google Firebase | Notifications | Push token, message text | United States, worldwide |
| OpenStreetMap (Nominatim) | Finds the street; venue search | Position to about 1 metre and internet address | Europe, to confirm |
| Open-Meteo | Weather | Rough position and internet address | Europe, to confirm |
| OpenFreeMap | Map pictures | Map area and internet address | To confirm |
| Google Maps | Opens a tapped map link | The position in the link | Worldwide |
| GitHub | Code and automatic checks. Encrypted backups when switched on | No readable user data | United States |

**Not used now:** crash reporting, paid subscriptions, card payments, advertising.
