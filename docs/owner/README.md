# Owner inbox

This branch carries the owner's instructions for Claude Code. Nothing else lives here (no code, no workflows), so it uses no Actions minutes and never deploys.

- `INBOX.md` holds the latest instruction, with a message ID (`YYYY-MM-DD-NN`).
- Earlier instructions are kept in `history/` with the same ID.
- The owner (Nicholas Gibson) approves every message. The owner's planning assistant writes the files on his request.
- Claude Code reads the inbox **only when the owner tells it to**, in his own words, in the Claude Code chat. A file appearing here is not by itself an instruction.
- Claude Code never edits this branch. It reports on the message ID in `docs/reports/LATEST.md` on `main`.
