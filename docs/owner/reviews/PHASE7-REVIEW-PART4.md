# Phase 7 review, Part 4 (Main Reviewer, 21 Dec 2026)

Scope: `claude/phase-7-integration`, `094664b..dcefa92` (C-61 to C-80), plus a look at C-82 (`f1d67ad`).
Verdict: **no blocker found in the code reviewed. Two safety/usability fixes wanted in build 10. Not yet a final pass**
(see "Still open").

## Checked
- Mobile jest 622/622 and shared vitest 464/464, run by me on `dcefa92`. CI green on `cad83f3` (run 50908321403). Confidence 0.95.
- Migrations 0900 to 1200: RLS, grants, friends-only challenge list (mutual follow, blocked hidden, cascade on deletion),
  emergency details readable by the public on race day only, write limited to the event team. 0.9.
- Emergency button and Android lock-screen sheet: never calls by itself (dial only), numbers 811 / 999 / 990, activity not
  exported, nothing else reachable without unlocking. 0.85 (read, not run on a phone).
- Morning rain notice: only fetches api.open-meteo.com, plan file removed at sign-out. 0.85.
- Website: app banner, Join the pilot, store link validated against play.google.com, emergency form saves through the
  permission-checked function. 0.85.
- Map replay: drawn from the route on the phone, pauses and gaps not drawn. Long-term Coach: yearly review holds no weight
  or calories. 0.8 (sampled, not every line).

## Findings

| ID | Severity | Finding | Wanted |
|---|---|---|---|
| MR7-11 | Fix before build 10 (safety) | Emergency screen, "Share my location with followers": the message sent holds only `runlime://live?id=…`, no position (`emergency.ts` `liveLinkMessage`). A follower who cannot open it learns nothing about where the person is. | Put `locationMessage` (nearest address and coordinates) in the same message as the link. If the position is not known yet, say so. |
| MR7-12 | Fix before build 10 | Live-share links use the custom scheme `runlime://live?id=…` (emergency screen and `LiveSharing.tsx`). WhatsApp and SMS apps generally do not make custom schemes tappable. | Send an https link on the website that opens the app (app link for `/live/…` plus a fallback page with no position on it). Access stays checked by the server. Needs the app link filter in this build. 0.85: confirm on the Redmi. |
| MR7-13 | Fixed by C-82 | A simultaneous repeat check-in returned a duplicate-key error (also on `main`). Found by the S09 trial run. C-82 reads correctly; its pgTAP 068 and CI still need to pass. | None beyond CI. |
| MR7-14 | Owner decision, before the pilot | The pilot app is signed with Expo's public debug key, and `assetlinks.json` names that fingerprint. Anyone could sign an app with the same package name that Android accepts as an update. Already in report 5 (listed under Phase 8). | Owner to decide whether to move to a private key before testers install. Credential change: owner approval only. |

Nit: the nearest address comes from OpenStreetMap; show the "© OpenStreetMap contributors" credit on both emergency screens.

## Still open before the final pass
- CI on the newest commit, and the Android emulator runs (emergency button, lock screen, replay, status bar).
- S09 load check with the full number of users, and confirmation that its test data was deleted.
- Real-phone checks on the Redmi (build 10 checklist). iOS: not tested.

---

# Part 4b (Main Reviewer, 21 Dec 2026, evening): `dcefa92..3f3f92d`

Verdict: **not a pass yet.** MR7-11, 12, 13 and 15 and Q1 are accepted in code. Two problems seen in the emulator screenshots.

## Accepted
- On `3f3f92d`, run by me: mobile jest 640/640, shared vitest 469/469, mobile tsc clean. CI green on `c896e83`; CI on `3f3f92d` was still running.
- MR7-11 / MR7-12: position and https link in one message; web page shows no position. Phone check still needed. 0.9
- MR7-15: one queue per account, each upload carries its own account's token, a run is saved for whoever pressed Start. 0.9 (read, and tests pass). The independent retest stays open.
- Q1: dot, follow, recentre, zoom. Read only; no emulator picture yet. 0.8
- S09 load check (run 50910402191): 200 runners, 345 requests in 108 s, median 114 ms, slowest 927 ms, 200 rows for 200 runners. The 24 errors are the double-tap error C-82 fixes (C-82 is not on staging yet). All test accounts, races and check-ins deleted; 4 audit log lines stay.

## Findings (emulator run 50908326032, commit `cad83f3`)

| ID | Severity | Finding | Wanted |
|---|---|---|---|
| MR7-16 | High. Owner decides if it goes in build 10 (it is the lock-screen part of Q2) | The Emergency and run notifications exist (ids 811 and 481756) and show in the unlocked panel, but **neither shows on the locked screen on stock Android 14 or 16**. Both use the location channel, created with `IMPORTANCE_LOW` (`LocationTaskService.kt` `prepareChannel`). Likely cause: Android lists these as "Silent" and keeps silent notifications off the lock screen (0.85, not proven). So the lock-screen Emergency sheet cannot be reached there. It does not explain the owner's report that the panel is empty too; that part of Q2 stays open. | A new channel id with default importance and no sound or vibration (an existing channel's importance cannot be raised by the app). Prove it with a lock-screen screenshot on 14 and 16. |
| MR7-17 | Fix before build 10 (safety) | On Android 16 Google's "Location Accuracy" dialog covered the emergency numbers. `useWhereAmI` calls `watchPositionAsync` without `mayShowUserSettingsDialog: false` (the default is true). | Never show that dialog from the Emergency screen; show the numbers and the best position available. Add a test. |
| MR7-18 | Test script | "run started" failed on 14 and 16 although the screenshots show a run recording; `run-live` and `run-summary` ids are not found by the emulator tool. Most later failures follow from this. **Not proven by this run:** notification removed at Stop, route replay, map views, run summary, focus programmes, spoken-cue audio. | Fix the script (visible text, or views that keep their id), then rerun. The run now in progress will probably fail the same way. |

## Still open before the final pass
MR7-17, the decision on MR7-16, a clean emulator run, CI on the final commit, signing key steps (D-14 A). iOS: not tested.
