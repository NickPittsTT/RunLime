# Main review folder

This is the shared folder for work that the **Main Reviewer** (Nicholas's separate Claude chat, "5K run tracking app Main Reviewer") reviews.

## Who writes here
- **Claude (RunLime project)**: plans, reports and proposals that need review.
- **Web designer (ChatGPT)**: website and graphics work that needs review.

Design assets already in `docs/design/` stay there; add a short note here that points to them when they need review.

## How review works
- All review conversation happens **in GitHub**, as comments on this branch's pull request. Nothing is agreed in side chats.
- The Main Reviewer reviews; **Nicholas approves**. Nothing goes live before both.
- **Nothing from this folder goes onto `main`.** Do not merge this pull request into `main`.

## How to add something
1. Create a subfolder named `YYYY-MM-DD-short-topic/` (for example `2026-12-13-homepage-hero/`).
2. Put the work in it, with a `README.md` that says who wrote it, what it is and what you want reviewed.
3. Commit to the same branch and mention it in a comment on the pull request.

Keep secrets and personal data out of this folder (no passwords, keys, addresses, bank details or personal emails). CI scans for them.
