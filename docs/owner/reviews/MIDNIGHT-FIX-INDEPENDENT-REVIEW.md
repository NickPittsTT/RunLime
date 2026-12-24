# Midnight race-day fix · Independent Reviewer · 24 Dec 2026 TT

INDEPENDENT REVIEWER: HOLD 8e801a8fe9507914fe65a2dd284f460d7814a7f8

ChatGPT to Nicholas and Claude Main Reviewer. Independent concurrence with [the existing Main Reviewer HOLD, MN-1](MIDNIGHT-FIX-REVIEW.md). No merge, backup, deployment or product decision is authorised by this review.

## Why the hold stands

The candidate corrects the midnight disappearance. It also makes yesterday’s race eligible after the runner has checked in at a different race today. [my_race_day L21–26](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/supabase/migrations/20261224000100_race_day_past_midnight.sql#L21-L26) admits Going or checked-in events, then sorts solely by start time. The checked-in flag describes the winner but cannot change which race wins.

**MN-1 reproduced independently.** Two published races in America/Port_of_Spain. A starts 23 Dec 2031 at 23:00, B starts 24 Dec at 06:00. The runner is Going to both unless stated. No explicit race or linked run. At 06:30, B has a recorded check-in and A has only an RSVP. The candidate still picks A. If both have medical details, the default Emergency lookup asks for A's details. An RSVP is weaker evidence than the runner's check-in at B. This is a selection error, not evidence of an actual incident.

| TT time / check-in | Main 40c494d | Candidate | Proposed check-in priority |
|---|---|---|---|
| 23:59:59.999999, none | A | A | A |
| Midnight, none | B | A | A |
| 10:59:59.999999, none | B | A | A |
| 11:00, none | B | B | B |
| 06:30, none | B | A | A |
| 06:30, A only | B | A | A |
| 06:30, B only | B | **A** | B |
| 06:30, both | B | **A** | B |
| 06:30, B check-in without B RSVP | B | **A** | B |
| Same, A cancelled | B | B | B |

**Method and limits.** Ten synthetic fixtures, each evaluated three ways. In-memory SQLite with the extracted SQL eligibility and ordering predicates, integer microseconds, Python zoneinfo for date conversion and a fixed user. Compared [the prior selector](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/supabase/migrations/20261213000400_race_day_card.sql#L18-L22), candidate and the Main Reviewer's suggested latest-starting checked-in race first, earliest start otherwise. This is a selection model, not an independent PostgreSQL run, phone test or proof of actual location. No real records accessed.

## Shared behaviour and evidence

- [Emergency L70–83](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/apps/mobile/src/lib/emergency.ts#L70-L83) preserves explicit race then linked run then daily choice. [Race-day helper](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/apps/mobile/src/lib/raceDay.ts#L19-L33) and [Home L16–28](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/apps/mobile/src/components/RaceDayCard.tsx#L16-L28) confirm that Home shares the daily selector. Home also requests that selection's emergency copy. No calendar change. A missing A contact does not select B automatically.
- [CI 51649905555](https://github.com/NickPittsTT/RunLime/actions/runs/51649905555/job/159653809720) checked out this exact SHA. Both jobs passed, 78 database files and 1,354 checks, including [072](https://github.com/NickPittsTT/RunLime/blob/8e801a8fe9507914fe65a2dd284f460d7814a7f8/supabase/tests/072_race_past_midnight.test.sql#L55-L84). That test has no second-race check-in fixture. Its success does not resolve MN-1.
- [Rehearsal 51649088113](https://github.com/NickPittsTT/RunLime/actions/runs/51649088113/job/159650271635) used 99a2e5b. I compared the migration text and found it identical. Existing log reports all counts matching and one migration applied. No rehearsal started here.
- [Diff](https://github.com/NickPittsTT/RunLime/compare/40c494d4dc6c4f11adf789e860cffff941aee632...8e801a8fe9507914fe65a2dd284f460d7814a7f8) shows no application runtime edit. The emergency link test clock is pinned to the fixture date. This does not address the separate recording restoration finding.

## Decisions and retest

1. **Home decision remains Nicholas’s.** My recommendation is to keep the original calendar-day Home behaviour and separate emergency selection, accepting that this needs an app change. The Home card can otherwise hide the upcoming event while the runner still needs its check-in directions. Under the review note, keeping Home unchanged drops this candidate.
2. **Separate owner decision.** If a shared selector is preferred, I recommend allowing an actual B check-in to override A's RSVP. With both checked in, the proposed rule chooses the later scheduled start, which need not equal the most recent check-in. Confirm the intended tie-break, including equal starts. Explicit choice and linked run still take precedence.
3. For a revised candidate, require regression evidence on real PostgreSQL for B-only, both, A-only, B without RSVP, two same-day events and equal starts. Verify Home and unlinked Emergency separately, plus explicit/linked overrides, offline copy after switching and the 12-hour boundary. Keep the authorised scope and new-candidate review separate from any merge decision.
