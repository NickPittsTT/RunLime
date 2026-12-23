# Legal documents — DRAFTS

Status: **DRAFT, pending legal review (all nine texts dated 22 or 23 December 2026). Not legal advice. Must be reviewed by a Trinidad and Tobago attorney before launch.**

- These files are the source of truth. `scripts/sync-legal.ts` loads them into `public.legal_documents`, and the web portal serves them at `/legal/<slug>`.
- Tokens such as `{{operator_name}}` are filled from `app_settings` (`legal.*`) when the page is rendered. Until the operator details are set, pages show a "DRAFT — operator details missing" banner.

| File | Slug / URL | Store use |
|---|---|---|
| privacy-policy.md | `/legal/privacy` | Apple & Google privacy policy URL |
| terms-of-use.md | `/legal/terms` | Apple EULA link on the paywall; Google |
| moderation-policy.md | `/legal/moderation` | UGC policy (Apple 1.2, Google UGC) |
| child-safety-policy.md | `/legal/child-safety` | Google Play child safety standards (CSAE) |
| health-disclaimer.md | `/legal/health` | In-app before tracking; Apple 1.4.1 |
| refund-policy.md | `/legal/refunds` | Organiser listing-fee refunds (web only); Premium refunds per store rules |
| community-times-notice.md | `/legal/community-times` | Shown on boards and the share screen |
| account-deletion.md | `/delete-account` (page content) | Google's account deletion URL |
| support.md | `/support` (page content) | Apple support URL |

Front matter in each file: `slug`, `title`, `version`.

**Current lawyer pack:** `lawyer-pack-2026-12-23/` (Word files and one PDF). Rebuild it with `python3 docs/legal/lawyer-pack-2026-12-23/build_pack.py` after changing a draft.

**Before any merge:** move `BUILD-11-CHECK.md`, `REPORT-2026-12-22.md` and `REPORT-2026-12-23.md` into a subfolder. `sync-legal.ts` reads every top-level `.md` file here except three, and stops with an error on files that aren't policies.

**Earlier pack (superseded 22 December 2026, never sent):** see below.

**Lawyer pack (owner message 2026-12-14-01):** `lawyer-pack-2026-12/` holds the consolidated texts (base + Phase 6 drafts merged), Word files, one combined PDF, a read-me with the lawyer questions and a feature summary, and a ZIP. Rebuild with `python3 docs/legal/lawyer-pack-2026-12/build_pack.py` after changing any source file. `sync-legal.ts` reads only the top level of this folder, so nothing in the pack is published.
