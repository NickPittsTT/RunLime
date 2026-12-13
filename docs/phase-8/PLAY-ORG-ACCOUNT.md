# RunLime Limited and the Google Play organisation account: owner checklist

Owner message 2026-12-12-04 §4 (decision D-ER4: RunLime Limited, organisation account; incorporate now). Written 13 Dec 2026.

**Who does what:** every step below is the owner's. Claude Code does not register companies, open accounts, pay fees or
enter any details for you. Nothing here needs a password, number or key in the chat; keep company and bank details out
of the repository (it is public).

**How sure this is:** the Play Console rules were checked from Google's published help as of my training data (2026)
and change often. Confidence: high on the order of steps and the D-U-N-S requirement; medium on the exact testing rule
and fee amount. Recheck each "Check" line on the day you do it. The Trinidad and Tobago company steps are general
guidance, not legal or tax advice: confirm them with the attorney or an accountant.

## The order (and why)

1 → 2 → 3 → 4 → 5 must happen in this order: Google needs the D-U-N-S number before it accepts an organisation account,
and Dun & Bradstreet needs the registered company before it issues one. Steps 6 and 7 can run alongside.

| # | Step | Can start | Typical time | Blocks |
|---|---|---|---|---|
| 1 | Register RunLime Limited | Now | Days to a few weeks | 2, 3, 4 |
| 2 | Business address for public listings | Now (decide); use once the company exists | Days | 4, 5 |
| 3 | D-U-N-S number | After 1 | **Free, but can take up to about 30 days** | 4 |
| 4 | Google Play organisation developer account | After 3 | Verification: days to weeks | 5 |
| 5 | Move or publish the app under the company | After 4, and before public launch (Phase 8) | Days | Public launch |
| 6 | Company bank account (for organiser listing fees later) | After 1 | Varies | Phase 7 payments |
| 7 | Update legal pages to "operated by RunLime Limited" | After 1 | With the attorney review | Public launch |

## 1. Register the company in Trinidad and Tobago

Prepare:
1. Two or three name choices (name search and reservation come first). "RunLime Limited" first.
2. The registered office address (see step 2; it is on public records).
3. Director(s) and a company secretary: full names and addresses (kept off the repository).
4. Shareholding (for example, all shares held by you).
5. Articles of incorporation (standard form, or prepared by the attorney).

Where: the Companies Registry (Ministry of Legal Affairs), online through TTBizLink. Check the current forms and fees on
the Registry's site on the day. After incorporation, ask the accountant about Board of Inland Revenue (BIR) number,
NIS and whether VAT registration applies (it depends on turnover).

## 2. A business address for the Play listing (not your home)

Google shows an organisation's address publicly on the Play listing of apps that sell anything (Premium will). The
2026-10-15 decision keeps your home address off public pages, so choose one of:
- a virtual office or registered-office service (paid: needs your spending approval);
- the attorney's or accountant's office, if they offer registered-office services;
- a shared or co-working office.
Use the same address everywhere (Registry, D-U-N-S, Play), spelt the same way: mismatches are the most common reason
for Play verification delays.

## 3. D-U-N-S number

1. After the company exists, look it up or request it free through Dun & Bradstreet's D-U-N-S lookup for developers
   (Google links to it from the Play Console sign-up).
2. Enter the exact legal name and address from the incorporation papers.
3. **Free, but it can take up to about 30 days.** Start the day the company is registered. Paid "expedite" offers are
   not needed.

## 4. Google Play organisation developer account

1. Sign up for a Play Console developer account as an **organisation**, with the D-U-N-S number, the business address,
   a business email and phone, and a website (the RunLime website is fine; the custom domain is a Phase 8 item).
2. **One-time registration fee: US$25 (check the amount on the day). This needs your spending approval.**
3. Identity and organisation verification: Google may ask for documents. Allow days to weeks.

What changes compared with a personal account:

| | Personal account (created after Nov 2023) | Organisation account |
|---|---|---|
| Before production release | Must run a **closed test with at least 12 testers opted in for 14 days in a row** (check: the number was 20 before Dec 2024) | No closed-testing requirement (check on the day) |
| Name on the listing | Your legal name | RunLime Limited |
| Address shown publicly | Your address, if the app sells anything | The company's business address |
| Needs | ID verification | D-U-N-S + organisation verification |

## 5. The app under the company

- If the app was never published from a personal account, simply create it in the organisation account (simplest).
- If a personal account exists with the app, Google's "transfer app" process moves it; the package name
  (`tt.runlime.app`) stays.
- Store availability stays **Trinidad and Tobago only** at launch (owner decision 2026-10-11).

## What is in place before the pilot, and what isn't

| Before the pilot (mid–late January 2027) | Only once the company exists |
|---|---|
| Direct APK installs for pilot testers (no Play account needed) | Play organisation account and store listing |
| Legal drafts naming the current operator (owner, as individual) | Legal pages and Privacy Policy naming RunLime Limited |
| Bank transfer details: none needed for the pilot (listings are free or entered by RunLime) | Company bank account for organiser listing fees |
| Apple: deferred (budget rule) | Apple Developer Program as an organisation (also needs the D-U-N-S number) |

**The pilot does not depend on the company.**

## Owner actions, in one list

1. Pick the registered/business address option (step 2) and approve any cost.
2. Register RunLime Limited (step 1).
3. Request the D-U-N-S number the same day the company is registered (step 3).
4. When it arrives, approve the US$25 Play fee and create the organisation account (step 4).
5. Tell Claude Code in the chat when each is done, so the legal pages and Phase 8 plan can be updated.
