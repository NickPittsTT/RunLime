# Phase 7 integration checklist (Claude Code)

Phase 7 is built by Codex on `codex/phase-7-logic` (message 2026-12-14-03). Claude Code builds no Phase 7 features. This
list is used **only after** the Main Reviewer has reviewed Codex's work and the owner has approved integration. Until
then the branch is not read for integration, merged or changed.

## Before merging
- [ ] Main Reviewer review recorded, and the owner's approval message ID noted here.
- [ ] `codex/phase-7-logic` is up to date with `main`; the merge into a Claude integration branch has no conflicts, or
      each conflict is listed with how it was resolved.
- [ ] No payments or billing code (billing stays a plan until Phase 8); every Premium feature sits behind its
      `premium.features.<id>` switch and shows "Premium (free during the pilot)".

## Owner checks from 2026-12-18-01
- [ ] **Training plans reachable** (§1): a beginner 5K plan ("First 5K") opens from the side menu **and** from a race
      page ("Train for this race"). Emulator screenshots of both paths, light and dark.
- [ ] **Daily steps** (§2), if Codex built it:
  - read-only, from Health Connect (preferred) or the phone step sensor;
  - the permission (ACTIVITY_RECOGNITION or Health Connect) is asked in context, with the reason shown, and a switch
    turns steps off;
  - steps are personal stats only (daily total, weekly chart, goal) and never count on leaderboards, club or team
    boards, or badges (`race_activity()` unchanged);
  - steps are never on public profiles;
  - the step count shows during a tracked walk or run;
  - the L7 Health Connect legal draft says what is read, where it is stored and how it is deleted;
  - the third-party services register and Privacy Policy are updated if a new service receives data.

## Tests and checks (all must pass before staging)
- [ ] Unit (shared vitest, mobile jest), typecheck, lint, app boundary check.
- [ ] pgTAP for every new table or function (RLS enabled, security baseline test updated on purpose only).
- [ ] Website end-to-end tests.
- [ ] Emulator flows: the Phase 6 run check (including part D, auto-pause on from Start), the graphics and photo
      screens, and new Phase 7 screens light and dark.
- [ ] Android permission check on the APK: still no background location; any new permission is listed with why.
- [ ] Staging deploy (database, functions, website), then the Expo APK with the usual scans, then RETEST.md.
