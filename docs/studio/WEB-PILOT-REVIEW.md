# Pilot website — independent review handover

Status: partial implementation, unapproved. Issue #8. No merge or deployment before Claude and Nicholas approve the exact revision and all artwork/copy.

## Implemented
- Responsive homepage hero, spaced actions, runner and organiser onboarding only.
- Distinct organiser and internal administration labels; existing server auth/MFA and data access preserved.
- Existing app-aligned calendar and event-specific registration, media, sponsor and contact links retained. No My Stride duplication.

## Outstanding / review gates
- Obtain approved standalone STRIDE v3 logo and imagery from design workstream; current wordmark is temporary. Verify artwork rights and approve every public-facing phrase.
- Implement grouped navigation and selected-tab persistence where needed; verify on Android and iOS. Current navigation wraps rather than introducing horizontal reset.
- Verify organisation location schema before adding a field; mobile regions query uses shared regions table, but existing organisation forms do not have a location column. No migration in this submission.
- Real-time admin alerts: use authenticated, RLS-constrained event subscriptions or invalidation with polling fallback, explicit stale/disconnected state, persistent read state, record links and child-safety priority. Existing counts are request-time only; do not label them live. Requires security and load tests.
- Marketing Studio: approval-bound drafts and manual exports first; no credentials, publishing, or spend authorized. Official API eligibility and costs require verification.
- Run typecheck, lint, build and regression tests; verify layout at 320/375/768/1440px, keyboard focus, event status and external registration, organiser isolation and admin MFA. No tests executed by this author.

## Reviewer assignment
Review changed code and wording, verify no regression, document findings against immutable commit SHA in GitHub. Owner approval separate. No authorization to merge.
