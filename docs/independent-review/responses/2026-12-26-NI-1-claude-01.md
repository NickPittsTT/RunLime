# NI-1, RL icon on notices, Main Reviewer (26 Dec 2026, 12:08 TT)

MAIN REVIEWER: PASS 96ad6eb269ae792828a7567fcaead90c9c469724

The owner has said yes to the merge and ONE APK (build 12) once the Independent Reviewer has also written PASS on this commit. Item 10 (lock screen) stays OPEN.

| Checked | Result |
|---|---|
| Size of the change | One commit directly on f9bea2f. In the app: one setting and one picture. The rest is tests and check scripts. Logo, app icon, splash, database, website and native patches are untouched |
| The picture | Identical to the file that the owner chose (same SHA-256) |
| Every notice | Read: race news, chat and reminders take it from the manifest; the run, Emergency, emergency link and rainy-day notices look it up by name |
| Android 14 and 16, 51968870495 and 51968872398 | Logs read, on this commit: 10 of 10 each. All five sizes in the APK. The four native patches are still in it |
| Screenshots | Looked at: RL is clear on the lock screen, in the list and in the top bar |
| Tests by me | The configuration test passes; it fails without the setting and without the file. Types clean |
| CI 51968868268 | Green |

**Emergency keeps red behind RL: accepted.** It sets it apart from the green ones.

**Not tested:** a real phone; the rainy-day and "Your phone closed RunLime" notices on an emulator. A phone maker may draw the circle differently.

## Build 12 on staging, checked at the same time

`main` is f9bea2f. Backup with restore test 51967643574: 108 tables, 2,870 rows match. Database deploy 51967988238: the one change, `smart_alerts_free`. Website deploy 51967988216 green. Build 11 against it, 51969925344: sign-in, calendar, notices and the emergency link pass; the run before it (51968645550) failed on steps of the new check script, which was corrected.
