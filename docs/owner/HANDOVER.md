# RunLime: handover for a new planning / Main Reviewer chat (13 Dec 2026)

**Read this first, then `docs/owner/INBOX.md` and `docs/reports/LATEST.md` on `main`.**

## Roles
| Who | Role |
|---|---|
| Nicholas (owner) | The only one who approves phases, spending, credentials, logo and integration |
| Planning / Main Reviewer chat (Claude) | Writes inbox messages **only** on `owner-inbox`. Reviews all design and website work on PR #7 and PR #10 with MR-IDs, and closes findings only with evidence. Can commit owner-requested verified design assets to `design/in-app-graphics`. |
| Claude Code | The builder: `main` and `phase-6`. Reports in `docs/reports/LATEST.md`. |
| Graphics designer (ChatGPT) | `design/in-app-graphics` (PR #7) |
| Website designer (ChatGPT) and Claude Project (proposals) | PR #10 into `design/in-app-graphics`. PR #9 is reference only. |

## Owner workflow
- To start Claude Code: the owner pastes "Read the owner inbox and do the open messages in order".
- "Check the update" → read `LATEST.md`.
- "Check the designer's update" → review PR #7.

The owner wants **one combined paste**, plain text, tables, confidence scores, and no splitting.

## Status at 13 Dec, 18:15
- **Phases 4+5 approved** by the owner on 13 Dec (APK `0ecc6915`). Carry-overs C1–C5 go into Phase 6 (message 13-02). C3 (pin) is fixed on staging (`fdc8b32`); the owner retests it on the website.
- **Phase 6** is in progress on `phase-6`. Slices 6.0–6.27 are in messages 12-04, 13-01, 13-03, 13-04 and 13-05 (6.27 = in-app chat).
- **No Phase 6 APK until the redrawn shoe graphics pass review** (13-03). In-app graphics are approved from design commit `5271011` (13-04). The shoe and logo redraw is from the isolated reference (`3e59d02`), due 19 Dec (MR-23/24/25).
- Decisions: share sheet only (no WhatsApp button); "Run • Discover • Belong"; badges style B; half-lime on the shoe; no curved band, ribbons or swoosh; approved palette only.
- Timeline: everything built by 31 Dec (chat may slip into early January). Owner testing in early January. **Pilot no earlier than 15 Jan 2027.**

## Owner to-dos (non-testing)
1. Confirm the backup master key is in the password manager (real backups are off until then).
2. Create the Sentry account when Claude Code asks (6.10); OK or refuse Open-Meteo (6.15).
3. Renew the Supabase token on **3 Jan** (it expires about 10 Jan).
4. Lawyer pack, including the chat wording, and the trademark quote on the **final** vector logo (check for surviving LIME registrations).
5. Incorporate RunLime Limited (Play organisation account checklist in `docs/phase-8/`).
6. Confirm the pilot race (D1).
