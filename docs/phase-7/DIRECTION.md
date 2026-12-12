# Phase 7 direction (plan only; owner message 2026-12-11-08)

**Plan only. Nothing for Phase 7 is built now.** Phase 6 and the pilot come first. Final prices are decided after the pilot, using what pilot runners say. No code, dependencies or spending come from this document.

## 1. Free vs Premium

| Free (the community and the core) | Premium (keen-runner extras) |
|---|---|
| Race calendar, race pages, RSVP | Unlimited race reminders (free: reminders for 3 registered races) |
| GPS check-in | Full run history (free: the last 90 days) |
| Basic run tracker (record, save, totals) | Detailed run analysis: splits, pace trends, per-race comparisons, monthly and yearly stats |
| Followers, clubs, community times | Personal-best trends and a year-in-review summary |
| Leaderboards and badges (taking part and viewing; never pay-to-win) | Extra finisher-card designs |
| Photos, feed, likes, comments | GPX export per run |
| Sharing to social media | Lock-screen live stats (when built; see §7, question 2) |
| Safety (emergency contact), privacy settings, "Download my data" | No sponsor cards (Premium is sponsor-free) |

**Never behind the paywall:** leaderboards, badges, the basic tracker, safety, privacy and data download.

How the limits work (to keep them fair and lawful):
- **"Last 90 days" hides older runs in the free app. It never deletes them.** Upgrading shows them again. Leaderboards, badges and totals keep counting every run. "Download my data" always includes the full history.
- **Reminders:** a free runner keeps up to 3 active race reminders. Existing reminders are never removed silently when a plan ends; the runner chooses which 3 to keep.
- **Entitlements:** today's `feature.tracker` / `feature.tracker_free` become feature-level entitlements: `feature.history_full`, `feature.analysis`, `feature.reminders_unlimited`, `feature.pb_trends`, `feature.card_designs`, `feature.gpx_export`, `feature.sponsor_free`, plus `feature.lock_screen_stats` if §7 question 2 makes it Premium. The server checks them (RLS / RPCs), not only the app. RevenueCat maps store products to plans; plans map to entitlements in settings.
- **Cancelling stays as easy as subscribing** (CLAUDE.md): a "Manage or cancel subscription" link on the paywall and in Settings opens the store page in one tap. No confirm-shaming and no retention screen.

## 2. Premium pricing (proposal; final after the pilot)

| Option | Monthly | Yearly | Note |
|---|---|---|---|
| A (current seed) | US$2.99 | US$19.99 | `pricing.premium_*` today |
| **B (recommended by the owner's planning assistant)** | **US$3.99** | **US$24.99** | **30-day free trial** |
| C | US$5.99 | US$29.99 | |

- Sold only through Google Play Billing / Apple IAP, via RevenueCat.
- Enrol in Google Play's 15% service-fee tier and Apple's Small Business Program (15%). Both need an owner action in the store consoles; neither costs money.
- All prices, the trial length and the free limits (90 days, 3 reminders) live in settings. The seed values are **not** changed until you choose after the pilot.

## 3. Organiser model (replaces "Basic paid listing")

- **Free:** a race listed by RunLime or by the organiser. The organiser can claim and edit it as a verified organiser.
- **Featured (paid; e.g. TT$300–400 per race; price after the pilot):** an area-wide new-race alert; top placement in the calendar; logo, flyer and sponsors on the race page (with the recorded media permission already enforced); messages to RSVP'd runners within the existing limits; RSVP and check-in numbers and a post-race report (counts only, privacy-safe).
- **Charity races:** Featured free (setting; today `listing.charity_free_basic`, to be renamed).
- **Payment stays web-portal bank transfer only.** The app has no payment wording.
- **Pilot and first season: everything free for organisers.** Collect reach, RSVP and check-in numbers to show them.
- **To confirm with you:** TT$100 Basic (`pricing.organiser_basic_ttd`) is retired in favour of free listings. The Refund Policy (`docs/legal/refund-policy.md`) and the listing-fee settings are rewritten for Featured only in the Phase 7 build (rejected / cancelled before going live / duplicate → refund, `payments.*` settings kept).

## 4. Brand sponsorships (direct only, no ad networks)

- **No ad networks or ad SDKs** (no AdMob or similar). No cross-app tracking, no advertising identifier. The website stays cookieless.
- **Placements, managed in the admin portal:** one "Sponsored" card in the race calendar; "Supported by" on race pages; a small sponsor line on the run summary; "presented by" on the monthly leaderboard (recognition only, no prizes); a sponsor logo on the finisher card only if the runner opts in.
- **Rules:**
  - always labelled "Sponsored";
  - contextual only (the race or area being viewed). Never targeted with run, location or health data;
  - no ad push notifications;
  - a small fixed number of placements (setting);
  - aggregate view counts only (no per-person records);
  - a blocked categories list (setting): gambling, betting, alcohol at races, unproven health products, plus anything the lawyers add;
  - Premium users see no sponsor cards.
- The third-party services register and the Privacy Policy change only if a sponsor ever receives data. The plan is that they receive aggregate counts only.
- Sponsorship terms are added to the lawyer review pack questions (`docs/legal/REVIEW-PACK.md` §4, question 15).

## 5. Effort (working days, same units as earlier plans; estimates, not promises)

| Part | Estimate |
|---|---|
| Feature-level entitlements, RevenueCat products and plans, paywall, Manage/cancel link, server checks | 4–6 |
| Free limits: 90-day history view, 3 reminders (server-enforced, nothing deleted) | 2–3 |
| Detailed analysis (splits, pace trends, per-race comparisons, monthly/yearly) | 4–6 |
| PB trends and year in review | 3–4 |
| Extra finisher-card designs (after the designer's artwork) | 1–2 |
| GPX export per run | 1–1.5 |
| Lock-screen live stats (if not built in Phase 4+5; plan option A) | 1–1.5 |
| Organiser claim/verify for free listings | 3–4 |
| Featured: area alert, placement, media, messages, post-race report | 4–6 |
| Refund Policy and listing settings rewrite | 1 |
| Sponsorships: admin portal | 3–4 |
| Sponsorships: placements in app and web, labels, blocked categories, Premium hide, aggregate counts | 3–4 |
| Legal and store updates (Terms, Privacy, store privacy forms, listing text) | 2–3 |
| **Total** | **about 33–50** |

## 6. Store and policy checks to redo before Phase 7 (recheck at the time; rules change)
1. **Google Play Payments and Subscriptions:** Play Billing for every digital Premium feature; trial and price disclosure on the paywall; a working subscription-centre link; "cancel as easy as subscribing".
2. **Apple 3.1.1 / 3.1.2:** IAP for digital features; auto-renewing subscriptions must give ongoing value; trial terms on the purchase screen; restore purchases.
3. **Organiser Featured paid on the web (bank transfer)** while the promotion shows in the app. Check Apple 3.1.1/3.1.3 and Google Payments on promotion bought by businesses outside the app. I believe it's allowed (promotion and services for businesses, not digital content for the app user), but this has to be checked. Confidence 0.6.
4. **Sponsored content:** Play's Ads policy and Apple's guidelines on ads apply to direct sponsorships too (clear labelling, no deceptive placement, no ads in notifications). Data safety form and App Privacy label: "no tracking" stays true only with aggregate counts.
5. **15% programmes:** Play's 15% tier enrolment and Apple's Small Business Program eligibility (individual operator, under US$1M).
6. **Trinidad and Tobago consumer rules** for subscriptions and auto-renewal (for the lawyers).

## 7. Questions for you after the pilot
1. Price: A, B or C? Trial length (30 days, or shorter)?
2. **Lock-screen live stats: free or Premium?** You asked for it as a Phase 4+5 fix (A5.3, option A waiting on your decision), and here it's listed as Premium. If it ships free in Phase 4+5, making it Premium later takes away a free feature, which runners notice. Recommended: decide before A5.3 is built. Either keep it free (simplest, and good for safety while running) or build it as Premium in Phase 7 only.
3. Free limits: 90 days of history and 3 reminders. Right, or more generous?
4. Featured price per race, and when the free period for organisers ends.
5. Confirm TT$100 Basic is retired.
6. Blocked sponsor categories: anything to add? Who are the first sponsors you'd approach?
7. Premium "sponsor-free": does it also cover "Supported by" on race pages and "presented by" on leaderboards (recommended: no, these are part of the race or board itself; only the calendar card and run-summary line are removed)?
