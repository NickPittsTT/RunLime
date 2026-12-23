Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Legal review routing sheet

For the Main Reviewer and Nicholas's certified Trinidad and Tobago lawyer. Internal review only. This sheet neither replaces the policies nor approves a waiver. All links below refer to the audited tree. The owner should record the text actually served, its effective version and which users acknowledged it before relying on a draft.

## Compare the three sets

1. [Policy inputs](../../legal/README.md) feed the [publishing script](../../../scripts/sync-legal.ts). The web pages query published rows and [identify drafts](../../../apps/web/src/components/LegalBanner.tsx). The app uses [web links](../../../apps/mobile/src/lib/legalLinks.ts). The audit does not certify live database contents.
2. The [14 December feature summary](../../legal/lawyer-pack-2026-12/source/01-FEATURE-SUMMARY.md) describes Phase 7 as planned. Keep that pack as historical evidence. It needs the current features and processing purposes before final review.
3. Compare the [Phase 6 supplements](../../legal/drafts/phase-6/README.md), [Phase 7 Privacy additions](../../legal/drafts/phase-7/PRIVACY.md) and [Phase 7 Terms additions](../../legal/drafts/phase-7/TERMS.md) with the current nine documents. The supplements are outside the publishing inputs.

## Decisions to return

Policy | Review question | Related findings
---|---|---
[Privacy](../../legal/privacy-policy.md) | Who sees a precise snapshot, live position, emergency contact and challenge membership? Which data stays on a phone, reaches a provider or is uploaded? | FA-04–06, 09–14, 17, 21
[Terms](../../legal/terms-of-use.md) | Which versions and optional purposes are accepted, and what happens offline or after refusal? Does the pilot accurately distinguish free features from future commercial terms? | FA-07–08, 16
[Health](../../legal/health-disclaimer.md) | Do readiness screening, stop and resume, recovery sessions, estimated calories, emergency limits and medical warnings match tested behaviour? | FA-01–04, 10, 17, 22
[Deletion](../../legal/account-deletion.md) | Which records become inaccessible immediately, which are purged later, and how are temporary exports, unresolved jobs, offline devices and backups handled? | FA-09–15
[Support](../../legal/support.md) | Are operator, privacy and complaint contacts complete and verified? Is there a workable remedy for missing history, withdrawal and failed deletion? | FA-11–16, 18
[Refunds](../../legal/refund-policy.md) | Is the absence of pilot payments clear, including free Featured placement and cancellation? | FA-16, CX-19/20
[Community times](../../legal/community-times-notice.md) | Can users tell private workouts, public results, club aggregates and opt-in activity apart? | FA-11, 21
[Moderation](../../legal/moderation-policy.md) | Do the published terms cover current photo, message, feedback and report handling, including retention and appeals? | FA-13, 16, 21
[Child safety](../../legal/child-safety-policy.md) | Are the 18+ rule, reports involving children, escalation channels and evidence handling consistent with actual practice? | FA-16

Also reconcile the [pilot notice](../../legal/drafts/phase-6/pilot-notice.md), [activity acceptance](../../../supabase/migrations/20261221000400_coach_activity_notice.sql), [service register](../../operations/THIRD-PARTY-SERVICES.md) and [store checklist](../../legal/STORE-REQUIREMENTS.md). Review regional processing, legal bases, optional permissions and the current legal and platform requirements. Have the trainer verify the behaviour underlying the health statements.

For each decision please return the source and version reviewed, correction or reason for retaining it, any requirement for fresh acceptance, outstanding evidence and the reviewer's dated decision. Keep internal comments out of runner-facing text. Preserve the existing version history and draft labels until formal approval.
