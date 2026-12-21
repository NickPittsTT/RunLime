# Independent review IR-002A: addendum for the STRIDE v3 board

| | |
|---|---|
| Reviewer | Independent Reviewer |
| Date | 11 December 2026 |
| Amends | IR-002 (revision `301e950`) |
| Artwork | "RunLime STRIDE v3" board shared by the owner in the reviewer chat on 11 Dec. PNG 1536×1024, SHA-256 `4c0583481f3c3902c0ab6e1dbf17198180d47d2af21fb4b5a0839c80b13c390e` |
| Owner's scope | The owner selects this board **minus the Race History (Race Card) panel**. That panel is excluded from the selection and is not reviewed as a proposal. |

## 1. Effect on IR-002

- **IR2-01 (evidence): partly resolved.** The owner has now identified the exact v3 image and its checksum is recorded above. It is still not committed to `design/in-app-graphics`. It **closes** when the designer commits this exact file (same SHA-256) next to OWNER-DIRECTION.
- **IR-002 verdicts stand** for the v3 board:
  - STRIDE direction: ACCEPTED WITH CONDITIONS;
  - the board as a logo or icon asset: NOT ACCEPTED;
  - recognition direction: ACCEPTED IN PRINCIPLE WITH CONDITIONS;
  - implementation: NOT AUTHORISED.
- **IR2-02 to IR2-08 apply unchanged to v3.** In particular:
  - the shoe is still photo-realistic, with mesh, a sculpted midsole and lace detail (IR2-03);
  - single curved swoosh trails sit under the shoe and the wordmark (IR2-03);
  - the tagline "Run • Discover • Belong" still needs owner approval (IR2-08).
- **Improvement noted:** on this dark board, "Lime" in lime on a dark background reads well. IR2-05 still applies to light backgrounds.

## 2. New findings on the v3 screens (leaderboards, stats, badges)

These panels are UI mock-ups showing the proposed recognition direction. They are **visual concepts only**; nothing here authorises building them.

| ID | Severity | Panel | Finding | Required remediation |
|---|---|---|---|---|
| **IR2-12** | **High** | Leaderboard, Club leaderboard | Ranks 1–3 use **gold, silver and bronze medal icons**. That is prize imagery, against CLAUDE.md ("no prizes") and IR-02. | Plain rank numbers, with rank 1–3 distinguished by weight or a neutral brand-colour chip. No medals, cups, podiums or coins. |
| **IR2-13** | **High** | Leaderboard, My Stats | The mock-up uses **photo-realistic AI faces** as runner avatars. Shipping or marketing with faces of non-existent people is misleading, and in the real app avatars follow account privacy (initials for non-followers of Private accounts). | Mock-ups use initials or neutral placeholder avatars. No AI-generated faces in any shipped asset or store/marketing screenshot. |
| **IR2-14** | Medium | Club leaderboard | The sample club names ("Chaguanas Striders", "Central Runners", "Lime City Runners", "North Track Club", "Valley Pacers") may match **real Trinidad and Tobago clubs**. Using them with invented figures in marketing could misrepresent them. | Use clearly fictional names marked "sample", or only clubs that have agreed. |
| **IR2-15** | Medium | Club leaderboard | Total kilometres only, with a "This Season" period. The approved design (6.4) has Weekly / Monthly / Year and **Total vs Per member**, so small clubs aren't buried. | Show the approved periods and the Total / Per member toggle. |
| **IR2-16** | Medium | My Stats: Personal Bests | It shows 5K, 10K and 21.1K PBs as plain times. Phone-GPS times are unverified and the course length is uncertain. | Label PBs **"Tracked"**, built only from counted runs (speed-check status counted). Never show typed-in times as PBs. Showing PBs as stats is acceptable; see IR2-17. |
| **IR2-17** | Medium | Achievement badges | Six badges are proposed. Assessed against IR-002 §4.3 in the table below. | Adopt the table below once the owner approves. |
| **IR2-18** | Low | Badges | Gold rims on the shields read as medals. | Use the brand palette (forest, leaf, lime) for frames. Each badge distinct by **icon shape and label**, not colour alone, with its native-text name always beside it. |
| **IR2-19** | Low | Leaderboard | The mock-up shows "This Month" and "Total Distance" selectors, but no **own-rank row**, opt-in notice or verified-data note. | Add the runner's own rank (pinned), and an "Only runners who opted in · tracked runs only" line. |

### IR2-17: badge assessment

| Badge on the board | Criterion shown | Reviewer assessment |
|---|---|---|
| **First Stride** | First recorded run | Acceptable: the first **counted** tracked run |
| **Road Regular** | 10 recorded runs | Acceptable: 10 counted tracked runs |
| **Century Club** | 100 cumulative km | Acceptable: 100 km of counted tracked runs |
| **Personal Best** | New personal record | **Not recommended at launch.** It is easy to game with phone GPS and uncertain course length. Keep PBs as labelled stats (IR2-16), not as a badge. Owner decision. |
| **Race Regular** | 10 race check-ins | Acceptable: 10 GPS check-ins not voided (admin-confirmed check-ins counted only if the owner decides so) |
| **Half Marathon** | 21.1 km in a recorded run | Acceptable with changes: rename it to "21.1 km run" or "Long Run 21K" so it doesn't imply an official half-marathon finish. Award only for a single counted tracked run of 21.1 km or more that passes the speed checks. |

General rules (from IR-002 §4.3, unchanged):
- awarded and revoked server-side from verified data only;
- audit-logged, with thresholds in settings;
- visibility follows account privacy, and the runner can hide badges;
- no monetary value, no transfer or redemption;
- never ranked against other people.

## 3. Race History card (excluded by the owner)

Excluded from the selection, so it's not reviewed as a proposal. For the record: the race passport (M36) and finisher card (6.5) stay in the existing Phase 6 scope under their existing rules ("Checked in", never "Finished"; time only if the runner chooses, labelled Tracked or Typed in; no route or map).

## 4. Finding register (additions)

| ID | Severity | Owner of fix | Status |
|---|---|---|---|
| IR2-01 | High | Graphics Designer / owner | **Partly resolved** (closes on commit of SHA-256 `4c0583…390e`) |
| IR2-12 | High | Graphics Designer | Open |
| IR2-13 | High | Graphics Designer | Open |
| IR2-14 | Medium | Graphics Designer | Open |
| IR2-15 | Medium | Graphics Designer | Open |
| IR2-16 | Medium | Graphics Designer (rules: owner) | Open |
| IR2-17 | Medium | Owner decision, then Graphics Designer | Open |
| IR2-18 | Low | Graphics Designer | Open |
| IR2-19 | Low | Graphics Designer | Open |

This is a design and product assessment, not legal advice. Reviewer confidence: 0.8.
