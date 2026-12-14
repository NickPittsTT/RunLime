# Pilot readiness (slice 6.0)

The pilot is a test with friends at one real race, mid to late January 2027 (PLAN §1). This page has four parts:

1. Turning the pilot on and off.
2. The owner's Phase 6 test checklist (1–10 Jan).
3. The race-day admin checklist (D13).
4. The data-wipe plan for the end of the test.

Nothing here changes a credential or costs money, except the one approved secret in §0.

## 0. When Phase 6 reaches staging (go-live list)

Only after the Phase 4+5 approval and the Phase 6 merge to main (phase gate).

| Step | Where | Who |
|---|---|---|
| Run **"Configure photo purge"** (`.github/workflows/configure-photo-purge.yml`, target `staging`) **once**. It creates the function secret `PHOTOS_PURGE_SECRET` (**already approved by the owner, message 2026-12-12-01 §1.5g**; listed in that day's report under the credentials rule), stores the address and secret for the daily `photo-purge` job, and checks that a wrong secret is refused and the right one works | GitHub → Actions | Claude |
| Check the next morning that the `photo-purge` job ran (`cron.job_run_details`; it does nothing until a photo is 12 months old) | `scripts/pg-cron-check.mjs` | Claude |
| Production later: the same workflow with target `production`, at public launch | GitHub → Actions | Claude (owner says when) |


## 1. Turning the pilot on and off

| Step | Where | Who |
|---|---|---|
| Approve the pilot notice text (D11): draft in `docs/legal/drafts/phase-6/pilot-notice.md`, the same text is in setting `pilot.notice` | Owner reads it; tells Claude "approved" or the changes | Owner |
| ~~After approval: Claude sets `pilot.notice_version`~~ **Done:** approved 12 Dec 2026, version `pilot-2026-12-12-v1` (migration `20261212001500`) | Migration | Claude |
| Turn on: setting `pilot.enabled` = `true` | Admin console → Settings | Owner (MFA) |
| Everyone signed in is asked once per version; the tick is stored as consent `pilot_terms` with the version | App (Home opens "Before you start") | Runners |
| Turn off after the test: `pilot.enabled` = `false`. Acceptances stay in the consent record | Admin console → Settings | Owner |

Changing the notice text later: change `pilot.notice` **and** `pilot.notice_version`. Everyone is asked again.

## 2. Phase 6 test checklist (owner, 1–10 Jan 2027, on the Phase 6 test APK)

Tick each line, write ✗ and a sentence if it fails. Use a second account (a friend or a second Google account) where it says "B".

**Pilot notice and support (6.0)**
- [ ] With `pilot.enabled` on, opening the app shows "Before you start"; Continue stays off until the box is ticked; no back button.
- [ ] After ticking, it doesn't come back; changing `pilot.notice_version` makes it come back.
- [ ] "Sign out" on the notice signs out.
- [ ] Help & legal → Contact support: choose a topic, write a message, Send → "Thank you". The admin console shows it under **Support** with a count; Close with a note.

**Speed checks (6.1)**
- [ ] A normal run (slower than 3:00 /km) counts with no review.
- [ ] Admin → Speed review shows a run with a split between 2:35 and 3:00 /km: numbers only, no map. Approve with a note.
- [ ] Verify a runner with a note on the Users page; their next run in the review band counts without review.

**Community times (6.2)**
- [ ] After a GPS check-in, share a time (Tracked from a linked run, or Typed in). It shows on the race board with the label.
- [ ] Not checked in → no "share a time" button.
- [ ] Withdraw the time → gone from the board.
- [ ] B reports the time; B blocks you → your times disappear for B.
- [ ] Signed out on the website: no board.

**Photos (6.6 + 6.7)**
- [ ] Race photos (side menu): photos sit under their race with the race name and race day, two across; "View race" opens the race. Photos without a race sit under "Other photos".
- [ ] Every photo tile shows the race name and date; the photo page shows "Posted …" and a race card that opens the race.
- [ ] The look feels like RunLime (forest and lime, race first), not like another app (`PHOTOS-DISTINCTIVENESS.md`). Note any changes you want, including the reaction style (Like / Cheer / shoe icon).
- [ ] Post a photo: the statement box is unticked every time; Post stays off until ticked.
- [ ] Private account: B (not following) can't see it; after you approve B's follow, B sees it in Photos (feed), on your profile and in the race gallery.
- [ ] B likes and comments; you get a comment notification; likes arrive as one daily summary.
- [ ] Turn comments off on a photo; B can't comment. Delete B's comment.
- [ ] B reports "a child is identifiable" → the photo disappears for B at once; you still see it, marked hidden; admin sees an **Urgent** report and can show it again or remove it.
- [ ] Your data → download: photos (with 24-hour download links), comments, likes, community times, support messages.
- [ ] Delete account (test account only): photos, likes, comments go too.

**Activity leaderboards (6.3)**
- [ ] After your first saved run, the app asks once "Join the leaderboards?". "Not now" doesn't ask again; "Join" opens Leaderboards.
- [ ] Menu → Leaderboards: Km / Races, Week / Month / Year, Everyone / People I follow. Your row is highlighted; places 1–3 say 1st, 2nd, 3rd.
- [ ] Km counts only tracked runs that pass the speed checks; a run in speed review doesn't count until approved.
- [ ] Races counts GPS check-ins (not check-ins an admin added by hand).
- [ ] The switch "Show me on leaderboards" takes you off at once; B no longer sees you.
- [ ] B blocks you: neither of you sees the other on any board.

**Badges (6.9)** (thresholds are settings; lower them on staging to test quickly)
- [ ] Profile → Badges lists all five in text, how to earn each, and your progress; admin-confirmed check-ins are labelled.
- [ ] First counted run → First Stride ticked. A run waiting for speed review earns nothing until approved.
- [ ] Deleting the run that earned a badge removes it; a postponed race's voided check-in removes Race Regular if you drop below the threshold.
- [ ] B (approved follower) sees your earned badges; a stranger to your Private account doesn't; "Hide my badges from others" hides them from B.
- [ ] Your data download lists your badges.

**Club leaderboards (6.4)** (`clubs.leaderboard_min_members` is 5; lower it on staging to test with friends)
- [ ] Leaderboards → Clubs: Km / Races / Members per race, Week / Month / Year, Total / Per member. Your primary club is marked.
- [ ] Only approved members whose primary club it is and who chose "Show me on leaderboards" count ("N members counted").
- [ ] A club with fewer counted members than the minimum isn't listed.

**Finisher card and sharing (6.5)**
- [ ] A saved run linked to a race (and past the speed checks) shows a **Finisher card**: race, date, distance, RunLime name and `#RunLimeTT`. No map, no route.
- [ ] The time is **off** until you switch on "Show my time on the card". "Share finisher card" opens the phone's share sheet (try Instagram → Stories, WhatsApp).
- [ ] A run waiting for speed review, or not linked to a race, has no card.
- [ ] Race page → Share: the text is the race name, date, `#RunLimeTT` and the race page link. Nothing else.
- [ ] Your own photo → **Share photo** opens the share sheet. Someone else's photo has no Share button.
- [ ] Help & legal and the website footer show **Follow RunLime** links only after you set them (admin settings `social.link_instagram`, `social.link_facebook`, `social.link_x`, `social.link_tiktok`; https links only).
- [ ] Share a race page link in WhatsApp: the preview shows the race name, date and place (no picture until the new logo, 6.8).

**Later slices** (added to this list as they land): 6.8 logo once approved.

## 2a. Pilot data and hosting (owner, 14 Dec 2026)

**Decision:** the pilot runs on the **current free Supabase project** (staging), **wiped of test data before the pilot**. Supabase Pro at public launch, or sooner if a free-plan warning fires. No spending now.

| Step | Where | Who | When |
|---|---|---|---|
| Photos and chat images compressed harder: longest side 1280 px, JPEG quality 0.7 (settings `photos.max_px`, `photos.quality`, `chat.image_max_px`, `chat.image_quality`) | Migration `20261214001100` | Claude | Built (on `phase-6`) |
| Free-plan warning at 80% (setting `storage.warn_percent`) of 1 GB files or 500 MB database: red banner on every admin page, meters on the admin Overview, and a daily email to the support address while it lasts | Admin console; `admin-alerts` daily job | Claude | Built (on `phase-6`) |
| If a warning fires: move to Supabase Pro (about US$25 a month, card needed) | Supabase dashboard | **Owner** | Only then |
| **Before the pilot: wipe test data.** Delete every test account (all accounts except the owner's admin account and any account the owner names) through the normal account-deletion path, so files go too; delete test races, sample clubs, test feedback, survey answers and usage counts. Keep settings, real race listings, the pilot notice and audit entries. Write a reviewed, service-role-only script; dry run on a local copy first; report counts only | Script (built in Phase 8A) | Claude writes it; **runs only with the owner's permission for that run** | Week before the pilot |

## 2b. Pilot survey (owner, 14 Dec 2026)

- The owner reads the draft survey this week (admin console → Surveys once Phase 6 is on staging; until then in migration `20261214001000`).
- **Opens 2 days after the pilot race, stays open 7 days.** Claude sets the dates on the Surveys page once the owner confirms the race date (Port of Spain times: opens 06:00 on race day + 2, closes 06:00 seven days later).
- After the review: download the CSV, then "Make answers anonymous".
- Feedback shortcut: **menu entry only, no shake** (owner: shake would fire while running).

## 3. Race-day admin checklist (D13)

**The day before**
- [ ] The race is published, with the start pin confirmed (both ticks) and the check-in window right.
- [ ] `pilot.enabled` is on; the approved notice version is set.
- [ ] Admin alerts reach your email (GitHub Actions → "Configure admin alerts", if not yet set up; then check a test report arrives).
- [ ] Your phone has the pilot APK and you can sign in to the admin console with MFA.
- [ ] Keep-alive and backups green (GitHub Actions); Supabase token valid (expires about 10 Jan; reminder 3 Jan).
- [ ] Admin Overview → "Free plan space": both meters below 80% (no red banner).
- [ ] The pilot survey is scheduled: opens 2 days after the race, closes 7 days later.

**Race day, from the start until midnight: at least every 2 hours**
- [ ] **Reports** (child safety and urgent first: these hide a photo at once and need a decision).
- [ ] **Check-ins**: help requests from runners outside the radius. Approve or refuse with a reason.
- [ ] **Speed review**: runs and community times in the 2:35–3:00 band. Approve or exclude with a note. Remember: runners can read these notes in their data download.
- [ ] **Support** and **Feedback**: pilot problems and feedback. Close with a note once handled.
- [ ] Glance at the race gallery and board for anything that breaks the Community Guidelines.

**Something goes wrong**
- A child-safety report: follow `docs/legal/child-safety-policy.md` (review at once; report to the authorities where required).
- The app or website is down: `docs/operations/INCIDENT-RESPONSE.md`; tell runners through the race's organiser contact.
- A runner wants out: they can delete their account in the app (Profile → Delete account); nothing else needed.

## 4. Data-wipe plan (end of the pilot)

The pilot notice says data **may** be deleted when the test ends and that we tell runners first. The default plan is:

1. **Decide** (owner, within a week of the race): keep pilot accounts and data into launch, or wipe. Recommendation: **keep accounts, wipe nothing automatically**, unless the attorney review changes the Terms enough that runners must accept again. In that case they are asked through the normal Terms update, not by deleting their data.
2. **If wiping:** announce in the app (organiser-message style notification to all pilot accounts) and by email at least **14 days** before, pointing to Menu → Your data → Download.
3. **Wipe** with a reviewed, service-role-only script run by the owner's permission for that specific change (operator-correction rule). It deletes pilot accounts through the normal account-deletion path, so photos, likes, comments, times, support messages and consents go with each account and the audit aliases are removed.
4. **Report** in `docs/reports/` how many accounts were deleted (counts only, no names).

Nothing in step 3 is built yet; it is written only if the owner chooses to wipe.

## Not done in 6.0 (flagged)
- The pilot notice text is a **draft** until the owner approves it (D11). The setting description says DRAFT.
- The notice is enforced in the app (Home opens it first), not on every server call. A modified app could skip the screen. The consent record shows who accepted. Server-side enforcement can be added if the owner wants it.
- Support messages have no automatic retention period yet (they go with the account). The Privacy draft has a placeholder for the owner's choice.
- IR-15 header contrast fix rides with 6.0 (separate commit).
