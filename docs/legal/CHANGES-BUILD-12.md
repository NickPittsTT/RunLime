# Changes for the lawyer: build 12 (25 December 2026)

**DRAFT, pending legal review. Not published.** Prepared by Claude Code on the owner's instruction of 25 December 2026. It describes build 12 of the app, which is not released yet. Until it is, people still use build 11, where live sharing with followers exists.

The Privacy Policy draft is now `2026-12-25-draft11`. The lawyer pack of 23 December holds draft 10 and has not been rebuilt.

## What changed in the Privacy Policy

| # | Change in the app | Before (draft 10) | Now (draft 11) | Where |
|---|---|---|---|---|
| 1 | New-race alerts and registration deadline reminders are **on by default**, for all races, also for people who have an account already. Each person can choose all races, only their preferences, or off | Alerts for the areas and distances you choose; optional | On for all races unless you change it, in Notification settings. Areas and distances are used only if you choose alerts for your preferences | 2.5 |
| 2 | On sign-out the app **asks** whether to keep the Coach plan and race plans on that phone, or remove them | Signing out always removed them | Keep plan or Remove plan. A kept plan stays encrypted and locked to the account | 5, 8, 9 |
| 3 | When a sign-in ends by itself and somebody else signs in on the phone, the plan is kept, because nobody was asked | It was removed | Kept, locked to the account | 9 |
| 4 | **Live sharing with followers is removed**, also from the Emergency screen | Section 3.1, part of section 4, and rows in 3 and 8 | Taken out. Only the emergency link, or a message the person sends, shares a position | Short version, 3, 4, 8, 9 |
| 5 | The server keeps a lasting record of who checked in to a race, or asked for help with it, so that later changes reach them (live on the test system since 25 December) | Not described | Described, without position; kept until the race or the account is deleted | 2.2, 8 |

## Questions for counsel

1. **Alerts on by default.** Is it enough that these alerts can be turned off in the app at any time, and that phone notifications need the person's permission first? Or is consent needed before the first alert, for new accounts or for existing ones? They are about races only and carry no advertising. Would a race with a paid Featured listing change your answer?
2. **Health answers kept after sign-out.** Coach holds health answers and weight. Is the question at sign-out clear enough consent to keep them on a phone that others may use? The text the app shows is below.
3. **Expired sign-in.** Is it right to keep the plan when nobody could be asked (row 3), or should it be removed?
4. **Account deleted elsewhere.** RunLime cannot reach a plan kept on a phone that is signed out. Is the sentence in section 9 enough?
5. **The check-in record.** Is "until the race or your account is deleted" acceptable, or should it end some time after the race?

The question the app asks at sign-out:

```
Sign out?
Your Coach plan and race plans are only on this phone, not on RunLime’s server. Keep them here for when you sign back in, or remove them? Plans you keep stay encrypted and locked to this account: another account on this phone cannot open them. Removed plans cannot be brought back.
[Cancel] [Remove plan] [Keep plan]
```

## Other drafts that still describe live sharing with followers

Not changed: the owner asked for the Privacy Policy only. Each needs the same change before build 12 is described to the public.

| Draft | Place |
|---|---|
| `terms-of-use.md` | Section 4.1, Sharing your live position |
| `moderation-policy.md` | The tips on sharing your live position; "Using live sharing…"; the sentence on blocking and the live sharing link |
| `child-safety-policy.md` | Point 4, Live position |
| `support.md` | "Who can see where I am?" and "Some of my runs or plans are missing" (sign-out no longer always removes plans) |
| `account-deletion.md` | "Any live sharing or emergency link that is still on" |
| `STORE-REQUIREMENTS.md` | The store answer on sharing location with other users: the emergency link still shares it, so the answer stays Yes, with a different reason |
