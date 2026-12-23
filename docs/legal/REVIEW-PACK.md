# RunLime legal review pack

> **The current pack is [`lawyer-pack-2026-12-22/`](lawyer-pack-2026-12-22/) (22 December 2026).** Both this file and the 14 December pack are history.

> **Superseded for the reviewer by the consolidated pack in [`lawyer-pack-2026-12/`](lawyer-pack-2026-12/00-READ-ME-FIRST.md)** (14 December 2026, owner message 2026-12-14-01), which merges these drafts and carries the updated questions (1–33). This file stays as the working record.

**DRAFT FOR LEGAL REVIEW. Nothing in this pack or the documents it lists is legal advice.** It was prepared by the software team (Claude, working for the owner) so that the owner's lawyer friends can review RunLime's legal documents in one go. Owner message 2026-12-11-03 §4; prepared 11 December 2026.

## 1. About RunLime (for context)
- A race calendar and run tracker for **Trinidad and Tobago** (TTD, `America/Port_of_Spain`). The operator is an individual: "RunLime, operated by {{operator_name}}"; it may later move to RunLime Limited.
- **Adults only (18+)**, enforced in the app before sign-in and again on the server. Children appear only as a count in an adult's race RSVP.
- RunLime does **not** handle race registration, entry fees or official timing.
- Data is stored with Supabase in the **United States** (us-east-1). Service providers are listed in the Privacy Policy and in `docs/operations/THIRD-PARTY-SERVICES.md`.
- Status: staging/test only. A **pilot** with about 10 adult friends at a real race is planned for **mid to late January 2027**, under these draft documents plus a plain-language pilot notice and a recorded consent. **Attorney review is required before public launch.**

## 2. The documents

| Document | Where | Purpose (one line) | Status |
|---|---|---|---|
| Terms of Use | [`terms-of-use.md`](terms-of-use.md) · `/legal/terms` | The agreement between users and RunLime: who can use it, user content, Premium, organiser listings, liability, law | Published draft (2026-10-18-draft5) |
| Terms: Phase 6 changes | [`drafts/phase-6/terms-phase-6.md`](drafts/phase-6/terms-phase-6.md) | User responsibility for content, licence to display, removal/suspension, photos, cheers, comments, no liability for user posts | Draft, not published |
| Privacy Policy (incl. **cookie notice**, §8) | [`privacy-policy.md`](privacy-policy.md) · `/legal/privacy` | What personal data is collected, why, who sees it, providers, retention, rights; cookies: strictly necessary only, no banner | Published draft |
| Privacy: Phase 6 additions | [`drafts/phase-6/privacy-phase-6.md`](drafts/phase-6/privacy-phase-6.md) | Photos, comments, cheers, community times, leaderboards, finisher card, sharing | Draft, not published |
| Refund Policy | [`refund-policy.md`](refund-policy.md) · `/legal/refunds` | Organiser listing-fee refunds by bank transfer; Premium refunds per Apple/Google | Published draft |
| Community Guidelines | [`drafts/phase-6/community-guidelines.md`](drafts/phase-6/community-guidelines.md) | What is and isn't allowed in photos, comments, names and times | Draft, new, not published |
| Moderation Policy | [`moderation-policy.md`](moderation-policy.md) · `/legal/moderation` | How reports are handled (post-moderation, 48 h, child safety first), sanctions, appeals | Published draft4 (11 Dec: "no approval before content appears" added) |
| Moderation: Phase 6 changes | [`drafts/phase-6/moderation-policy-phase-6.md`](drafts/phase-6/moderation-policy-phase-6.md) | Photo and comment moderation; "photo of me" and "child identifiable" reports hide a photo at once | Draft, not published |
| Child Safety Policy | [`child-safety-policy.md`](child-safety-policy.md) · `/legal/child-safety` | Zero tolerance for child sexual abuse and exploitation; reporting route (TTPS, NCMEC) | Published draft |
| Upload disclaimer | [`drafts/phase-6/upload-disclaimer.md`](drafts/phase-6/upload-disclaimer.md) | The statement a user must tick at every photo upload | Draft (owner's wording, to finalise) |
| Pilot notice | [`drafts/phase-6/pilot-notice.md`](drafts/phase-6/pilot-notice.md) | Plain-language notice and consent for pilot runners (test version, draft terms, data may be deleted) | Draft, owner to approve (D11) |
| Community Times notice | [`community-times-notice.md`](community-times-notice.md) · `/legal/community-times` | Times are self-recorded and unverified; no prizes | Published draft |
| Health Disclaimer | [`health-disclaimer.md`](health-disclaimer.md) · `/legal/health` | Running carries risk; estimates aren't medical advice | Published draft |
| Account deletion | [`account-deletion.md`](account-deletion.md) · `/delete-account` | How to delete an account and what is deleted | Published |
| Support | [`support.md`](support.md) · `/support` | Contact route | Published |

Published pages are on the staging website under `/legal/…`. Ask the owner for the address.

## 3. What changes for Phase 6 (before the pilot)
1. **Race photos** (RunLime's own design, centred on races; owner direction 12 Dec):
   - race galleries (only runners who checked in at that race with GPS);
   - each runner's race photos on their profile, grouped by race;
   - a "Following" page, grouped by race and race day;
   - cheers (a one-tap reaction; no list of who cheered) and comments.

   Visibility follows the account's Private/Public setting, never on the public website. Location data is stripped. Photos are deleted after 12 months (setting).
2. **Post-moderation (owner decision 11 Dec):**
   - photos and comments appear immediately, with no approval by RunLime first;
   - users tick a responsibility statement at every upload;
   - report and block are on everything;
   - "This is a photo of me" and "A child is identifiable in this photo" reports hide the photo at once until reviewed;
   - reports are reviewed within 48 h, child safety first.
3. **Community times:** after a GPS check-in, runners can share a time (tracked or typed in) to a race board seen by signed-in users. There are speed checks with admin review. No prizes or rewards of value.
4. **Leaderboards:** opt-in only; distance and races attended; weekly, monthly or yearly; everyone or people you follow. Club boards show totals only and are hidden below 5 members. Places 1–3 may show medal icons. No prizes or rewards of value (digital badges and rank icons are recognition only).
5. **Finisher card and sharing:** made on the phone and shared through the phone's share sheet to whatever apps the user has installed (for example WhatsApp or other social networks). There are no social logins, no auto-posting and no tracking pixels. Users may share only their own photos.
6. **In-app chat (slice 6.27, owner message 13 Dec):** one-to-one and group chats (up to 25 people) between adult users. Users choose who may message them (default: people who follow each other); anyone else arrives as a message request with no notification. Text, emoji and the user's own photos only (location data removed); links show a "leaving RunLime" warning. Block, report, mute, leave, and delete for everyone within 15 minutes. **Not end-to-end encrypted**, which the Privacy Policy and the in-app help say plainly. Administrators never read chats routinely; on a report they see only the reported messages plus the 20 before them, and every view is audit-logged. Draft wording: `docs/legal/drafts/phase-6/chat-phase-6.md`.

## 4. Questions for the lawyers
**Users and content**
1. **Photos of other people.** Is the upload statement (§2) plus the Terms enough to put responsibility on the user in Trinidad and Tobago? Does RunLime keep any liability for photos of people who didn't agree?
2. **Children in photos.** RunLime is 18+, but runners will photograph races where children are present. Is "the parent or guardian has agreed" a workable standard for the user to confirm? Is hiding a photo at once on a "child identifiable" report enough, or should children in photos be banned outright?
3. **Post-moderation.** Is "we don't approve content before it appears; we act on reports within 48 hours" acceptable? What notice-and-takedown duties apply to RunLime as a host?
4. **Defamation and harassment in comments.** What is RunLime's exposure for user comments? Is the "no liability for user posts" wording in Terms §9 enforceable? What should be done on receiving a complaint, and are records to be kept?
5. **Licence to display** (Terms §3): adequate and fair? Is it limited enough?
6. **"Shared at your own risk":** enforceable or misleading?
6a. **Look-and-feel and trademark risk of the photo feature** (owner, 12 Dec). RunLime has photo sharing, a feed, reactions ("Cheer") and comments, which many apps have. We avoid copying any one app's distinctive look (for example Instagram's gradient avatar rings, "Stories"/"Reels" names or layouts, its icon row, fonts or logo shapes), and we don't use other companies' trademarks for our features. Our design record is `docs/phase-6/PHOTOS-DISTINCTIVENESS.md`. Is there any trade dress, passing-off or copyright risk in Trinidad and Tobago (or in the app stores' rules) with the current screens? The one place another platform is named is the "Follow RunLime" link to RunLime's own account on that platform (Help & legal and the website footer, hidden until set). Is naming the platform there acceptable?

**Data protection**

7. **Data Protection Act, 2011 (Trinidad and Tobago).** Which parts are in force, and what do they require of RunLime? Topics: consent (tick boxes, recorded versions), sensitive data (GPS routes, health-related estimates), storage in the United States, retention, users' rights.
8. **Consent for people in photos** who aren't RunLime users. Is a user's confirmation enough under the Act?
9. **Cookies:** strictly necessary only, no banner (Privacy §8). Confirm that's sufficient.

**Operator and age**

10. **Operator name and address.** The legal pages show the operator's name and a contact email only; the address is kept for official records. Is that lawful for an individual operator in Trinidad and Tobago? What do Google Play and Apple require of a developer address?
11. **18+ rule.** Every account must be 18+. Users give a date of birth, and a false one breaches the Terms. Is the wording sound? Is excluding minors entirely appropriate, or is anything else required?

**Liability and terms**

12. **Limitation of liability** (Terms §9) for running injuries, events organised by others, and inaccurate listings: enforceable as written?
13. **Pilot under draft terms.** Is the pilot notice (test version, draft terms, data may be deleted) adequate consent for a small test with friends?
14. **Governing law and courts** (Terms §11): is anything missing for consumers?

**Sponsorships and subscriptions (Phase 7, planned; `docs/phase-7/DIRECTION.md`)**

15. **Direct brand sponsorships.** RunLime plans labelled "Sponsored" placements (calendar card, "Supported by" on race pages, "presented by" on the monthly leaderboard, an opt-in logo on finisher cards). They are contextual only, never targeted with run, location or health data; sponsors get aggregate view counts only; some categories are blocked (gambling, betting, alcohol at races, unproven health products). What terms should sponsors sign? What labelling and advertising-standards rules apply in Trinidad and Tobago? Which categories should be added to the blocked list?
16. **Subscriptions.** Premium is an auto-renewing store subscription with a free trial. Are there Trinidad and Tobago consumer rules on auto-renewal, trial disclosure or cancellation beyond the store's own?

**In-app chat (slice 6.27)**

17. **Not end-to-end encrypted.** Is the plain statement in the Privacy Policy and the in-app help enough? Are there Trinidad and Tobago rules on private messaging services (interception, lawful access requests, data-retention duties) that RunLime must meet?
18. **Admin access on reports.** On a report, administrators see the reported messages plus up to the 20 before them, including messages from the person who did not report. Is that lawful and proportionate under the Data Protection Act, and does the Privacy Policy describe it well enough?
19. **Keeping reported messages** for 12 months after a report closes, even after the users delete them or their accounts. Is that justified, and is 12 months right?
20. **Suspected child sexual abuse material or grooming.** If a report "may involve a minor", what must RunLime do in Trinidad and Tobago: whom to notify (police, the Children's Authority), how fast, and what to preserve? Google Play's child-safety standards also need a named contact and a published process.
21. **Moderation actions** (warn, remove message, suspend chat, suspend account): does the Terms wording give enough basis? Is notice or an appeal route required?
22. **Harassment between users.** What is RunLime's exposure if a user is harassed in chat, and what records should be kept for the police or a court?
23. **Deleted accounts in group chats.** We delete the person's messages and show "Deleted user" in the member list. Is that enough, or should group messages be kept for the other members?

## 5. How to send feedback
Comments go to the owner. Changes are made in the source files listed above, as new draft versions, and recorded in the decisions log.
