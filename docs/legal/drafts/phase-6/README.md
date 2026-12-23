> **Superseded 22 December 2026.** These texts are merged into the drafts in `docs/legal/` and `docs/legal/drafts/phase-7/`. Kept as history.

# Phase 6 legal drafts (not published)

**DRAFT FOR LEGAL REVIEW. Not legal advice.** These texts describe Phase 6 features (photos, cheers, comments, community times, leaderboards, finisher card, sharing) that are **not built yet**.

They are kept out of `docs/legal/*.md` on purpose. Those files are published to the website and the app, and describing features that don't exist would mislead pilot users. `scripts/sync-legal.ts` reads only the top level of `docs/legal`, so nothing in this folder is published.

When each feature ships, its text moves into the published document as a new version. Users accept the new Terms version before they can post photos or comments (Google Play requires Terms acceptance before user content).

| File | Becomes |
|---|---|
| `terms-phase-6.md` | Terms of Use §3 (replaced), new §3A, §9 addition |
| `privacy-phase-6.md` | Privacy Policy additions (§2, §3, §5, §6) |
| `community-guidelines.md` | New page `/legal/community-guidelines` |
| `moderation-policy-phase-6.md` | Moderation Policy changes |
| `upload-disclaimer.md` | The tick box shown at every photo upload |
| `chat-phase-6.md` | Chat additions to the Privacy Policy, Terms (§3B) and Community Guidelines (slice 6.27, message 2026-12-13-05; owner approval before the pilot) |
| `pilot-notice.md` | The pilot notice screen with `pilot_terms` consent (owner decision D11: the owner approves it before slice 6.0 ships) |

Overview and questions for the lawyers: `docs/legal/REVIEW-PACK.md`.
