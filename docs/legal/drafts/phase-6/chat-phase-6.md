# In-app chat: legal additions (draft for legal review)

**DRAFT FOR LEGAL REVIEW. Not legal advice. Not published.** Slice 6.27 (owner message 2026-12-13-05). These texts go into the published documents only after the owner approves them, before the pilot. Lawyer questions: `docs/legal/REVIEW-PACK.md` §4, questions 17–23.

---

## A. Privacy Policy additions

### §2 What we collect and why: add
- **Chat messages** you send and receive: the text, photos you send, the time, and whether each message was delivered and read. We use them only to deliver the chat, to show your conversations, and to act on reports.
- **Chat photos:** we remove location and other hidden details (EXIF data) before a photo is stored, and we resize it. Only people in that conversation can see it.
- **Chat settings:** who may message you, whether you get chat notifications, and which conversations you muted.
- **Chat reports:** if you report a message or conversation, we keep a copy of the reported messages and up to the 20 messages before them, so that we can review the report.

### §3 Who can see what: add
- **Your chats are private to the people in them.** Nobody else on RunLime can read them.
- **Chat is not end-to-end encrypted.** Messages are encrypted while they travel and while they are stored, but RunLime's systems can technically access them. We do not read chats as a routine. An administrator sees chat messages only when someone reports them, and then only the reported messages and up to the 20 before them. Every time an administrator opens a report, we record it in our audit log.
- **Who may message you:** your choice of Everyone, People I follow, People who follow each other (default) or Nobody. Messages from anyone outside your choice arrive as a message request, without a notification, and you decide whether to accept, delete or block.

### §5 How long we keep data: add
- **Chat messages:** until you or the other person deletes them, or your account is deleted. "Delete for everyone" is available for {{chat_delete_for_everyone_minutes}} minutes after sending.
- **When you delete your account:** your direct (one-to-one) messages are deleted. In group chats your messages are deleted and your name is shown as "Deleted user".
- **Reported messages:** the copy made for a report is kept for {{chat_report_retention_months}} months after the report is closed, then deleted automatically. This is for safety and to deal with repeat abuse.

### §6 Your rights and choices: add
- Your data download includes your chat settings and the messages you sent, with the conversation they belong to.
- You can block someone (neither of you can then message the other), mute a conversation, leave a group, delete a message for yourself, or delete it for everyone within the time limit above.

---

## B. Terms of Use additions

### New §3B "Chat"
1. Chat is for people who use RunLime to talk about running, races and clubs. Every person in a chat is 18 or over.
2. You are responsible for what you send. The Community Guidelines apply to every message and photo.
3. Send only photos you took or have the right to share. You may not send voice notes, videos or files.
4. Links in chat go to other websites. RunLime shows a warning before you leave the app and is not responsible for those sites.
5. Chat is **not end-to-end encrypted**. Don't send passwords, bank details or anything you would not want an administrator to see if the message were reported.
6. We may limit how many messages and new conversations you can start, especially in your first {{chat_new_account_days}} days, to stop spam.
7. If you break these Terms or the Community Guidelines in chat, we may warn you, remove messages, suspend your chat for a period, or suspend your account. We can switch chat off for everyone at any time.

---

## C. Community Guidelines: new section "Chat"
- **Be the runner you'd want to meet.** No harassment, threats, insults or pile-ons, in one-to-one chats or groups.
- **No unwanted contact.** If someone doesn't reply, declines your request or blocks you, leave it there. Don't make new accounts to get around a block.
- **Nothing sexual.** No sexual messages or images, ever. Anything sexual involving a minor is reported to the authorities.
- **No spam or selling.** No mass messages, chain messages, scams or unasked-for sales pitches.
- **Protect yourself.** Don't share your home address, bank details or passwords. Meet people from RunLime in public places, such as at a race.
- **Report it.** Long-press a message, or open the chat's options, and choose Report. Reports that "may involve a minor" or sexual content go to the front of the queue.

---

## D. In-app chat help (already in the app: `CHAT_HELP` in `apps/mobile/src/lib/chat.ts`)
> Chats are encrypted on the way and on our servers, but they are not end-to-end encrypted. RunLime staff never read chats routinely: they see messages only when someone reports them (the reported messages and the ones just before). Be kind, and report or block anyone who makes you uncomfortable.

Placeholders such as `{{chat_report_retention_months}}` are filled from the `chat.*` settings when the text is published. The publishing step adds them to the legal token list at that time.
