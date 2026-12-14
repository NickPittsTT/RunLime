# RunLime visual design review — 10 December 2026

Owner direction: balanced, modern premium; both themes. Proposal and original vector source assets only; not a phase approval or runtime integration.

## Evidence and findings
Reviewed main CLAUDE.md, PROGRESS.md, BACKLOG.md, docs/phase-0/03-SCREENS.md and 04-BRAND.md, docs/phase-6/PLAN.md, apps/mobile/package.json, app.config.ts, app/_layout.tsx, packages/ui-tokens/src/index.ts. Code search returned no matches; individual feature components and phase-4-5 branch not audited. No device/build tests run.
- Both themes already exist in shared tokens; preserve exact values rather than introducing a second palette. Light background #FFFFFF, surface #F7FBEF, action #3F7D0F; dark background #0B1210, surface #14201A, action #A3E635. Accent #A3E635 in both. Use dark ink on lime fills even in dark mode.
- Root navigator uses static colors.forest for header tint despite automatic system theme. Check contrast on actual dark header; resolve through existing theme mechanism if needed, without touching protected routes.
- Expo vector icons already installed; reuse consistent outline family. No react-native-svg dependency in inspected package; source SVGs are design masters, export transparent PNG at 1x/2x/3x for native Image or use an already approved SVG pipeline. No new dependency without review.
- Phase 4/5 phone tests 10–11 Dec pending; Phase 6 plan only; mid-January pilot. Keep design branch separate and do not delay mandatory pilot slices.
- Existing launcher/splash assets and owner final logo decision unchanged.

## Screen-by-screen recommendations
| Screen | Recommendation | Asset |
|---|---|---|
| M11/M12 home calendar | Keep month/list and fixed Start run; distinguish event days and status with shape + text; compact race cards, date and distance hierarchy | calendar |
| M13/M14 filters/search | Empty result differs from offline/error; reset filters only when relevant | calendar |
| M15/M17 maps | Distinct start/finish/selected pins, no fabricated routes, keep attribution | finish |
| M16 event | Distance and category chips from actual data; generic branded art never implies organiser affiliation; keep status, original date, registration link and permission notices | calendar |
| M20 My races | Separate upcoming and past empty states; preserve GPS attendance semantics | calendar |
| M21 notifications | Quiet empty inbox, no unnecessary action | notifications |
| M22 GPS check-in | Pending, success, failure distinct; text always; check-in is not finish proof | finish (only appropriate success context) |
| M25/M26 tracker | Large tabular distance/time, pace secondary, GPS text and pause/stop labels; no decorative motion during live run | runs |
| M27/M28 summary/history | Quiet saved state, empty history CTA Start run; retain estimated labels and save/discard | runs |
| M30/M31 personal best | Clear metric labels; no invented achievement | badge-pb (future) |
| M36/M39 profile/passport | Avatar, existing permitted race/km stats, primary club; separate settings visually; preserve privacy and initials fallback | clubs |
| M40a followers | Empty followers/following distinguished from private access | followers |
| M45 clubs | Empty club membership vs pending approval vs search results | clubs |
| M37a/b leaderboards | Empty vs opt-out vs hidden minimum vs under review; never fabricate rank | leaderboard |
| M37 share card | Race name/date/distance, optional time, RunLime branding, no route/map; user preview and share | finish |
| M8 onboarding | Discover races, join community, track runs; do not alter age gate | calendar, clubs, runs |

## Asset inventory
See [assets](assets/). Seven paired 240x180 illustrations (calendar, runs, notifications, followers, clubs, leaderboard, finish), six 120x120 badge concepts. Original vector geometry; no third-party marks. Badge text is editable SVG text; outline or render at export. Assets are decorative, with adjacent native text; hide from screen readers if redundant. Suggested display 120–160dp, no fixed text heights. Badges are visual proposals only: first race, 5K, 10K, 50 km, personal best, five races; eligibility and privacy require owner-approved rules. Never equate GPS check-in with official finish. No badge backend or gamification added.

## Implementation order and acceptance
1. After Phase 4/5 approval, integrate low-risk empty states and consistent icons on a feature branch; no changes to auth, GPS, database or permissions.
2. Improve calendar cards and profile hierarchy without changing navigation or data visibility. Use existing theme tokens, spacing, 48dp targets, 16sp body, font scaling.
3. Phase 6 only after approval: finisher card template and leaderboard visuals; optional badges remain backlog pending rules. Event category icons use existing distance/cause/walk-friendly fields; do not invent taxonomy.
4. Verify both themes, small Android screen, large font, TalkBack, offline/loading/error/empty distinctions, private profile, map attribution, race cancellation/postponement, live tracking controls and share preview. Run lint/typecheck/Jest and relevant device tests; iOS deferred if paid account needed. Check contrast 4.5:1 normal text, 3:1 meaningful icons; status not color alone. No expenditure, production deployment or phase approval.

## Artwork generation brief for future detailed illustrations
Create original flat editorial sports vectors, adult Caribbean runners of diverse builds, subtle tropical greenery, restrained geometry, forest #14532D and lime #A3E635, transparent background, no text or logos, no national emblems, no gradients, generous negative space. Export individual light/dark assets; never substitute a stock image for a real race or map.
