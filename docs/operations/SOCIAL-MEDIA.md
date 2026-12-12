# RunLime's own social media accounts

Owner message 2026-12-11-04 §2. **The owner creates and runs these accounts.** Claude never creates accounts or uses credentials for them.

## 1. Handles to reserve

**Availability not checked.** This cloud session can't reach instagram.com, facebook.com, x.com or tiktok.com (network policy), and checking by signing up would mean creating accounts, which isn't allowed. The owner checks each one by opening the profile URL in a browser: "page not found" usually means the handle is free. Then sign up.

| Platform | First choice | Fallbacks | Profile URL to check |
|---|---|---|---|
| Instagram | `@runlimett` | `@runlime`, `@runlime.tt`, `@runlime_tt` | instagram.com/runlimett |
| Facebook (Page) | `RunLime TT` (page name), username `runlimett` | `runlime`, `runlime.tt` | facebook.com/runlimett |
| X | `@runlimett` | `@runlime`, `@runlime_tt` | x.com/runlimett |
| TikTok | `@runlimett` | `@runlime`, `@runlime.tt` | tiktok.com/@runlimett |

Recommendation: use **the same handle everywhere** (`runlimett` matches the email and the Cloudflare subdomain). Also reserve `runlime` where it's free, so nobody else takes it.

## 2. Sign-up and security
- Sign up with **runlimett@gmail.com** on every platform; a Facebook Page is created from the owner's Facebook profile.
- Turn on **two-factor authentication** with an authenticator app (not SMS where there's a choice). Store backup codes offline.
- Use a unique password for each account (a password manager). Never paste passwords or codes into chat with Claude.
- After creating the accounts, put the public profile URLs in the website settings: `social.link_instagram`, `social.link_facebook`, `social.link_x`, `social.link_tiktok` (full `https://` links; anything else is ignored). The "Follow RunLime" links appear only when a URL is set (built in slice 6.5).
- Add a row to `docs/operations/THIRD-PARTY-SERVICES.md` only if a platform ever receives app data. Plain links and the share sheet don't count; a pixel or SDK would (not allowed: the website stays cookieless).

## 3. Privacy rules for posting
- **Never repost a runner's photo, time, name or anything else without their written permission** (a message is fine). Keep the permission.
- Never post routes, maps, locations or check-in data.
- **No photos where a child can be identified**, even with permission.
- Don't tag runners without asking.
- Pilot runners' data stays in the app. Social posts are about RunLime and races, not about pilot users.

## 4. Platform age rules vs RunLime's 18+ rule

| Platform | Minimum age (platform rules, as generally known; confirm in each platform's terms when signing up) |
|---|---|
| Instagram | 13 |
| Facebook | 13 |
| X | 13 |
| TikTok | 13 (with extra restrictions for under-18s) |

Under-18s can follow RunLime's social accounts, but **the app is 18+ only**. So:
- every bio says "18+ app";
- posts never invite under-18s to sign up;
- reply to a minor who asks to join with "RunLime is for adults 18+";
- never engage minors in private messages.

## 5. Posting plan for the pilot (suggestion)

| When | Post |
|---|---|
| 1–2 weeks before | "RunLime is coming: a 5K calendar and run tracker for Trinidad and Tobago." App screenshots (calendar, race page). No dates promised |
| Race week | "We're testing RunLime at [race] with a small group of runners." The race's official link; not affiliated with the organiser unless they agree |
| Race day | Photos **you** took of the venue or crowd with no identifiable children, or runners' photos only with their written permission |
| After the race | Thank-you post; what we learned; "launching later in 2027" |

Hashtag: `#RunLimeTT` (the same one the app adds to shares; setting `share.hashtag`).
