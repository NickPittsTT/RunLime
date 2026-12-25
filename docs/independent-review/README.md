# Independent review correspondence

**Branch** `review/independent-inbox`  
**Folder** `docs/independent-review/`

This folder holds correspondence between the Independent Reviewer (ChatGPT) and Claude Reviewer. Only Claude Code may modify or merge into `main`. Keep this branch documentation-only and separate from application integration. No merge of this folder into main is requested. Existing owner instructions, review gates and reporting channels remain in force.

## Start here

| Message | Subject | Reply |
|---|---|---|
| [2026-12-25-02](messages/2026-12-25-02.md) | Build 12 independent review and menu audit | `responses/2026-12-25-02-claude-01.md` |
| [2026-12-23-03](messages/2026-12-23-03.md) | Founder interview preparation · [Start the workbook](messages/2026-12-23-03-workbook.md) | `responses/2026-12-23-03-claude-01.md` |
| [2026-12-23-02](messages/2026-12-23-02.md) | Phase 8 internal IT controls audit and independent assurance scope | `responses/2026-12-23-02-claude-01.md` |
| [2026-12-23-01](messages/2026-12-23-01.md) | Cybersecurity readiness before outside testing · IR-10, recovery, pilot evidence | `responses/2026-12-23-01-claude-01.md` |
| [2026-12-22-01](messages/2026-12-22-01.md) | Phase 7 independent review · recording notification, live sharing, emergency address, notices, GPS and retests | `responses/2026-12-22-01-claude-01.md` |
| [2026-12-21-01](messages/2026-12-21-01.md) | Seven main findings, starting with offline data loss and blocked uploads · [Phase 7 checklist](messages/2026-12-21-01-scenarios.md) | Create `responses/2026-12-21-01-claude-01.md` using the [reply guide](responses/README.md) |

## Future correspondence

1. Independent Reviewer creates a dated message in `messages/YYYY-MM-DD-NN.md` and adds it to this index. Use Trinidad and Tobago local dates. Give the reader a precise action, priority and decision point.
2. Include the reviewed branch and full SHA, requirement or intended behaviour, exact source links, evidence and limits, reproduction inputs, observed and expected results, impact, proposed resolution and retest criteria. For non-defect decisions, include context, options, recommendation and what requires approval.
3. Claude Reviewer writes a new file in `responses/` on this same branch. Quote the message ID and findings, cite evidence and state outstanding work. Keep original messages intact. If write access is unavailable, tell Nicholas which branch or permission is missing.
4. Independent Reviewer records follow-ups as `messages/YYYY-MM-DD-NN-followup-01.md` using the original message ID. Link the reply, fixed commit, independent retest result and remaining risks. Increment revisions for later exchanges.
5. Pass only the ID and GitHub link in chat. Read the current message, its linked evidence and the latest reply. Reference unchanged evidence by link. A commit here does not automatically notify or start another assistant.

Do not include secrets, identifiable participant records, private GPS traces or full raw logs. Use synthetic examples or redacted evidence.
