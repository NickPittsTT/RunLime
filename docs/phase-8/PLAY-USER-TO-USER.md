# Google Play: user-to-user items for chat, photos and comments (Phase 8 checklist)

Added for slice 6.27, in-app chat (owner message 2026-12-13-05). RunLime now lets users talk to each other (chat), post photos and comment. Google Play treats this as user-generated content (UGC) and, for chat, as user-to-user communication. Below is what each Play form or policy asks for, and where RunLime meets it.

**Confidence: Medium.** This is from Google Play's policies as I know them (UGC, Child Safety Standards, Data safety, content rating). Play changes these often. Per CLAUDE.md ("Recheck Apple/Google policy before each relevant phase"), re-read the live Play Console pages before filling in any form in Phase 8. Nothing here has been submitted.

## 1. Data safety form (Play Console → App content → Data safety)

| Data type (Play's name) | Collected | Shared with third parties | Why (Play's purposes) | Optional? | Notes |
|---|---|---|---|---|---|
| Messages → **Other in-app messages** | Yes | No | App functionality; fraud prevention, security and compliance (reports) | Yes (chat can be unused; "Nobody" setting) | Chat text |
| Photos and videos → **Photos** | Yes | No | App functionality | Yes | Chat photos and race photos; EXIF/location removed before storage |
| App activity → **Other user-generated content** | Yes | No | App functionality | Yes | Comments, captions, reports |

Answers that apply to all of them:
- **Encrypted in transit:** Yes (HTTPS/TLS to Supabase).
- **Users can request deletion:** Yes (in-app and `/delete-account`). Deleting an account deletes the person's chat messages; in groups they show as "Deleted user". Reported-message copies are kept 12 months after the report closes (say so in the Privacy Policy, which the form links to).
- **Processed by a service provider** (Supabase, Cloudflare) is not "sharing" under Play's definitions. Check the current definition before submitting.
- Do **not** claim end-to-end encryption anywhere in the listing or form. Chat is encrypted in transit and at rest only.

## 2. User-generated content policy

| Requirement | RunLime | Where |
|---|---|---|
| Users accept Terms (with UGC rules) before creating or sharing content | Pilot: `pilot_terms` consent plus the upload statement on every photo. Before launch: the Terms version that includes §3A/§3B must be accepted before chat, photos or comments are used | `docs/legal/drafts/phase-6/terms-phase-6.md`, `chat-phase-6.md` |
| Rules defining objectionable content | Terms sections 3 to 4 and the Moderation Policy (no separate Community Guidelines page, owner decision 23 December 2026) | `docs/legal/terms-of-use.md`, `docs/legal/moderation-policy.md` (drafts) |
| In-app reporting of content **and** users | Report on messages, conversations, photos, comments, profiles | App: chat long-press → Report; chat Options → Report; photo and profile menus |
| In-app blocking | Block both ways, from chat, requests and profiles | `chat/[id].tsx`; `blocks` table |
| Ongoing moderation and action on reports | Admin queues `/admin/reports` and `/admin/chat-reports`; 48 h target, child safety first; actions warn / remove / suspend chat / suspend account | Moderation Policy |
| Abuse prevention | Rate limits per minute/day; stricter new-account limits; blocked-words filter; group invite limits | `chat.*` settings |

## 3. Child Safety Standards policy (social / user-to-user apps)

Play requires apps in social and communication categories to publish standards against child sexual abuse and exploitation (CSAE) and to meet them. RunLime is 18+ only, but the policy still applies.

| Requirement | RunLime | Status |
|---|---|---|
| Published standards against CSAE, linked in the Play Console | `/legal/child-safety` (child-safety-policy.md) | Published as a draft; needs a chat paragraph when chat goes live (draft in `chat-phase-6.md` §C) |
| In-app way for users to give feedback or report concerns | Report → "May involve a minor" (chat), "A child is identifiable" (photos) | Built; triggers the urgent alert email |
| Addresses CSAM: takes action, including reporting to the authorities | Process in the Child Safety Policy; legal question 20 asks whom to notify in Trinidad and Tobago | **Open:** lawyer answer needed |
| Complies with child safety laws | Lawyer review | **Open** |
| **Named child-safety point of contact** in the Play Console | The owner, until RunLime Limited exists | **Owner action:** name the contact in Phase 8 |

## 4. Content rating (IARC questionnaire)

- Answer **Yes** to "users can interact or exchange content" (chat, photos, comments). The rating then shows "Users Interact".
- Answer **Yes** to "shares location"? **No**: other users never see a user's location. Check-ins use GPS on the device; routes stay private.

## 5. Store listing wording

- Describe chat plainly ("message other runners"). Never "secure", "private" or "encrypted end-to-end".
- No mention of other apps' messaging features or names (CLAUDE.md photo/trademark rule applies to chat too).

## 6. Before submitting (Phase 8)

1. Re-read the live Play policy pages for UGC, Child Safety Standards and Data safety.
2. Publish the chat Privacy, Terms and Moderation Policy texts (owner approval first).
3. Name the child-safety contact in the Play Console.
4. Fill in Data safety from §1 and attach the Privacy Policy URL.
5. Record the answers in `docs/legal/STORE-REQUIREMENTS.md`.
