# Independent review IR-001: RunLime graphics submission

| | |
|---|---|
| Reviewer | Independent Reviewer (separate from the Graphics Designer and the developer) |
| Date | 10 December 2026 |
| Repository / branch | NickPittsTT/RunLime, `design/in-app-graphics`, Draft PR #7 |
| Revision reviewed | `c67d6d5ee6e96f8d8c060b4b5e038d536f7dc529` (immutable; later commits are not covered) |
| Scope | Everything under `docs/design/`: README, HANDOVER, IN-APP-GRAPHICS-REVIEW, ASSET-REGISTER, REVIEW-CHECKLIST, 20 SVG masters |
| Criteria | REVIEW-CHECKLIST.md as the minimum, plus CLAUDE.md guardrails, `packages/ui-tokens`, `docs/phase-0/03-SCREENS.md` and independent judgement |

## 1. Verdicts (kept separate, as required)

| Subject | Verdict |
|---|---|
| **Design assets (SVG masters)** | **CHANGES REQUIRED.** 3 High and 7 Medium findings must be resolved in a new revision. |
| **Design documentation** | **ACCEPTED WITH CONDITIONS.** Its governance and constraints are sound; IR-09 and IR-10 need correcting. |
| **Submission scope and governance** | **ACCEPTED.** It is docs-only and makes no application changes (§2). Process item IR-13 is open. |
| **Application implementation** | **NOT ASSESSED, NOT AUTHORISED.** No integration exists to review. It needs a separate review after owner authorisation and Phase 4/5 approval (§5). |

Final approval of every item rests with the owner. Only this reviewer closes these findings; neither the Graphics Designer nor the developer may close or override them.

## 2. What was verified (no finding)

| Check | Evidence | Result |
|---|---|---|
| No production or application code changed | `git diff --stat $(merge-base main c67d6d5) c67d6d5`: 25 files, all under `docs/design/`, 91 insertions, 0 deletions. The merge base `3a30955` is the current `main` tip | Pass |
| Mergeability concern in HANDOVER | The branch is based on the current `main` tip and adds only a new folder, so no conflicts are expected. The developer should still confirm on the PR | Pass (likely) |
| SVG validity | All 20 files parse as XML and render in librsvg without errors | Pass |
| Palette | Only token colours are used: `#14532D`, `#A3E635`, `#F7FBEF`, `#24352B` | Pass (see IR-05 on which token) |
| Originality | Plain geometric primitives, no third-party marks, no national emblems, no stock imagery, no photos of people | Pass |
| Privacy | No personal data, no routes or real maps, no real names, ranks or stats | Pass |
| Screen references | All IDs cited (M8, M11–M17, M20–M22, M25–M28, M30–M31, M36, M37, M37a/b, M39, M40a, M45) exist in `03-SCREENS.md` and map to the right screens | Pass |
| Technical claims | `react-native-svg` is absent from `apps/mobile/package.json` (confirmed). The root `Stack` uses a static `headerTintColor: colors.forest` (confirmed, `apps/mobile/app/_layout.tsx:20`) | Pass |
| Constraints captured | No route on the finisher card, check-in is not an official finish, no invented stats or badges, map attribution and organiser media permission are kept, no new dependencies, phase gates and pilot are untouched | Pass (but see IR-01 and IR-02, where the art contradicts them) |
| Honesty about limits | The documents say plainly that there are no CI or device tests, that the exports are pending and that the component audit is incomplete | Pass |

## 3. Findings

Severity: **High** = conflicts with an owner rule or misleads users, must fix before the assets are approved. **Medium** = must fix before the assets are approved. **Low** = fix in the next revision. **Info** = noted, no action needed for approval.

| ID | Severity | Area | Finding | Evidence | Required remediation |
|---|---|---|---|---|---|
| **IR-01** | **High** | Semantics, owner rule | The `finish` asset (a finish gate with a chequered banner and a large tick) is recommended for **M22 GPS check-in success**. That presents a check-in as a race finish, which HANDOVER itself forbids ("no check-in represented as official finish"). | IN-APP-GRAPHICS-REVIEW, M22 row: "finish (only appropriate success context)"; `finish-*.svg` | Provide a **separate check-in asset** with no gate and no chequers (for example a location pin with a tick). Limit `finish` to the M37 finisher card, and remove it from the M22 and M15/M17 recommendations. |
| **IR-02** | **High** | Semantics, owner rule | The `leaderboard` asset is a **trophy with a star**, which signals prizes. CLAUDE.md says activity leaderboards and community times carry **no prizes**. | CLAUDE.md lines 29, 31, 87; `leaderboard-*.svg` | Replace it with a motif that has no prize connotation (for example a ranked list or bar chart). No trophies, medals or podiums. |
| **IR-03** | **High** | Badges: semantics and scope | (a) **"50K"** reads as a 50 km ultramarathon, not "50 km in total". (b) **"1"** means nothing on its own. (c) **"5×"** and **"5K"** are easily confused, especially at small sizes. (d) **PB** implies a verified achievement, but personal bests come from self-tracked runs, and no speed-check or eligibility rule exists for it. (e) Badges and gamification are not in any approved phase. | `badge-*.svg`; ASSET-REGISTER ("Badge concepts are not entitlement… logic"); no badge rule in CLAUDE.md or `docs/phase-6/PLAN.md` | **Preferred:** take the badges out of this submission and move them to BACKLOG as "concept, not for integration". **If kept:** use unambiguous labels ("1st race", "50 km total", "5 races"), make each distinct by shape as well as text, and mark every file "concept only". Any future badge needs owner-approved eligibility rules, including the speed checks. |
| **IR-04** | Medium | Brand, visual quality | None of the assets uses the owner's stated brand motif (running shoe with lime wedges as a motion trail), and none shows the "balanced modern premium" direction. They are clean but generic outline pictograms at icon level (calendar, bell, people, trophy), much like a stock icon set. HANDOVER calls them illustrations. | HANDOVER "Initial concept"; contact sheet (attached evidence) | Either (a) a revision that brings in a brand motif consistent with the owner's logo direction, or (b) a written note that the pictogram style is deliberate and interim until the owner's final logo, for the owner to accept. Describe the assets as pictograms, not illustrations. |
| **IR-05** | Medium | Dark theme, contrast | (a) Forest `#14532D` outlines on the dark backdrop `#24352B` measure **1.42:1**, so they effectively disappear (the runs start dot, the notification dot). (b) In `runs-dark` the flag's stroke and fill are both lime, so it loses its shape. (c) In `finish-dark` the chequers merge into the frame. (d) The dark backdrop uses `#24352B`, which is the dark **border** token, but the docs describe the dark surface as `#14201A`. | Contrast computed with the WCAG 2.x formula in `ui-tokens`; renders | Use outlines with enough contrast on dark: lime, or `#0F172A` ink on lime fills. Give each shape a visible edge. State which token the backdrop uses and why. |
| **IR-06** | Medium | Light theme, brand rule | Lime shapes with no outline on the light backdrop measure **1.44:1** (the leaderboard star, the clubs star, the finish chequers). `ui-tokens` says: "Lime is a FILL colour only: never use it for text or thin icons on light backgrounds." These shapes are decorative, but the brand rule is explicit. | `packages/ui-tokens/src/index.ts` header comment; renders | In light mode, outline lime shapes in forest, or use forest fill. |
| **IR-07** | Medium | Semantic accuracy (empty states) | (a) The `notifications` empty state shows an **unread dot**, which contradicts "quiet empty inbox". (b) The `followers` asset shows a **"+"**, which suggests an add action. The review uses it both for an empty list and for "no access to a private profile", where adding is not possible. | IN-APP-GRAPHICS-REVIEW M21 and M40a rows; renders | Remove the dot from the empty-inbox art. Remove the "+", or supply separate variants for "empty" and "private, no access". |
| **IR-08** | Medium | Badge typography, small screens | Badge numerals are live `<text>` with `font-family="sans-serif"`, not the brand fonts, so they will render differently by platform. At a 48 dp display the label is about 9 px, below the 13 px caption token and unreadable on low-end screens. Only one theme variant exists; the shield against the dark background measures 2.08:1, carried only by the lime stroke. | `badge-*.svg`; 48 px render | Only if the badges are kept (IR-03): convert the text to outlines, set a minimum display size (no smaller than 72 dp), always pair with adjacent native text, and confirm or add a dark variant. |
| **IR-09** | Medium | Documentation accuracy | HANDOVER says "Use existing… Inter/Archivo". The mobile app **does not load these fonts**: there is no `useFonts` call and no `@expo-google-fonts/*` dependency (it appears only in the Jest transform list). They are named in the tokens only. | `apps/mobile/package.json`; repository search | Correct the statement. Loading fonts is a separate implementation decision that needs a dependency review and owner approval. |
| **IR-10** | Medium | Technical feasibility | There is no runtime pipeline. `react-native-svg` is absent (confirmed), and the PNG exports (14 illustration masters × 3 densities = 42 files, plus any badges) have not been produced. Without them the assets cannot be integrated. | ASSET-REGISTER "Pending"; package.json | Before implementation can be authorised, either deliver the 1x/2x/3x transparent PNG exports for each approved asset, or put an SVG-pipeline dependency through review for the owner to decide. Record this as outstanding, not complete. |
| **IR-11** | Low | Craft | Stroke weights vary (6, 7, 8 and 9 in the same 240×180 box), which is visible when assets sit side by side. `finish` has a 5 px sliver of a chequer (`h5`) that looks like a mistake. | SVG sources | Standardise on one stroke weight (with one documented exception for emphasis at most). Fix the chequer grid. |
| **IR-12** | Low | Reviewability | No preview of the assets in both themes is committed, so the owner cannot judge the art without tools. | `docs/design/` | Commit a preview sheet (PNG) showing every asset on the light and dark app backgrounds at 160 dp and 72 dp. |
| **IR-13** | Low | Process, independence | All 25 commits on the branch are authored as **"Nicholas Gibson"** (the owner's identity), so the history cannot tell designer, owner and developer work apart. That weakens the audit trail the role separation relies on. | `git log 3a30955..c67d6d5` | From the next revision, the designer commits under a distinct author name, or adds a `Role: Graphics Designer` trailer to each commit. Squash identical-message commits if convenient. |
| **IR-14** | Info | Completeness | Hero and onboarding art, race-category icons, map markers, the profile composition and the finisher template are **not delivered**. The submission states this correctly. | ASSET-REGISTER, HANDOVER | None for this revision. Track these as future deliverables, not completed work. |
| **IR-15** | Medium (app defect, outside design approval) | Existing app accessibility | Confirmed independently: the root header uses a static `colors.forest` (`#14532D`) for title and back-button tint. On the dark background `#0B1210` that measures **about 2.1:1**, below 4.5:1 for text and 3:1 for icons. This is an existing app defect, not a design-asset issue. | `apps/mobile/app/_layout.tsx:20`; contrast computed | Assigned to the **developer**, not the designer. Fix it through the existing theme mechanism on a normal phase branch, with screenshots in both themes. It does not block the design verdict. It should be fixed before the pilot, subject to owner prioritisation. |

## 4. Conditions for re-review (revision 2)

1. Resolve IR-01, IR-02 and IR-03 (High). For IR-03, withdrawing the badges is acceptable.
2. Resolve IR-04 to IR-10 (Medium), or for IR-04 provide the written owner-decision note.
3. Address IR-11 to IR-13 (Low), or justify not doing so.
4. Respond to each finding ID with what changed and where. Submit a new immutable revision SHA.
5. The reviewer then re-reviews and records each finding as **Closed**, **Open** or **Accepted risk (owner)**. Only the owner can accept a risk.

## 5. Separate gate: implementation acceptance (later)

Approving the design assets does **not** authorise integration. Implementation needs all of the following:
- the owner's written authorisation, given only after Phase 4/5 approval, and without affecting the mid-January pilot slices;
- a feature branch with no changes to auth, GPS, database, permissions or navigation;
- screenshots in both themes, at large font scale and with TalkBack, covering the empty, loading, error and offline states, map attribution, the tracker controls and a private profile;
- lint, typecheck, Jest and the relevant device checks run, with results attached;
- a separate independent implementation review (IR-00x), followed by the owner's merge decision.

## 6. Finding register

| ID | Severity | Owner of fix | Status |
|---|---|---|---|
| IR-01 | High | Graphics Designer | Open |
| IR-02 | High | Graphics Designer | Open |
| IR-03 | High | Graphics Designer (rules: owner) | Open |
| IR-04 | Medium | Graphics Designer (decision: owner) | Open |
| IR-05 | Medium | Graphics Designer | Open |
| IR-06 | Medium | Graphics Designer | Open |
| IR-07 | Medium | Graphics Designer | Open |
| IR-08 | Medium | Graphics Designer | Open |
| IR-09 | Medium | Graphics Designer | Open |
| IR-10 | Medium | Graphics Designer (pipeline decision: owner) | Open |
| IR-11 | Low | Graphics Designer | Open |
| IR-12 | Low | Graphics Designer | Open |
| IR-13 | Low | Graphics Designer | Open |
| IR-14 | Info | — | Noted |
| IR-15 | Medium | Developer (priority: owner) | Open |

## 7. Method and limits

- The revision was checked out by its exact SHA. All documents were read in full, and the diff was checked against the merge base.
- All 20 SVGs were parsed and rendered with librsvg, on the app's light background `#FFFFFF` and dark background `#0B1210`, at 240 px, 120 px and 48 px. Evidence: the attached contact sheets.
- Contrast was computed with the same WCAG 2.x formula as `packages/ui-tokens`.
- **Not done:** no on-device rendering (Android density or TalkBack). There is no runtime integration to test. The `phase-4-5` component audit is out of scope.
- Reviewer confidence in the findings: 0.85. The lowest-confidence item is IR-04, which depends on the owner's taste.
