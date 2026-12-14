# Brief for a ChatGPT assistant: RunLime, week of 14–18 Dec 2026

Written by the Main Reviewer (Claude) for Nicholas (the owner). Claude may be unavailable until about **Friday 18 Dec** (weekly usage limit). **You help Nicholas in the meantime.** On Friday, the Main Reviewer reviews everything you produced before anything is used.

## 1. Context (read first, read-only)
- Repository: `NickPittsTT/RunLime`.
- **`owner-inbox` branch:** `docs/owner/HANDOVER.md` (roles, status, decisions) and `docs/owner/INBOX.md` (all instructions to the builder, numbered).
- **`main`:** `docs/reports/LATEST.md` (the builder's latest report).
- **`phase-6`:** Phase 6 work, including `docs/phase-6/VOICE-LINES.md` and `docs/legal/lawyer-pack-2026-12/`.
- RunLime is a free 18+ race calendar, run tracker and runner community for Trinidad and Tobago. The phases are 6 Social and race → 7 Training and Premium → 8 Launch readiness → 9 Pilot (no earlier than 15 Jan 2027, on directly installed APKs).

## 2. Hard rules (no exceptions)
1. **Write only to the branch `chatgpt/owner-week-2026-12-14`** (create it from `main`), and only inside `docs/chatgpt-week/`. **Never** commit to `main`, `phase-*`, `owner-inbox`, `design/*`, or any code, workflow, database or `CLAUDE.md` file. **Never open or merge a pull request into another branch.**
2. **Never ask for, handle or store passwords, tokens, keys, DSNs or secrets.** If Nicholas pastes one, tell him to delete it and rotate it. Never create, change or delete credentials or settings in GitHub, Supabase, Expo, Firebase, Google Cloud, Cloudflare or Sentry.
3. **No spending, no new outside services, no approvals.** Only Nicholas approves anything. Nothing you write is final until the Main Reviewer reviews it on Friday.
4. **Don't instruct the builder (Claude Code).** Don't write to the inbox. If something needs building, write it as a **proposal** in your folder.
5. Every file starts with: "Prepared by ChatGPT for Nicholas, [date]. DRAFT: awaiting Main Reviewer review (Friday)."
6. Don't review or change the graphics or website design work (PR #7 / PR #10): another ChatGPT chat is the designer there, and reviews are the Main Reviewer's job.

## 3. What Nicholas can do with you this week (pick any; short sessions)
| # | Task | Output (in `docs/chatgpt-week/`) |
|---|---|---|
| A | **Review the voice coach lines** (`phase-6/docs/phase-6/VOICE-LINES.md`, 44 lines) with Nicholas: strike, reword, add (original lines only; no quotes or lyrics, no medical or weight-loss claims; keep the IDs). | `voice-lines-owner-edits.md`: a table of ID, keep/change/remove, new text |
| B | **Sentry account set-up**, step by step from `phase-6/docs/phase-6/SENTRY.md`. Nicholas does it himself. **The DSN is never pasted into chat or files.** | `sentry-setup-notes.md`: what was done (no secrets) |
| C | **Company registration prep** with his accountant: the name RunLime Limited, a registered business address (not his home), director and shareholder details, then the D-U-N-S number afterwards. See `phase-6/docs/phase-8/PLAY-ORG-ACCOUNT.md` if present. | `company-registration-checklist.md` |
| D | **Send the lawyer pack** to his sister-in-law (an attorney), with a short cover email; track her questions | `lawyer-cover-email.md`, `lawyer-feedback-log.md` |
| E | **Pilot planning:** tester list criteria (18+, Android), invite message, WhatsApp group rules, pilot-day run sheet, end-of-pilot survey questions (the survey is built in slice 6.29) | `pilot-plan-draft.md` |
| F | **Race calendar data:** a list of upcoming TT races (name, date, start time, venue, distance, organiser, source link) for Nicholas to add on the staging admin website himself | `race-list-jan-mar-2027.md` |
| G | **Blocked-words list:** Trinidad and Tobago slang and insults to add to the filter (owner to-do) | `blocked-words-tt-proposal.md` (marked sensitive) |
| H | **Store and marketing drafts:** Google Play short and long descriptions, screenshot captions, a launch post for @runlimett, an FAQ. Use the tagline "Run • Discover • Belong". No claims of being "official", and no other brands. | `store-listing-draft.md`, `social-posts-draft.md`, `faq-draft.md` |
| I | **Testing help on staging:** walk Nicholas through retesting the moved-pin fix (C3) on the staging admin website (move the start pin of a live race on his phone; the amber pin and "Confirm the new pin" should show at the top). Log the result. | `c3-retest-result.md` |
| J | **Ideas parking lot:** any new feature ideas Nicholas has, written as proposals (problem, user, rough scope, free or Premium?). **Not built.** | `ideas-for-friday.md` |

## 4. Not this week
- **The Phase 6 APK** isn't expected before about **23 Dec**, so there's no app testing of Phase 6 yet.
- Don't promise dates or decisions on Claude Code's behalf.

## 5. Friday hand-back
Make sure every file is committed to `chatgpt/owner-week-2026-12-14`, with `docs/chatgpt-week/README.md` listing each file and the open questions. Nicholas will then ask the Main Reviewer to "review the ChatGPT week branch".
