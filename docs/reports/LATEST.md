# Fresh Phase 4+5 APK, maintenance and IR-001 (10 Dec 2026, Port of Spain)

**No phase approved.** Phases 4 and 5 wait for your phone test. Confidence per item: **High** = I read it in a log, response or file today; **Medium** = inferred; **Low** = not checked.

## ▶ APK for your phone test (install now: Expo links expire)
**https://expo.dev/artifacts/eas/XsXrpWMMZ_uNx_vnJ2PL_6RtvFqr5etyp0yoMzW-jlk.apk**
- EAS build `194bdb62`, staging profile, built from main `da9a4d3`. The app code is **identical** to the expired 4e591520 build: `git diff 2cc5590 da9a4d3` over `apps/mobile`, `packages` and the lockfile shows no changes. **High**
- **Exact-value secret scan: none found.** It scanned 1457 files against 7 patterns and 5 real secret values, including the service-role key fetched through the Management API with the new token. **High**
- Signing SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (same project keystore). **High**
- **Android UI check on this exact APK: both flows PASS.** **High**
  - **Check-in + run:**
    - Check-in 2 km away is rejected as "too far"; next to the pin it succeeds ("You're checked in").
    - Live distance 0.99 km for a 1.00 km route (1.0% off; the limit is 10%).
    - The run is stopped, "Saved." within 23 s, and uploaded: on staging it shows 996 m, 89 points, linked to the test race.
    - The first attempt broke before the route replay: the emulator tool's own screenshot call crashed (`io.grpc.StatusRuntimeException`) just after the run had started correctly. I re-ran it once, as the rules allow for a tool fault, and it passed in full.
  - **Report + keyboard:** "Tell us what happened" and "Send report" both stay above the keyboard (bottom 1476 px, keyboard top 1517 px).
- **December Expo builds: 1** (this one). The credentials audit's build list shows nothing else since 1 Nov. **High**
- `docs/phase-4-5/TEST-SCRIPT.md`: the new link is at the top, with a note that Expo links expire and to install at once. **High**
- **SUPABASE_ACCESS_TOKEN did not block the scan.** It works; see §2. **High**

## 1. Changes made today (credentials rule: every change listed)
| Change | Where | Credential? |
|---|---|---|
| Expo `EXPO_PUBLIC_*` sync (4 public values, preview environment, 13:14 UTC) by the Mobile build workflow | Expo | The documented public build sync (the exception in the rule); values are public |
| One Expo build (194bdb62) | Expo | No |
| `backup-database.yml`: age **v1.3.1** from the official release, pinned by SHA-256; post-quantum round-trip self-check with a throwaway key; `tools_only` run option; **`REAL_BACKUPS_ALLOWED: 'false'`** (real backups held) | GitHub workflow | No: no secret or variable touched |
| `staging-keep-alive.yml` (new): anon read every 2 days; token check on the 2nd of each month, failing on 401/403 | GitHub workflow | No: reads existing secrets only |
| `staging-diagnostics.yml`: `pg-cron` check (read-only); `rest-health` (6260139) now on main | GitHub workflow | No |
| `pnpm` overrides: cross-spawn 7.1.2 (**critical** GHSA-ghv9-86vm-4v8m), ws 7.5.15 / 8.23.2 (high GHSA-37g9-w4hg-h9qr). Dev/build tools only, nothing ships in the app | `package.json`, lockfile | No |
| `.github/dependabot.yml`: Expo SDK-pinned packages (react, react-dom, @types/react, react-native, gesture-handler, safe-area-context, screens) left to SDK upgrades | Repo | No |
| **Merged Dependabot actions PR #2** after its checks passed (checkout v7, setup-node v7, pnpm/action-setup v6, setup-java v6, upload-artifact v7, supabase/setup-cli v3) | main `3c729ca` | No |
| **npm Dependabot PR #6 fixed on its own branch, not merged** (details in §4) | branch `dependabot/npm_and_yarn/minor-and-patch-addec10c78` | No |
| Docs: test script, PROGRESS.md, CLAUDE.md decisions log (palette), Phase 6 plan, SECURITY-PLAN §7.1 | Repo | No |
| Web redeployed to staging by Deploy web (dependency lockfile change on main; CI passed first) | Cloudflare | No |

**Not changed:** no secret, key, token or variable was created, changed or deleted in GitHub, Supabase, Expo, Firebase, Google Cloud or Cloudflare.

## 2. Token (`SUPABASE_ACCESS_TOKEN`)
- **It works.** Keep-alive token check: Management API **HTTP 200**. The security baseline, Security Advisor, credentials audit, push diagnostic and pg_cron check all ran with it today. The nightly backup dump has worked since your 4 Dec change. **High**
- **Expiry: I can't see it.** The Management API doesn't return a token's expiry. Please read the date in Supabase → Account → Access tokens and tell me. PROGRESS.md item 8 holds a working assumption: if it is 90 days, it expires about **4 Mar 2027**, with the **reminder on 18 Feb 2027**. I'll replace that with the real date when you give it. **Medium** (the date is an assumption)
- **Safety net:** the monthly token check (2nd of each month) fails on 401/403, and GitHub emails you about the failed run. **High**

## 3. Backup keys: **reminder, not redone yet**
- **What I found:** the nightly backups of 2–9 Dec **failed at the encrypt step**. The dump itself worked (new token OK). Ubuntu's packaged `age` can't encrypt to post-quantum keys (`age1pq1…`): "age-plugin-pq not found". **High**
- **The keys are already set:** `BACKUP_AGE_RECIPIENTS` (two `age1pq1…` public keys) and the `BACKUP_RESTORE_KEY` secret. So the nightly job was attempting **real** backups. **High** (read in the 9 Dec run log)
- **Fixed:** the workflow now installs **age v1.3.1**, pinned by checksum. Every run proves a post-quantum encrypt/decrypt round trip with a throwaway key; today's tools-only run printed "age v1.3.1 encrypts and decrypts to age1pq1 keys". **High**
- **Held, as you asked:** `REAL_BACKUPS_ALLOWED: 'false'` makes the nightly run a self-test (throwaway key, nothing kept) even though the keys are set. **No real backup was run.** **High**
- **Your next step:** redo the keys with age 1.3 or later (`age-keygen -pq`, SECURITY-PLAN §7.1 A–C), then tell me. I'll change that one line to `'true'` (a workflow change, not a credential change), and the next night keeps the first real backup. Until then **staging has no restorable backup**, which is a risk before the pilot.

## 4. Read-only checks (after the APK was posted)
| Check | Result | Confidence |
|---|---|---|
| Security baseline | **12/12 PASS** on staging | High |
| Security Advisor (hosted) | **0 ERROR**. WARN: anon definer functions executable 7, authenticated 90 (expected: the app's RPCs), leaked-password protection off (needs Pro; sign-in is OTP/Google) | High |
| Credentials audit | Project ACTIVE_HEALTHY; keys, Edge Function secrets, Vault, buckets and Auth unchanged since the 25 Nov check; service key works; Expo builds: only 194bdb62 in December | High |
| Push diagnostic | Dispatcher runs every minute, all succeeded. Your phone's token was last seen 8 Dec and that sign-in session is now ended, so **sign in on the new APK** to re-register (automatic). No notifications in the last 48 h. One Supabase logs query answered "Backend error" (Supabase side; not used for decisions) | High |
| pg_cron | **8 jobs, all active, 0 failures in 7 days**, none never-ran: admin-alerts-daily, admin-alerts-urgent, purge-checkin-attempts, purge-incomplete-signups, purge-old-notifications, purge-orphan-push-tokens, push-dispatch, race-reminders | High |
| Keep-alive (manual run) | Staging REST read **HTTP 200**; token check **HTTP 200** | High |

## 5. Keep-alive, rest-health, Dependabot
- **Keep-alive is live on main:** a public read every 2 days (06:43 Port of Spain) and a token check on the 2nd of each month. A failed scheduled run makes GitHub email the account that last changed the workflow's schedule, i.e. you. Check GitHub → Settings → Notifications → Actions is set to email on failures. **Caveat:** GitHub turns off scheduled workflows in a public repo after **60 days without repository activity**, and the keep-alive's own runs don't count. Any push resets the clock, and normal work keeps it alive. **High** (built and run); **Medium** that the emails reach you (depends on your notification settings).
- **rest-health (6260139) is on main.** **High**
- **Actions PR #2: merged** after its checks passed. Its first failure (1 Dec) wasn't its own: new security advisories made `pnpm audit` fail CI on every branch. I patched those first. **High**
- **npm PR #6: fixed, not merged.**
  - **Cause:** the batch bumped `react-native` 0.86.3 → 0.88.1 and `react` → 19.3.1. Expo SDK 57 pins these, so every mobile test suite failed.
  - **Fix:** those packages stay at the SDK's versions. The other updates stay, including Expo patch releases, supabase-js, Playwright and turbo. I also merged main in.
  - **Locally:** lint, typecheck, `pnpm audit` and **164/164 mobile tests** pass.
  - **History:** Dependabot closed #6 when the new ignore rule landed. I pushed the fix to its branch and reopened it. CI: **green** (secret scan, lint, typecheck, unit tests; pgTAP + web end-to-end). It stays open for you; nothing is merged until you say.

## 6. Pilot: one full pilot in mid-January 2027
- `docs/phase-6/PLAN.md` §1 and PROGRESS.md now say: **one full real-race pilot in mid-January 2027** (e.g. Sat 16 / Sun 17 Jan), **no December pilot**, fallback late January or early February. **High** (recorded)
- About 17 working days from 14 Dec to 8 Jan, against a Phase 6 must-have estimate of 14–18 days after Phase 4+5 approval. **Confidence 0.7** for mid-January; lower if the phone test needs a fix round.
- Before the pilot: real backups running, token valid, keep-alive green.

## 7. IR-001 (independent review of the graphics submission c67d6d5)
### 7.1 Recording the review: **done**
- **Committed unchanged** on `design/in-app-graphics` as `9e5f735` with your message "docs(design): independent review IR-001 of c67d6d5 (reviewer record, unedited)": `docs/design/reviews/IR-001-design-c67d6d5.md`, everything between the BEGIN and END markers. It is the only file in that commit, pushed as a normal fast-forward (no rebase or force). The commit ends with the standard attribution lines naming Claude, which also helps the IR-13 audit trail. **High**
- **Formatting:** chat formatting didn't alter anything. All tables parsed with consistent column counts and blank lines were intact, so **nothing was restored or changed**. **High**
- **Comment on Draft PR #7** links the file and states the verdict: design assets **CHANGES REQUIRED**; implementation **NOT AUTHORISED**. **High**
- **Not done, by your rules:** no edit to the review, no change to any design asset or document, no merge, rebase, approval or close of PR #7, and no finding closed or answered. **High**
- Note for the record: the review names the commit author (your name, as it appears in git history) in IR-13. That is unchanged, as the review must be. **High**

### 7.2 Colour decision: recorded, nothing changed
- Recorded in the CLAUDE.md decisions log and PROGRESS.md as **"palette change pending design review"**. **High**
- **Where lime (`#A3E635`) is used today** (from a search of the repo plus a pixel check of the images). **High** for code; **Medium** for images (colour-match estimate).

| Area | Where | How lime is used |
|---|---|---|
| Tokens | `packages/ui-tokens/src/index.ts` | `colors.lime` (light accent fill); **dark mode: `darkColors.lime` and `darkColors.leaf` are both `#A3E635`**, so in dark mode lime is also the **action/link colour** everywhere the app uses `c.leaf` |
| Token tests | `packages/ui-tokens/test/contrast.test.ts` | "ink on lime fill", "lime on forest", "dark: lime links on background", "lime must never be text on white" |
| Web tokens | `apps/web/src/app/globals.css` | `--color-lime: #A3E635` (Tailwind `bg-lime`, `text-lime`) |
| Web pages | `apps/web/src/app/layout.tsx` (wordmark "run**lime**"), `apps/web/src/app/page.tsx` ("Join the lime." headline), `apps/web/src/components/calendar/MonthCalendar.tsx` (`bg-lime` day fill), `apps/web/src/app/admin/(console)/organisers/page.tsx` (Charity badge) | Fill and accent text on dark/forest areas |
| App, light-mode fills | `apps/mobile/app/(app)/index.tsx` (Start run button fill), `src/components/Avatar.tsx` (initials circle), `src/components/MonthPager.tsx` (race-day fill + legend "Race") | `colors.lime` |
| App, dark-mode actions via `c.leaf` | `src/components/ui.tsx` (primary button, link button, chips, segmented control), `RsvpPanel.tsx`, `RaceCard.tsx` (badge), `AreaPicker.tsx`, `MonthPager.tsx` (today ring), `(auth)/index.tsx` (wordmark), `complete-profile.tsx` (checkbox + legal links), `edit-profile.tsx`, `notification-settings.tsx`, `notifications-explainer.tsx` (icon), `inbox.tsx` (unread dot), `report.tsx`, `request-club.tsx` | Lime in **dark mode only**; leaf `#3F7D0F` in light mode |
| App icon / splash | `apps/mobile/assets/icon.png` (~10% lime pixels), `adaptive-icon.png` (~5.5%), `splash-icon.png` (~17%) | Lime wedges in the artwork (backgrounds are forest `#14532D` in `app.config.ts`) |
| Native config | `app.config.ts`: adaptive icon + splash background forest, notification colour leaf | **No lime** |
| Emails | `supabase/templates/otp.html` (ink, forest, muted) | **No lime** |
| Maps | `RaceMap.tsx`, web `MapView.tsx`: route line leaf `#3F7D0F` | **No lime** |
| Design submission (PR #7, not on main) | `docs/design/IN-APP-GRAPHICS-REVIEW.md` + 20 of the SVGs in `docs/design/assets` (badges, empty-state illustrations) | Lime in the artwork (the designer's scope) |
| Brand docs (history) | `docs/phase-0/04-BRAND.md`, `00-OVERVIEW.md`, `03-SCREENS.md`, `docs/phase-2/REVIEW.md`, CLAUDE.md row "Fresh Lime", PROGRESS.md 6a (logo direction "lime wedges") | Text references |

The word "lime" in the product name (RunLime, `runlime` IDs, URLs) is the brand name, not the colour, and isn't listed.

**Planning note:** the biggest piece is **dark mode**, where lime is the action colour on every screen. One token swap covers it, provided the new dark action colour passes the same tests (≥ 4.5:1 on `#0B1210`). Light mode uses lime only in 4 fills.

### 7.3 IR-15 (app defect, mine): plan only, nothing built
- **Confirmed.** `headerTintColor: colors.forest` is static. Forest on the dark background `#0B1210` = **2.08:1**, which fails WCAG (4.5:1 for the title text; 3:1 for the back arrow). It is in **three** stacks, not one: `app/_layout.tsx`, `app/(app)/_layout.tsx` (most screens) and `app/(auth)/_layout.tsx`. **High**
- **One thing to check first:** none of the stacks sets a header background, and the app has no navigation theme. So the exact dark-mode header background needs a screenshot. If it stays light, the visible defect is a light header in dark mode rather than the tint alone. The fix below covers both. **Medium**
- **Fix, through the existing theme mechanism** (`useTheme()` in `src/lib/theme.ts`, which already follows the system colour scheme). In each of the three layouts:
  - `const { c } = useTheme()`;
  - `headerTintColor: c.leaf`, `headerStyle: { backgroundColor: c.background }`, `headerTitleStyle: { color: c.ink, fontWeight: '700' }`.
  - Light mode: leaf on white 5.06:1, the same look as today apart from forest → leaf. Dark mode: today's dark `leaf` gives 12.57:1.
- **Works with either palette.** The layouts use the role (`c.leaf` = action colour), never a hex. When you approve the new palette, its dark action colour drops into `darkColors.leaf` with no layout change.
  - A new token test asserts header tint vs header background ≥ 4.5:1 in **both** palettes, so a palette that fails can't ship.
  - A jest test renders each layout under light and dark schemes and checks the colours used.
- **Screenshots in both themes:** taken on the emulator from a **GitHub-built APK** (free, no Expo build). This needs a small `dark-mode` option in the Android UI check (`adb shell cmd uimode night yes`), then screenshots of a header screen in each theme, attached to the report.
- **Branch and dependencies:** a normal phase branch (`ir-15-header-contrast` from main), **no new dependencies**, CI green before main.
- **Effort:** about **0.5–1 day**, including the tests, the workflow option and screenshots. **Medium**
- **Build:** no Expo build of its own. It can ride on the **next planned Expo build**: a Phase 4+5 fix-round APK if your test finds issues, otherwise the **Phase 6 mid-phase APK** (after slice 6.2), both before the mid-January pilot. **Not started; waiting for your go.** **High** (plan)

### 7.4 IR-13: how the Graphics Designer can commit under their own identity
Two ways; both work with no access changes:
1. **Distinct author name** (per repository, on the designer's computer):
   `git config user.name "RunLime Graphics Designer"` and `git config user.email "<their own address or a GitHub noreply address>"`. Commits then show that author. With a GitHub account, the noreply address (Settings → Emails, "Keep my email address private") keeps any personal email out of this **public** repo.
2. **Role trailer on each commit**, keeping the current author:
   `git commit -m "Design: …" --trailer "Role: Graphics Designer"`, or add a last line `Role: Graphics Designer` after a blank line in the message. Check with `git log --format='%an %(trailers:key=Role)'`.
- **Recommendation:** use both, plus the designer's own GitHub account (added as a collaborator by you) so the PR shows who did what. Note that the current design commits carry a personal email address in the author field, which is visible in the public repo; option 1's noreply address avoids that for future commits. **High**

## 8. Still open for you
1. **Token expiry date** (§2).
2. **Backup keys**: redo them, then tell me to release real backups (§3).
3. IR-15: say when to build it (§7.3).
4. npm PR #6: CI is green; merging is your call (§5).
5. Your phone test: install the APK above **today**.
