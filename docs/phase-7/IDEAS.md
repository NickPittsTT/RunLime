# Phase 7 ideas: Premium and B2B list

Recorded from owner message **2026-12-13-07 §2** (13 Dec 2026). Owner vision: **"a bit of a social app whilst being an app for training."**

> **Status:** plan only. Message **2026-12-13-08** supersedes the timing: Phase 7 is built **before the pilot**, on branch `phase-7`, starting only **after the Phase 6 APK is delivered** (owner, 14 Dec). During the pilot every feature is free, labelled "Premium (free during the pilot)", with a free/premium switch per feature (`premium.features.<id>`). Billing is a plan only until Phase 8 (Play Billing via RevenueCat; organiser payments stay bank transfer on the website).
>
> **Who builds what (owner, 14 Dec):** ChatGPT Codex is building the logic for items 1–4 (training plans, guided workouts with the "First 5K" programme, race-day pace plan, advanced stats) as new files on `codex/phase-7-logic`. Claude does not build those four modules and does not touch that branch; it integrates them only when asked, after the Main Reviewer's review and the owner's approval.

## Premium candidates (individual runners)
1. **Training plans to a real TT race.** Choose a race from the calendar; week-by-week 5K, 10K and half-marathon plans that adapt to missed runs.
2. **Guided workouts with the voice coach.** Intervals, tempo, walk-run, and a beginners' programme (named **"First 5K"**; the earlier working name is a third-party trademark and is not used).
3. **Race-day pace plan.** Splits from the course map, elevation and the heat guide for a specific race.
4. **Advanced stats.** Trends, pace zones, PB predictions, year in review, race-history analysis.
5. **Health Connect / smartwatch import.** Heart rate and watch-recorded runs; heart-rate zones.
6. **Personalisation.** Premium finisher-card designs, profile themes, badge showcase.
7. **Smart race alerts.** New races matching your area and distance, registration deadlines. **Basic race alerts stay free.**

## B2B (organisers, clubs, companies)
8. **Club and organiser tools.** Club dashboards, member announcements, event analytics, plus the planned paid **Featured listings** (bank transfer on the website only; never in the app).
9. **Corporate wellness / workplace leagues** (builds on slice 6.22).

## Free, never paywalled (safety rule)
10. **Live location sharing** with chosen contacts during a run ("track me").

Also free and never paywalled (owner decisions already recorded): lock-screen live stats (12 Dec), basic race alerts, the 18+ checks, safety and reporting tools, data download and account deletion.

## Also on the list (from earlier)
- An "Open music" button: a deep link to the runner's chosen music app. No Spotify API (its developer limits rule out an integration).
- Lock-screen improvements.
- Items in `BACKLOG.md`.

## Order
Recommended order (the owner accepted the list on 13 Dec; the order is confirmed after the pilot): **1 + 2** (the heart of Premium), then 3, 4, 5, 6, 7, with B2B 8–9 in parallel and 10 early. **The pilot survey (slice 6.29) decides the final order and prices.** The draft survey on the admin Surveys page already asks "Which of these would you pay for?" using this list and a TT$ price question.

## Guardrails that apply
- Premium is sold only through Apple IAP / Google Play Billing (RevenueCat). No payment links or wording for organiser payments in the app.
- Cancelling must be as easy as subscribing: a "Manage or cancel subscription" link, one tap to the store page, no confirm-shaming, no retention screen.
- Refunds follow the Refund Policy; Premium refunds follow Apple/Google rules.
- Legal drafts for Phase 7 features (L7) are written as each feature is built; nothing is published without the owner's approval.
