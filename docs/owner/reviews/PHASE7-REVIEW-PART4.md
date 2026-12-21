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
