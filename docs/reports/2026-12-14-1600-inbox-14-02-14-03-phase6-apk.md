# Messages 2026-12-14-03 and 2026-12-14-02: Phase 7 handed to Codex; interim logo in, first Phase 6 test APK (14 Dec 2026, Port of Spain)

> **Install the Phase 6 test APK:** https://expo.dev/artifacts/eas/NsBNAlLfK98O2oQfp1xhsLywIwbjRgSzuNlcUsovo_E.apk (open it on your phone). Then follow `docs/phase-6/RETEST.md`.
> - Expo build `611ab294` (Android build **8 of 15** this month), made from `main` at `1840d04`. It talks to **staging**.
> - **Uninstall the old RunLime app first**, then open the link on your phone.
> - **What to test:** `docs/phase-6/RETEST.md`. It has the Phase 4+5 carry-overs C1–C5 and R3, and 21 new Phase 6 checks (L1 logo … W1 website).
> - Voice motivation lines are **off** until you approve them. The coach speaks updates only.
>
> **Where things stand.**
> - **The interim logo is in** (section 1):
>   - the launcher icon is the shoe only, on dark green;
>   - the splash screen shows the full logo;
>   - the first screen, the sign-in screen and the side menu show the full logo on a dark panel.
>   - Screenshots, light and dark, are in section 2.
> - **The APK was built only after every check passed** (section 3). That covers CI and every Phase 6 emulator screen, light and dark. It also covers the 13-06 lock-screen rules: stats on the lock screen for 12 minutes locked, plus R3, R0, RO, the off switch, and the voice coach with the screen locked.
> - **Phase 6 is now on staging** (database, Edge Functions and website), because your test APK needs it. Phase 6 still needs your approval after testing; staging is the test system, not a release.
> - **The photo purge is on** (12-month deletion, the secret you approved on 12 Dec). Section 4 has the details, and section 6 has the two credential changes.
> - **Phase 7: I am not building it (message 2026-12-14-03).** Codex builds all of Phase 7 on `codex/phase-7-logic`. See the 14-03 section below.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 0. Message 2026-12-14-03: Codex builds Phase 7; I don't

| Item | Done |
|---|---|
| 1. Stop Phase 7 work; park anything started on `claude/phase-7-paused` | **No Phase 7 work had started.** No `phase-7` branch exists locally or on GitHub, and nothing is uncommitted. So there is **no `claude/phase-7-paused` branch**: it would be empty. **High** |
| 2. Integrate Codex's Phase 7 later | Not before the Main Reviewer's review and your approval. Then: integration checklist, merge, every test (pgTAP, end-to-end), device and emulator checks, staging deploy, APK. I have not read or touched `codex/phase-7-logic`. |
| 3. Meanwhile: Phase 6 fixes from your testing; keep `main` stable | Waiting for your RETEST.md results and in-app feedback. `main` is green (CI on `1840d04`). Commits stay small with clear messages; no history rewrites on `main`. |
| 4. Phase 8A planning (docs only) | Can continue: the wipe-script plan and the security re-check plan. No credentials. |
| Rule recorded | CLAUDE.md: the "Other assistants' branches" rule now says Codex builds all of Phase 7 and Claude only integrates; new decisions-log row for 14-03. |

## 1. Message 2026-12-14-02, item by item
| Item | What I did | Status |
|---|---|---|
| Source | Copied only `runlime-interim-logo-1254.png` from design commit `09a5061`. **SHA-256 checked: `bcc0d6d2…ef11`, matches the README.** Nothing else from the design branch | Done. **High** |
| Launcher icon (adaptive) | **Shoe-only crop, no text**, centred inside the 66/108 safe zone, on a solid `#0B1210` background. The art's own dark background fades into it, so there's no visible square. I checked the **round, squircle and square masks and 48 px** before building: the shoe, the lime slice and the laces read at 48 px. The legacy icon is the same shoe on `#0B1210` | Done. **High** (emulator); the contrast on a real phone (MR-24) is your L1 check |
| Splash screen | The full logo (shoe and wordmark) on `#0B1210`. **One fix on the way:** Android 12 and later show the splash image inside a circle, and the first build cut the wordmark ("RunLim"). The logo now sits small enough to fit, and the emulator shows the whole wordmark | Done. **High** |
| In-app logo | The full logo on a dark panel on the **first screen** (it replaces the "runlime" text), the **sign-in screen** and the **side-menu header**, light and dark. The app has **no About screen**, so there is no logo there (nothing new was added) | Done. **High** |
| Notification small icon | **Kept the current one.** I tried a white shoe silhouette made from the art. At notification size it was a shapeless blob, so I didn't use it (the message allowed this) | Kept. **High** |
| How it's made | `scripts/interim-logo-assets.py` makes every file from the source PNG. I re-ran it and got byte-identical files. Swapping in the final logo later is one script run plus screenshots | Done |
| Gate change (replaces 13-03) | Recorded in CLAUDE.md. **APK built** (top of this report) | Done |
| Voice motivation lines | Still off (`voice.motivation_lines_approved` = false) | Unchanged |
| Codex branch | Not touched | Unchanged |

## 2. Screenshots, light and dark (emulator, Android 14)
Left to right: splash, launcher icon (system App info page), first screen, sign-in, side menu.

![Interim logo, light](img/logo-interim-light-2026-12-14.jpg)
![Interim logo, dark](img/logo-interim-dark-2026-12-14.jpg)

## 3. Checks before the APK (what was and was not tested)
| Check | Result |
|---|---|
| CI on `1840d04` (the APK's code): gitleaks, lint, typecheck, unit tests, pgTAP (1023), Security Advisor, website end-to-end | **success** (49310297259). **High** |
| Graphics, chat, heat guide, Start screen, feedback and **logo** screens, light and dark (APK built on GitHub against a local Phase 6 database) | **All PASS** (49294315264 on `9a543a1`, the same app code as the APK). **High** |
| Photo screens (post, feed, race gallery, profile grid) | **PASS** (49289178147). **High** |
| **13-06 lock-screen rules and run checks** (phase6-run) | **All PASS** (49300153711 on `326289b`, the same app code). **High**: <br>• **Lock screen:** 6 samples over **724 s locked** all show time · distance · pace, and the distance grows (0.62 → 3.02 km) <br>• **Off switch:** no updates with `tracker.lockscreen_stats_enabled` off <br>• **R3:** auto-pause off, standing still, locked; the time kept counting (700 → 767 s) <br>• **R0:** Stop → summary within 2 s; run saved <br>• **RO:** after swipe-away and force-stop, reopening offers the unfinished run, and it saves <br>• **Voice coach:** speaks with the screen locked (3 messages over 3 km) |
| APK checks on the Expo build (secret scan, no background location, native patches, signing) | **Pass** (Mobile build logs run 49319940261): no secrets found; location permissions fine, coarse and the location foreground service only, **no background location**; lock-screen and voice native patches present; Firebase config present; signing SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`, unchanged. Emulator check on this exact APK: **6/6 PASS** (run 49326101608): "too far" 2 km out, checked in next to the pin, live 0.99 km for 1.00 km, lock-screen notification grows 0.54 → 0.92 km with the screen off, Stop → summary within 2 s, "Saved." within 60 s, run on staging 1000 m linked to the race. Two earlier tries failed: (1) the emulator's Bluetooth service crashed and its system message covered Stop; (2) the first-run "Join the leaderboards?" dialog (slice 6.3) covered "Saved." (the run was saved). The test steps now answer "Not now"; **no app change, same APK** |

**On the way (fixed, no app change):** three Phase 6 run-check attempts failed **before any test ran**. The build server couldn't download a Gradle plugin ("not found"), although the plugin exists. The emulator checks now try the build three times and clear Gradle's download cache between tries. The fourth attempt built and passed everything. **High**

**Not tested:**
- Anything on a real phone: that's your test list.
- The launcher icon on a real home screen (the emulator check used the App info page).
- Notifications from staging to the APK. Push was already tested in Phase 3; nothing changed there.

## 4. What changed on staging today
- **Phase 6 is deployed** (`main` = `1840d04`):
  - all Phase 6 database changes;
  - the new Edge Functions (photos, chat images, feedback, and the updated admin alerts and data download);
  - the website (admin Feedback, Surveys and Usage pages, the free-plan space meters and banner).
  - Deploys 49309194978 (database), 49309195032 (website) and 49311897103 (database again, for the photos fix). **High**
- **Phase 6 test data:** none added to staging. Your test races and accounts are as before. **High**
- **Daily free-plan warning:** now active (banner and meters on the website; the email comes with the daily admin alerts once a limit passes 80%). Today both are far below 80%. **Medium** (I didn't read the hosted figures myself; you'll see them on the Overview)
- **Photo purge (12 months, owner-approved 12 Dec):** on. Two problems on the way, both fixed:
  1. The secret-setting workflow used the newest Supabase command-line tool, which now asks "are you sure?" and changed nothing. That workflow and two others like it are now pinned to the version the website deploy uses.
  2. Supabase's gateway refused the scheduler's call because it carries no user token. The photos function now accepts calls without a user token, like the push and alert functions. It still requires the secret for the purge and still checks every signed-in user itself.
  - **Final check:** a wrong secret is refused (401); the right one runs (`{"purged":0}`, since no photo is 12 months old). **High**

## 5. Inbox messages, by ID
| ID | Status |
|---|---|
| **2026-12-14-02** | **Done** (this report): interim logo in; Phase 6 test APK delivered |
| 2026-12-14-03 | Done (section 0) |
| 2026-12-13-08 | Build part **replaced by 2026-12-14-03**: Codex builds Phase 7; I only integrate it after review and your approval |
| 2026-12-13-09 | In the dated plan (previous report, section 4) |
| 2026-12-12-01 | Done, including the photo purge (today) |
| Earlier | As in the previous report |

## 6. Credentials
- **`PHOTOS_PURGE_SECRET` (Supabase function secret, staging), approved 12 Dec (message 2026-12-12-01, item 5g, "only when Phase 6 goes to staging"):** created by `configure-photo-purge`.
  - The first run (49309830155) stopped before changing anything.
  - The second (49310014395) set it.
  - The third (49312191133) **set a new value** and stored the same value for the scheduler, after the gateway fix.
  - Nothing secret was printed. **High**
- **Public build sync** (the documented exception): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_WEB_URL` were set in Expo's "preview" environment for this build. **High**
- **`ALLOWED_ORIGINS`:** reset to the staging website address by the routine website deploy (same value as before). **High**
- Nothing else was created, changed or deleted.

## 7. Questions for you
1. **Test the APK** with `docs/phase-6/RETEST.md`. Send results by number, or use Send feedback in the app.
2. Still open:
   - voice lines approval (`docs/phase-6/VOICE-LINES.md`);
   - survey draft;
   - Sentry account (I'll ask before storing the DSN);
   - Firebase key restriction;
   - pilot race date.

---
Previous report: [2026-12-14-1400 answers, 6.29 and the storage warning](2026-12-14-1400-answers-6.29-storage-warning.md).
