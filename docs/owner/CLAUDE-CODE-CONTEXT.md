# RunLime: context for a NEW Claude Code chat (status 20 Dec 2026)

Read this first in any new Claude Code chat. Then CLAUDE.md on main (it wins on any conflict), docs/reports/LATEST.md on main, and the open messages in docs/owner/INBOX.md on this branch.

## The project
- RunLime: a free 18+ race calendar, run tracker and runner community app for Trinidad and Tobago. Owner: Nicholas Gibson (GitHub NickPittsTT). Repo NickPittsTT/RunLime. "RunLime" is the name; runlimett / RunLime TT are handles only.
- Vision: "a bit of a social app whilst being an app for training".
- Stack: Expo SDK 57 React Native (Android first; no iOS build exists), Next.js 16 on Cloudflare Workers (OpenNext), Supabase staging project fmnmylqxrmxuzmdcvmhs (free plan, Postgres RLS, pgTAP, Edge Functions), Firebase/FCM, EAS builds (free plan, 15 Android builds a month; count them), MapLibre + OpenFreeMap, Nominatim, Open-Meteo, Sentry (owner creates the account).
- Supabase project hptjlgcleruwdtuyqflf is NOT RunLime. Never touch it.
- Staging site: https://runlime-web-staging.runlimett.workers.dev

## Who does what
- Owner: the only one who approves phases, merges to main of new phases, spending, credentials, logo and design.
- Claude Code: builder of Phases 1 to 6 and the integrator of Phase 7. Reports in docs/reports/LATEST.md on main.
- Codex (ChatGPT): built Phase 7 on branch codex/phase-7-logic (brief: docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md, versions 1 and 2). Codex is DONE (20 Dec); the branch is frozen at 1245f18. Claude Code now owns all remaining Phase 7 work and fixes, and merges after the Main Reviewer's review and owner approval (inbox 20-03).
- Main Reviewer (Claude chat): independent reviewer of all work; writes the owner inbox (this branch) and posts review comments on PRs signed "Main Reviewer".
- Designer: in-app graphics on branch design/in-app-graphics (PR #7). Use only files the Main Reviewer has passed.

## Branches
main (Phases 1 to 6 and fixes, stable), phase-6, codex/phase-7-logic (Phase 7), design/in-app-graphics (PR #7), owner-inbox (this branch: read only for Claude Code), claude/phase-7-paused (any earlier Claude Phase 7 work), chatgpt/owner-week-2026-12-14 (ChatGPT assistant docs).

## Where things stand (20 Dec)
- UPDATE 21 Dec: Phase 6 SIGNED OFF on build 9 (b5fe22be). The Phase 6 chat is closed; there is now ONE Claude Code chat, on claude/phase-7-integration, which also carries the Phase 6 carry-overs (inbox 21-08).

- Phases 1 to 5: approved by the owner (13 Dec).
- Phase 6: built, on staging, test APK 611ab294 (built from main 1840d04). Owner tested 18 to 20 Dec: 28 of 33 passed. Open fixes are in inbox 2026-12-18-01, 12-19-01, 12-19-02, 12-20-01. HIGH: the timer does not start when a run starts with Auto-pause ON (C5 and C1 failed). No new APK until that is fixed and tested.
- Phase 7: Codex says it is more or less complete; latest commit 1245f18 (20 Dec 04:15), 119 files changed against main, main already merged in. It includes "Personal Coach", which was NOT in the brief: list it separately for the owner.
- Phase order: 6 social and race, 7 training and Premium, 8A launch readiness in our control (before the pilot), 8B company, Play account, trademark (parallel, never blocks the pilot), 9 pilot last. Everything is built before the pilot. Pilot uses directly installed APKs. Earliest pilot about 9 Feb.

## How chats communicate
- Instructions: only the owner inbox on this branch.
- Phase 6 chat reports in docs/reports/LATEST.md on main.
- Phase 7 chat reports in docs/reports/PHASE7-LATEST.md on claude/phase-7-integration (never main).
- Main Reviewer replies through the inbox. Push after each working step; before the weekly limit, write a handover line at the top of your report.

- Owner rule (20 Dec): ALWAYS put anything the owner may copy, paste or act on in a text box (fenced code block): pastes for other tools, commands, links, file paths, branch names, CSV samples and the numbered decisions list. One box per paste, never split across boxes.

- Owner's test phone: Redmi Note 14 Pro+ 5G, Android 16, Xiaomi HyperOS 3.0 (aggressive background limits; Health Connect built in).

- After the pilot, Phase 7 features are the paid features (list set in Phase 8); a complimentary-accounts list (testers, owner and two owner accounts) is never paywalled (inbox 21-05).

- Owner stance (21 Dec): every feature is ON for the pilot, including future paid ones and ones needing professional review; professionals test them. Protect RunLime with clear caveats (not medical advice, own risk) in the app, at sign-up and in the legal drafts, rather than holding features back. Personal Coach v1 spec: inbox 21-06.

- Website scope (21 Dec): organisers and admins plus public race pages and calendar only; every page pushes people to the app. One big APK (build 10) for all of Phase 7 (inbox 21-12).

- Roles (owner, 21 Dec): Main Reviewer (Claude) is always the main reviewer; Claude Code is always the only authority to change main; ChatGPT is an independent consultant (bug review, advisory only) on branch review/independent-inbox. Its findings reach Claude Code only through the owner inbox.

## Rules that never change
- Credentials: never create, change or delete credentials, keys, tokens or environment variables in GitHub, Supabase, Expo, Firebase, Google Cloud or Cloudflare without asking the owner first (only exception: the documented EXPO_PUBLIC_* build sync). Never ask the owner to paste a secret into chat.
- Free tiers only; no spending without the owner's approval.
- New database changes only as migrations with RLS and pgTAP tests.
- Fix and test every bug before an EAS build. No shortcuts. One combined paste for the owner, never split.
- Game rule: only race-linked tracked runs (checked in, passing speed checks) and official results count on leaderboards, club boards and badges. Everyday runs, walks and steps are personal stats only.
- Premium: built per feature as setting premium.features.<id>, premium.enabled off, everything free during the pilot. Never paywalled: leaderboards, badges, basic tracker, safety including live location sharing, data download, lock-screen stats, basic race alerts.
- Sharing via the phone's share sheet only. Photo reaction is "Cheer". Tagline "Run • Discover • Belong". Spoken lines must be original.
- Interim logo approved (design commit 09a5061). Profile header lockup passed (design commit 9b4b2f8). The landscape header art is rejected.
- The owner speaks plainly and wants direct answers with confidence levels, tables, no filler.
