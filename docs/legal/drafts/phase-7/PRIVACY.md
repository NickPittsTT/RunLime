Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# L7 · Proposed privacy additions

Unpublished. For legal and owner review before use. RunLime is for people aged 18 and over.

## Private training

Your race plan uses the race, your choices and the runs available to the app. A saved run started from a plan links to its outing. You can also link or unlink a saved run yourself. We use moving time from your available recorded runs, including unlinked runs, on the date you started them in Trinidad and Tobago. We keep the plan inputs and linked run identifiers in secure storage on this phone until you remove them or sign out. Plan links do not sync between phones. If you delete a run, its duration no longer counts once it leaves the available history. You can remove its remaining link from the plan. Guided workout progress stays with your current recording on the phone. The normal rules for saving and deleting runs still apply. Pace bands, trends and estimates are calculated privately. Training, imported workouts and streaks do not count towards public boards or badges.

## Live position

Sharing starts only if you choose approved followers and start sharing during a run. RunLime processes your account, selected accounts, a link identifier, expiry and the most recent position and time. The live service replaces the previous position on each update. It does not build a route history. Only selected, signed-in followers with the link can read the position. A recipient could still save or share what they see. Use people you trust.

The link continues during pauses. Tap Stop sharing or end the run to stop updates. The server removes the live entry on receiving the stop request. If the phone is offline, the last position may remain visible briefly. By default access ends after 45 seconds without a fresh position or four hours in total, whichever comes first. Expired entries cannot be read and are scheduled for deletion every minute. A copy already seen by a recipient cannot be withdrawn. The route you choose to save privately is separate.

The phone share sheet sends the link through the app you select. That app may retain the message under its own terms. To display the map, OpenFreeMap receives tile requests. Your IP address and the requested area and zoom may reveal the approximate location being viewed. Link messages do not include coordinates. Live sharing needs a working connection. It is not an emergency service.

## Daily steps and watch workouts

You decide separately whether to read steps and whether to view recent workouts from Health Connect on Android or Apple Health on iPhone. Connect only a device that holds your own data. The operating system may keep permission after you leave RunLime. Review or withdraw access in your phone’s health settings. Apple may show no readable records if you decline access.

RunLime asks for daily totals from the platform. A connected phone or watch can update them without a GPS outing. The steps screen reads up to 30 days on opening and while visible. With Health Connect or Apple Health, RunLime does not record steps in the background. The default refresh is every five minutes and on return. Totals can be incomplete or change after a sync. We use Trinidad and Tobago dates. Your chosen goal and connection preference are stored separately for your account in secure storage on the phone. Disconnect and clear goal removes these preferences. RunLime also requests removal at sign-out, including during account deletion. A device storage failure can prevent removal.

On an Android phone without Health Connect, or if you decline Health Connect, you can choose this phone’s step sensor instead. Android then asks for “Physical activity” access. While steps are on, RunLime takes a reading of the phone’s step counter about every 15 minutes, also in the background, using Android’s scheduled work (WorkManager). It does not use location for this. The readings (time, counter value and the phone’s last restart time) stay in app storage on this phone that is excluded from backup, for up to 31 days, and are turned into daily totals on the phone. They are never sent to RunLime’s servers. Days the phone was off or restarted are marked partial. Turn steps off and clear stops the background reading at once and deletes the readings. Signing out, switching account and account deletion do the same. You can also withdraw “Physical activity” access in Android settings.

Viewing workouts reads recent running and walking sessions and their distance. Choose the separate heart-rate option to include those readings for that view only. Basic viewing skips heart-rate readings even after a previous grant. The default period is 14 days. RunLime shows one summary for overlapping workouts, favouring the longer session. Heart-rate bands count readings. We do not calculate time in a band. You can clear the results or close the screen.

Health readings and daily totals are processed in memory. RunLime does not retain imported workout records or daily totals in your account, write back to the health provider or use these data for coaching, leaderboards, race awards, advertising, usage counts or sharing. Clearing RunLime data does not change your original records.

## Checks for counsel before publication

Verify that map-provider retention, crash reports, OS previews, backups and database recovery logs match the final disclosures. A deleted live row can still exist in a backup. No guaranteed backup purge interval has been verified. Confirm deletion handling on restore, Keychain persistence and local storage failure notices. Native health flows and database deletion are awaiting device and local database tests. Confirm the step-sensor wording (background reading every 15 minutes, on-phone storage for 31 days, deletion on the off switch, sign-out and account deletion) after the real-phone check.

## Alerts, appearance, music and community

Smart alerts use the areas and distances you saved, without checking your current position. New listings and closing reminders have separate switches. Notifications use the existing inbox and push service. Phone banners can be visible to others. You can turn off club alerts in notification settings.

Profile styles and a selected earned badge follow your profile and badge privacy choices. Shared finisher cards can leave RunLime through the phone share sheet. A music shortcut opens your selected player without sending your run details. The player's own terms apply.

Club and workplace summaries use qualifying race activity from approved members who opt in to boards. The new club and team dashboard withholds small groups and shows ranges for races, entries and distance. Separate race boards can still show more detail. The new event insights panel withholds small groups and shows larger counts in ranges. Existing public RSVP totals are separate. These features do not give employers, clubs or organisers access to your private training, live positions, routes or heart rate.

## Personal Coach · proposed only, unavailable during review

You can preview a week using your goal, preferred days, usual weekly minutes, available time and optional feedback. For a Monday outing, you can confirm whether you rested last Sunday. That choice applies only to this week. A schedule requires a current check for competing race plans. You can separately choose to use your synced RunLime outings from last week and this week for a single preview. This requests account and outing identifiers, activity type, start and finish, moving and elapsed time and review status. If complete sync cannot be confirmed, the history preview is withheld. A change to the schedule or activity records can clear the preview. The preview does not request GPS routes, body measurements, calories, steps or imported health data.

Your choices and preview are held in memory. Clear the preview to withdraw history access. Pausing or leaving the foreground also clears that preview. Leave and clear Coach to remove your inputs. Your original outings stay in your account until you delete them. Changes to saved outings appear on the next preview. Ordinary server processing of the requested records still applies.
