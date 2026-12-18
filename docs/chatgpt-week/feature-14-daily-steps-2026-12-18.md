Prepared by ChatGPT for Nicholas, 2026-12-18. DRAFT: awaiting Main Reviewer review (Friday).

# Phase 7 Feature 14 — Daily Activity & Step Tracking
## Owner decision and scope
On 18 December 2026 Nicholas expressly agreed to the proposed Feature 14 and asked that it be recorded on GitHub and handed to Codex. This is the narrowly scoped owner request to extend the original V2 feature list and its Health Connect exercise/distance/heart-rate-only scope to **steps**. Main Reviewer review, independent review and Nicholas's final integration approval still apply. It does not authorise other health data, new dependencies, new services, spending or deployments. The original Codex V2 rules remain in effect except for this specific proposed scope extension. Reference: owner-inbox/docs/owner/CODEX-PHASE7-BRIEF-2026-12-14.md.

## Purpose
Make RunLime useful daily to adults who walk, run casually or do not have an upcoming race. Provide an ordinary personal step counter without requiring the user to start a GPS workout. Do not copy another app's UI or assets.

## MVP — requested for Android pilot
- Extend the existing native Health Connect integration with read-only step access, subject to device capability and explicit optional permission. Prefer the platform's deduplicated aggregation rather than summing raw overlapping phone/watch samples; verify actual behaviour and document any limits. Do not add dependencies or permissions unrelated to this feature. If existing tooling cannot support a requirement under V2, document a blocker for the owner/Main Reviewer instead of bypassing the rules.
- Daily personal step total, customisable positive daily step goal, progress and remaining steps, and daily/weekly/monthly history. Clearly distinguish unavailable, denied, stale, partial and actual zero data. User chooses a goal; do not present a universal step target as medical advice. Dates and resets use America/Port_of_Spain consistently.
- Automatic updating from connected sources where supported even when a GPS workout is not recording. Refresh on opening/resuming the app. Do not promise continuous background collection or updates unless implemented and tested; no new step collection service or persistent background permissions without separate review. No invented steps from GPS distance; no counting the same activity both through the tracker and platform imports. Device/provider limitations must be visible.
- Display estimated walking distance only when a reasonable, clearly labelled method/source exists; distinguish total daily step-derived distance from measured workout distance. Otherwise omit it.
- Optional goal reminders/milestones through existing approved notification mechanisms if feasible; opt-in, no new push service, no precise activity data in notification payloads, and no race badges.
- Use existing design tokens and accessible light/dark presentation; place step activity in existing personal activity/stats navigation without redesigning the app.
- Assess iOS HealthKit compatibility and document a proposed integration path and permissions. Android pilot comes first; do not claim iOS support or introduce an unapproved dependency. Advanced integration of daily steps into personalised coaching is a candidate for later scoped work; do not alter training-load calculations on the basis of step totals alone.

## Free/Premium and data boundaries
- Basic daily steps, custom goal and basic history are proposed permanent-free features. Advanced trends, personalised walking programmes and coaching integration can be future premium candidates only; no implementation of new paid programmes in this slice.
- All available features are free in pilot. No paywall, payment or trial countdown; preserve V2 pilot defaults and existing free floor.
- Private personal activity only: never feed race leaderboard, club/workplace race totals, race awards or achievement badges. No step competitions in this slice.
- Default to device-local display and minimal storage (if needed, only private daily aggregate and goal); no raw health records, server upload, public/share exposure, telemetry or advertising use. Respect revocation, account isolation, sign-out and deletion; do not request write access. Document storage and retention; no silent reuse of health data for coaching.
- Update draft legal and Android Play health-permission documentation for steps and any related permission needs. No publishing legal text or changing store settings. No medical/weight-loss/health-benefit claims.

## Acceptance evidence
1. Unit tests: empty data/no permission vs true zero, goal boundaries, over-goal progress, TT midnight/week/month/year/leap-day boundaries, duplicate/overlapping platform sources, stale/offline data, invalid/negative inputs, timezone changes, account switch and restoration. Do not fabricate data in production UI.
2. Android native build/device validation: supported and unsupported devices; permission grant, deny, revoke and regrant; phone and compatible watch overlap when available; real daily steps without active workout; app foreground/background/kill/restart behaviour; source/provider absence and refresh. Compare against the platform's aggregate and explain discrepancies. No claims of verified tracking if hardware unavailable.
3. Regression: tracker and voice coaching unchanged, race totals/badges isolated, free pilot accessible. No new migrations unless essential and then follow V2 timestamp/RLS/pgTAP policies. Verify no health uploads/logs; privacy and account boundaries. Existing suite, typecheck, lint and applicable database/E2E commands. Record exact commands/results, blockers and unexecuted checks.
4. Update docs/phase-7/codex/README.md, INTEGRATION.md and applicable health/legal drafts; describe files, permission changes, limitations, test evidence and screenshots if possible. Respond separately to all outstanding CX findings in RESPONSE-CX.md; Feature 14 does not close or supersede any existing finding.
5. Work only on codex/phase-7-logic, merge main daily, do not touch main, phase-6, owner-inbox, design branches, CI, CLAUDE.md, credentials, published legal or logo. No PRs, new dependencies, spending, outside services, EAS builds or billing. If clinical/legal/platform-policy choices or scope changes are needed, escalate rather than assume. Submit exact commit SHA for independent re-review; Main Reviewer and owner still gate integration.

## Priority
Remediate the outstanding Phase 7 review findings in parallel with this narrowly scoped owner request only where feasible; do not trade away verification or delay disclosure of blockers for Feature 14. All previous CX findings remain on the status register. No claim of pilot readiness until release gates are satisfied.
