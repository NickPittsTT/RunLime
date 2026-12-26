Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# L7 · Proposed privacy additions

Unpublished. For legal and owner review before use. RunLime is for people aged 18 and over.

## Your sign-in and profile on the phone (B12-3)

Wording approved by the owner, 26 Dec 2026. Not published yet. In the published policy it replaces "It keeps your sign-in securely on your device."

> It keeps your sign-in and a copy of your own profile on your phone, encrypted, so that RunLime also opens without a connection. The copy is removed when you sign out or delete your account.

## Private training

Your race plan uses the race, your choices and the runs available to the app. A saved run started from a plan links to its outing. You can also link or unlink a saved run yourself. We use moving time from your available recorded runs, including unlinked runs, on the date you started them in Trinidad and Tobago. We keep the plan inputs and linked run identifiers in secure storage on this phone until you remove them or sign out. Plan links do not sync between phones. If you delete a run, its duration no longer counts once it leaves the available history. You can remove its remaining link from the plan. Guided workout progress stays with your current recording on the phone. The normal rules for saving and deleting runs still apply. Pace bands, trends and estimates are calculated privately. Training, imported workouts and streaks do not count towards public boards or badges.

## Live position

Sharing starts only if you choose approved followers and start sharing during a run. RunLime processes your account, selected accounts, a link identifier, expiry and the most recent position and time. The live service replaces the previous position on each update. It does not build a route history. Only selected, signed-in followers with the link can read the position. A recipient could still save or share what they see. Use people you trust.

The link continues during pauses. Tap Stop sharing or end the run to stop updates. The server removes the live entry on receiving the stop request. If the phone loses signal or GPS, your followers keep seeing your last position and the time it was sent, marked as not current, and sharing resumes when the phone reconnects (MR7-01, 21 Dec 2026). After two minutes without a position, RunLime shows you a notification on your phone. Access ends when you stop sharing or after four hours in total. Expired entries cannot be read and are scheduled for deletion every minute. A copy already seen by a recipient cannot be withdrawn. The route you choose to save privately is separate.

The phone share sheet sends the link through the app you select. That app may retain the message under its own terms. To display the map, OpenFreeMap receives tile requests. Your IP address and the requested area and zoom may reveal the approximate location being viewed. Link messages do not include coordinates. Live sharing needs a working connection. It is not an emergency service.

## Daily steps and watch workouts

You decide separately whether to read steps and whether to view recent workouts from Health Connect on Android or Apple Health on iPhone. Connect only a device that holds your own data. The operating system may keep permission after you leave RunLime. Review or withdraw access in your phone’s health settings. Apple may show no readable records if you decline access.

RunLime asks for daily totals from the platform. A connected phone or watch can update them without a GPS outing. The steps screen reads up to 30 days on opening and while visible. With Health Connect or Apple Health, RunLime does not record steps in the background. The default refresh is every five minutes and on return. Totals can be incomplete or change after a sync. We use Trinidad and Tobago dates. Your chosen goal and connection preference are stored separately for your account in secure storage on the phone. Disconnect and clear goal removes these preferences. RunLime also requests removal at sign-out, including during account deletion. A device storage failure can prevent removal.

On an Android phone without Health Connect, or if you decline Health Connect, you can choose this phone’s step sensor instead. Android then asks for “Physical activity” access. While steps are on, RunLime takes a reading of the phone’s step counter about every 15 minutes, also in the background, using Android’s scheduled work (WorkManager). It does not use location for this. The readings (time, counter value and the phone’s last restart time) stay in app storage on this phone that is excluded from backup, for up to 31 days, and are turned into daily totals on the phone. They are never sent to RunLime’s servers. Days the phone was off or restarted are marked partial. Turn steps off and clear stops the background reading at once and deletes the readings. Signing out, switching account and account deletion do the same. You can also withdraw “Physical activity” access in Android settings.

Viewing workouts reads recent running and walking sessions and their distance. Choose the separate heart-rate option to include those readings for that view only. **Heart rate (MR7-06, owner message 2026-12-21-13):** RunLime asks for heart-rate access only when you choose that option on the workout import screen, never with daily steps or the plain workout view. Heart-rate readings are read on your phone, shown only to you, not uploaded or stored by RunLime, and never used for Coach, leaderboards, live sharing, notifications or crash reports. Basic viewing skips heart-rate readings even after a previous grant. The default period is 14 days. RunLime shows one summary for overlapping workouts, favouring the longer session. Heart-rate bands count readings. We do not calculate time in a band. You can clear the results or close the screen.

Health readings and daily totals are processed in memory. RunLime does not retain imported workout records or daily totals in your account, write back to the health provider or use these data for coaching, leaderboards, race awards, advertising, usage counts or sharing. Clearing RunLime data does not change your original records.

## Checks for counsel before publication

Verify that map-provider retention, crash reports, OS previews, backups and database recovery logs match the final disclosures. A deleted live row can still exist in a backup. No guaranteed backup purge interval has been verified. Confirm deletion handling on restore, Keychain persistence and local storage failure notices. Native health flows and database deletion are awaiting device and local database tests. Confirm the step-sensor wording (background reading every 15 minutes, on-phone storage for 31 days, deletion on the off switch, sign-out and account deletion) after the real-phone check.

**Lawyer question 29, extended (owner message 2026-12-21-16).** Question 29 in the December pack asks whether RunLime's use of Open-Meteo's free, non-commercial service is "commercial". Since that pack, Coach's rainy-day and thunderstorm messages also use Open-Meteo, with the same rough-position approach. The same answer should cover both uses. If the answer is "commercial", RunLime moves to Open-Meteo's paid plan or another provider before launch (owner approval needed for any spending).

## Alerts, appearance, music and community

Smart alerts use the areas and distances you saved, without checking your current position. New listings and closing reminders have separate switches. Notifications use the existing inbox and push service. Phone banners can be visible to others. You can turn off club alerts in notification settings.

Profile styles and a selected earned badge follow your profile and badge privacy choices. Shared finisher cards can leave RunLime through the phone share sheet. A music shortcut opens your selected player without sending your run details. The player's own terms apply.

Club and workplace summaries use qualifying race activity from approved members who opt in to boards. The new club and team dashboard withholds small groups and shows ranges for races, entries and distance. Separate race boards can still show more detail. The event insights panel shows exact counts to the event team (see Event insights for organisers below). Existing public RSVP totals are separate. These features do not give employers, clubs or organisers access to your private training, live positions, routes or heart rate.

## Personal Coach · DRAFT for counsel review (Claude Code, 21 Dec 2026, owner message 2026-12-21-06)

Replaces the earlier "Personal Coach · proposed only" draft. Personal Coach is switched on for the pilot.

**What Coach stores.** Your goal, days and minutes, what you can do now, your age band, and, if you give them, your weight, height and goal weight; your answers to the readiness questions and whether you confirmed you checked with a doctor or accept the risk; the outings you mark as done and how each felt; your weekly check-ins, including any weight you enter; the date and version of the Coach notice you accepted; and the plan Coach works out from these.

**Where, and who sees it.** Only on your phone, encrypted with the phone's secure storage and excluded from the phone's backup. It is never sent to RunLime's servers, and so never reaches RunLime staff, admins, clubs, organisers, other people, crash reports, usage counts, logs, notifications, share cards or the data download from your account. Your weight trend is shown only to you, on the Coach screen. The data does not move to a new phone.

**Why.** To work out and adjust your plan. Weight and height are used on the phone to choose a gentler start, to estimate calories and to show a note if your weight falls quickly or below a healthy range. A body mass index is never shown or stored.

**Coached sessions (owner message 2026-12-21-09).** When you start a Coach session, the run screen speaks and vibrates the session's cues on your phone. The outing you save is linked to that day of your plan on your phone only, together with your answer to "How did that feel?" and any swap you chose ("Walk instead today", "Run/walk instead today"). The outing itself is saved to your account as any other outing; the link to Coach and your feel answer are not.

**Rainy-day and thunderstorm messages (owner messages 2026-12-21-16 and 2026-12-21-17).** To tell you when rain or a thunderstorm is expected around your training time, the app asks the weather service Open-Meteo for the hourly forecast near you. It sends only a **rough position**: your phone's last known position rounded to about 5 km, and only if you have already allowed location for RunLime (it never asks for location just for this). Otherwise it sends the centre of the home area on your profile. Open-Meteo also receives your phone's internet address, as with any web request. Nothing else is sent: no account, name, plan, Coach answers or training details. The forecast is kept on your phone for up to an hour (up to 12 hours if you are offline) and is not stored on RunLime's servers. Whether you have treadmill or gym access, your usual training time and the morning notification setting are Coach answers and stay on your phone like the rest. The morning notification is scheduled on your phone; its lock-screen text names no training details. You can switch it off on the Coach screen. If daily steps use the phone's own step sensor, the same 15-minute background reading also checks the forecast once on a training morning. For that, RunLime keeps a small file on your phone (not in backups) with your next training dates for up to 7 days, the rough position and the message texts, and no other plan details. It is removed when you switch the message or steps off and next open RunLime, when you delete your Coach data, and when you sign out.

**After 6 months, milestones and yearly review (owner message 2026-12-21-11).** Coach also keeps on your phone: sessions you log (type, minutes and how they felt), the programmes you finished, your weekly weights by date, personal milestones if you turn them on, and the monthly challenges you join. These follow the same rule: only on your phone, only for you. The "Your year with RunLime" picture shows totals only (active days, outings, km, time, busiest month) and never weight or body data. It leaves your phone only if you press Share and choose where it goes.

**Monthly challenge, friends.** Joining a challenge sends nothing. If you turn on "Let friends see I joined", RunLime's server stores your account and the month. People you follow who follow you back, and who turned it on too, then see your name and photo in the list for that month. They never see your progress. Switching it off, leaving the challenge or deleting your account removes the entry; otherwise it is removed after the month ends. It is included in your data download. "Delete my Coach data" clears the phone only, so switch this off separately.

**Your control.** "Delete my Coach data" on the Coach screen removes it at once. It is also removed when you sign out, switch account or delete your account. "Export my Coach data" makes a file you can save where you choose; that copy is then yours to keep or delete.

**What RunLime's servers hold.** Only that you accepted the activity notice ("training plans, Coach and activity features are general suggestions, not medical advice") and its version and date, as part of your account's consent records. These are included in your data download and removed when you delete your account.

Questions for counsel: (1) Weight, height and readiness answers are health data. As they never leave the phone, is RunLime a data controller for them under the Data Protection Act 2011, and is explicit consent still needed? (2) Is the export (a file the person saves themselves) adequately described?

## Event insights for organisers (owner decision MR7-03, 21 Dec 2026)

The event team (the organiser or an admin of that event) sees exact numbers of adults going, maybe and check-ins for their own event, from one person upwards. These are counts only, with no names. Counted race entries still withhold small groups and show ranges. Club and team dashboards still withhold groups under five and show ranges.

## Emergency button · DRAFT for counsel review (Claude Code, 21 Dec 2026, owner message 2026-12-21-12)

**Your position on the Emergency screen.** While that screen is open, RunLime uses your phone's location to show where you are. To show the nearest address, the app sends the position (to about 1 metre) to OpenStreetMap's address service, Nominatim, which also receives your phone's internet address, as with any web request. No account, name or run details are sent. RunLime's servers do not receive or keep this position, and nothing is sent when the screen is closed. Without a connection only the coordinates are shown.

**On the lock screen.** While a run is being recorded, a notification lets anyone holding your phone open the emergency numbers and your position without unlocking it. This is deliberate, so that a helper can use it. It shows no name, run, profile or messages.

**Sharing.** "Share my location with followers" starts live sharing as described under Live position. "Send my location by message" puts your position into a message that you send yourself.

**Race-day contacts.** An organiser can enter a medical tent location and an emergency contact name and phone number for a race. They are public on race day only: in the app and on the race's web page, to anyone. On other days only the race's own team can see them. Your phone keeps a copy for up to 14 hours so it works without signal. The organiser can change or remove them at any time, and they are removed with the race.

**Race links.** Opening a race link on a phone with RunLime installed opens the app. To confirm that the link belongs to RunLime, Android checks a public file on our website; this sends us nothing about you.

Questions for counsel: (1) Is the position sent to OpenStreetMap adequately described, and is the user's own action (opening Emergency) a sufficient basis? (2) The race contact is personal data of a third person entered by the organiser: is the organiser's confirmation enough?
