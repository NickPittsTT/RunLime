---
title: Feature summary
version: pack-2026-12-14
---
# RunLime features that touch personal data

One line each, in plain English. "Pilot" means built for the January 2027 pilot; "Planned" means Phase 7, not built yet.

| Feature | What it does | Personal data involved | Who sees it | Status |
|---|---|---|---|---|
| **Age check (18+)** | Asks for a date of birth before sign-in; stops under-18s | Date of birth | Nobody else | Pilot |
| **Account and profile** | Sign-in by email code, Google or Apple; name, nickname, home area, optional photo and runner level | Email, names, area, photo | Others see name and level; photo per privacy setting | Pilot |
| **Private or Public account** | Private by default: followers need approval | Follow relationships | The people involved | Pilot |
| **Race calendar and RSVP** | Find races; say you're going, with a number of adults and children | RSVP status and counts | Organisers see totals only | Pilot |
| **GPS check-in** | Confirms you're at the race start, once, when you tap | Position rounded to about 100 m | Administrators (to resolve problems) | Pilot |
| **Run and walk tracker** | Records route, distance, time, pace, splits, steps, calories; the screen can be off | GPS route, steps; weight stays on the phone | Only you | Pilot |
| **Lock-screen stats** | Distance, time and pace shown in the recording notification | None extra | Anyone who can see your phone's screen | Pilot, if it passes the locked-screen check |
| **Voice coach** | Spoken updates and encouragement, made on the phone | None sent anywhere | Only you | Pilot |
| **Heat guide** | Pace and drinking suggestions from the current weather | Approximate position (town, or about 11 km) sent to Open-Meteo | Open-Meteo (weather provider) | Pilot |
| **Race photos** | Post photos to a race gallery (after a GPS check-in) and your profile; location data removed | Photos, which may show other people | Followers or everyone signed in, per privacy setting; never the public website | Pilot |
| **Cheers and comments** | One-tap reaction and comments on photos | Who cheered (stored, never listed), comment text | Count for viewers; comments for whoever sees the photo | Pilot |
| **Chat** | One-to-one and group chat (up to 25), text and photos | Messages and chat photos; not end-to-end encrypted | The people in the chat; administrators only on a report (reported messages plus up to 20 before) | Pilot |
| **Reports, blocks, moderation** | Report anything; block anyone; post-moderation with a 48-hour target | Reports, notes, audit log | Administrators | Pilot |
| **Community times** | Share a race time after a GPS check-in; speed checks | Time, tracked or typed in | Everyone signed in | Pilot |
| **Leaderboards, club boards, badges** | Opt-in; count race activity only | Distance and races from race-linked runs and confirmed results | Everyone signed in or followers, per board | Pilot |
| **Official results** | Organisers publish results; a runner can tap "This is me" | Names, bibs, categories and times of all finishers | Everyone, including the public website | Pilot |
| **Finisher card and sharing** | Card made on the phone; shared only through the phone's share sheet | Whatever the runner chooses to share | Whoever the runner shares it with | Pilot |
| **Sponsored finisher cards** | A sponsor's name and logo on the card for a chosen race | None sent to sponsors | As for the finisher card | Pilot (off by default) |
| **Notifications** | Follow requests, messages, race changes, reminders | Push token | Delivery providers (Expo, Firebase) | Pilot |
| **Support and feedback** | Contact form; feedback with an optional screenshot | Message, app version, phone type or model; no location | Administrators | Support: pilot. Feedback: being built (6.29) |
| **Pilot survey** | Optional questions, answered once | Answers, linked to the account to stop repeats | The operator | Being built (6.29) |
| **Usage counts** | Which features are used, as daily totals | None linked to a person; opt-out in Settings | Administrators | Being built (6.29) |
| **Pilot notice** | Notice and consent for pilot runners | Consent record and version | Administrators | Pilot |
| **Data download and account deletion** | Download everything; delete the account at once | All of the above | Only you | Pilot |
| **Organiser portal** | Organisers list races and pay by bank transfer | Organisation contact details, payment records | Administrators | Pilot |
| **Crash reports (Sentry)** | Reports app crashes | Device and crash details; no location | The operator | Planned (owner creates the account) |
| **Premium (RevenueCat, app stores)** | Optional subscription | Subscription status; never card details | The operator | Planned; off during the pilot |
| **Live location sharing** | Share live position during a run with chosen people | Real-time location | Chosen people | Planned (Phase 7) |
| **Health Connect / Apple Health** | Read or write workouts and health data | Health data | Only you | Planned (Phase 7) |
| **Training plans and guided workouts** | Structured plans and spoken workouts | Plan progress | Only you | Planned (Phase 7) |
