# Graphics designer handover — 2026-12-10
## Owner decisions
Balanced modern/premium visual personality; support both light and dark modes. Dedicated graphics branch and documents; independent reviewer separate from designer and developer. Preserve current navigation and application functionality.
## Consolidated discussion
Initial concept: Fresh Lime, running shoe and lime-wedge motion motif; retain existing approved launcher assets until separately authorized. Brand purpose: discover races, participate in community, track performance. Proposed visual board explored hero art, empty states, event categories, map markers, badges, tracker, profile and finisher cards. Board is conceptual, not an exported asset set. Recording-based feedback: calendar and side menu work well; empty screens and profile need visual character; tracker should prioritize large metrics. Earlier visual examples were inspiration, not licensed assets for shipping.
## Technical handover
Use existing shared tokens (actual values in design review), Expo Vector Icons, Inter/Archivo, existing calendar and drawer. No bottom navigation. Keep native text, accessibility, 48dp targets, and contrast. Original SVG masters in assets/ are design sources; export PNG densities or review an approved SVG pipeline. Do not add dependencies without review. No stock imagery or protected national emblems. Detailed tropical adult runner illustrations, race-category icons, map markers, profile composition and finisher templates remain future deliverables, not completed assets.
## Sequence
1. Independent reviewer examines immutable submission revision and records findings.
2. Designer addresses findings in this branch; submit new revision for review.
3. Owner authorizes integration after Phase 4/5 approval; Claude integrates approved low-risk empty states and icons, then calendar/profile polish. Phase 6 graphics only within approved scope. Badges require separate eligibility approval.
4. Claude supplies screenshots of both themes, test results and changed paths; reviewer assesses implementation independently; owner decides merge/release.
## Constraints
No production changes, spending, credentials, new data collection, GPS/auth/privacy changes or pilot delays. Preserve map attribution and organiser media permission. No route on finisher card; no check-in represented as official finish. No invented stats, rank or badges.
## Known limitations
Main documentation and selected source files inspected; component-level audit incomplete; phase-4-5 branch not audited. No CI/device tests run. Original vector masters committed; native exports and runtime integration pending. Concept board not committed as binary. Draft PR previously reported not mergeable; developer must verify before integration.
