# Messages 2026-12-20-01, 2026-12-14-04, 2026-12-18-01, 2026-12-19-01 and 2026-12-19-02: timer fix, profile logo, menu and photo options, website location, sample CSV (20 Dec 2026, Port of Spain)

> **No new APK yet** (your rule: none until the timer bug is fixed and tested). Keep APK `611ab294` installed for now.
>
> **Where things stand.**
> - **Timer bug (20-01 §1, HIGH): fixed and tested.**
>   - On the old code, the emulator reproduced your report exactly: 0:00 and "Auto-paused" at the start.
>   - With the fix, the timer runs from Start and the header says "Running".
>   - Four new tests cover your four scenarios; they fail on the old code and pass on the new.
>   - The emulator also found a second, smaller problem: a phone standing still can send few GPS updates. That is fixed too (section 1).
>   - Emulator, fixed code: every step of your scenario passes, and **the saved time matches the screen exactly (303 s = 303 s)**. CI is green, and `main` is updated (`fe51341`). The next APK can be built.
> - **Profile (14-04 + 19-01):** the landscape banner is gone everywhere. The approved logo plaque is on the Profile screen, with the tagline underneath. Checked light/dark, normal and small (360 dp) screens.
> - **Two decisions for you** (section 3):
>   - menu option **A** or **B**;
>   - the photo wording.
>
>   Screenshots of both options are included.
> - **Website "Use my current location" (20-01 §3): found and fixed.** Our own security header blocked location for the whole site. It is live on staging now, with clearer error messages.
> - **Sample results CSV (20-01 §4): added** under the file picker in the Results panel.
> - **Phase 7:** nothing built. 18-01 §1/§2 are recorded in the new integration checklist (`docs/phase-7/INTEGRATION-CHECKLIST.md`), for when Codex's work is reviewed and you approve integration.

Confidence: **High** = read in a log, response or file today; **Medium** = inferred or partly checked; **Low** = not checked.

## 1. Message 2026-12-20-01 §1 (HIGH): timer with Auto-pause ON from Start

### What was wrong, and why the 13 Dec C1 fix missed it

| | |
|---|---|
| Symptom (your test, 19-02 and 20-01) | Start with Auto-pause **on** → the time stays at 0:00 and the run looks stopped. Switch Auto-pause **off** → 0:01, counting from there. |
| Root cause | With Auto-pause on, the old code didn't measure time from Start. It added up the time between **route points**, and a route point is only saved every 5 m. Standing still at the start makes no route points, so nothing was counted. The screen also showed "Auto-paused" from second 0, and while moving the time went up in 2-second jumps as route points arrived, so it looked frozen. **High** (reproduced on the emulator, below) |
| Why C1 (13 Dec) missed it | The C1 fix made switching apply "from that moment only, time already counted never changes". That was correct, but the time already counted was **0**, so switching off kept the 0 and started from there: your 0:01. All of C1's tests and emulator steps **started by moving** before any switch. None started with Auto-pause on while standing still, so the "nothing counted at the start" path was never exercised. **High** |
| Fix (`32ea88d`) | Both modes now use **clock time from Start**, minus only what shouldn't count: manual pauses; auto-paused stretches; and, for the saved run only, recording gaps. An auto-paused stretch only starts **after the run has been moving**, never at second 0, and only 10 s after slowing down, so the first 10 s of standing still count and the timer never goes back. Switching closes a stretch at the moment of the switch, so the time never resets or jumps. Splits use the same counted time. |
| Second fix found by the emulator (`fe51341`) | After moving, if **no new GPS fix** arrives while standing (the emulator does this, and a still phone can too), the old rule waited for a fresh fix before pausing. So the timer kept counting about 37 s instead of holding after 10 s, and the saved run then dropped standing time under the 30 s gap rule (saved 219 s vs 233 s on screen). Now "no fix since the last route point" also means standing still. If a late batch of fixes shows you were moving, that time still counts. |

### Tests you asked for (all in `packages/shared/test/runs.test.ts`; all fail on the old code, pass on the new)

| Scenario | Checked | Old code | New code |
|---|---|---|---|
| ON from Start, standing still | time at 1, 5, 15, 30, 60 s equals the clock; never "Auto-paused" | 0 s | = clock ✔ |
| ON from Start, standing 20 s, then moving | 20 s at 20 s; 200 s at 200 s; saved = 200 s | 0 s at 20 s | ✔ |
| ON, then OFF at 30 s | +1 s every second, no reset; saved = 90 s | 0 → 0:01 | ✔ |
| OFF, then ON at 50 s while moving, then standing | no jump over 1 s; "Auto-paused" after standing; saved = screen | 2 s jumps | ✔ |
| (new) moving, then standing with no fixes at all | holds 10 s after the last route point; saved = screen; a late batch that shows movement counts | kept counting | ✔ |

Shared tests 184/184, app tests 348/348, typecheck and lint pass. **High**

### Emulator (GitHub-built APK, local database), part D of the Phase 6 run check

| Step | Before (old code `7e897fc`, run 50666605141) | After (``fe51341``, run 50677139567) |
|---|---|---|
| D1 ON from Start, standing 30 s | **FAIL**: 0 s, header "Auto-paused" (your bug) | **PASS**: 42 s, header "Running" |
| D2 then moving 200 m | time 0 → 38 s (the standing start not counted) | **PASS**: 42 → 116 s (the standing start counts) |
| D3 switch OFF while standing | 38 → 43 s, then counting | **PASS**: no reset, keeps counting (116 → 187 → 227 s) |
| D4 switch ON again while standing | **FAIL** | **PASS**: "Auto-paused", time holds at 303 s over 15 s, never goes back |
| D5 saved time = screen at Stop | **FAIL**: saved 203 s, screen 189 s | **PASS**: saved 303 s = screen 303 s |
| Rest of the run check (lock screen 12 min, R3, R0, RO, off switch, voice) | pass | all pass (lock screen 723 s locked, R3, R0, RO, off switch, voice coach) |

![Timer before the fix: 0:00 Auto-paused at the start](img/timer-before-2026-12-20.jpg)

![Timer after the fix: Running at 0:48 from Start; counting after switching off; Auto-paused and holding after switching on while standing](img/timer-after-2026-12-20.jpg)

An earlier run on the first fix (`32ea88d`, run 50666679031) passed D1 but showed the two problems described above (no-fix standing, and a switch tap that missed). Both are fixed in `fe51341`.

RETEST.md: new rows **C1b-1 to C1b-4** (your four scenarios) under C1. **C5** is marked "retest with the 20 Dec fix" (walk at least 1 minute, then stand still).

## 2. Messages 2026-12-14-04 and 2026-12-19-01: header banner removed, logo plaque on Profile

| Item | Done |
|---|---|
| Landscape banner removed everywhere (14-04) | Removed: the banner component, its six image files (light/dark × 3 sizes), its slot and its hash rows. It was only used on Profile. No other graphic changed. Design-branch files untouched. **High** |
| Profile plaque (19-01) | `profile-header@1x/2x/3x.png` copied byte for byte from design commit `9b4b2f8` (SHA-256 checked). Shown as: a native Image, 3.2:1, contain, rounded corners, theme padding, accessibility label "RunLime", the same dark plaque in light and dark mode. "Run • Discover • Belong" is separate centred native text. The preview PNG/SVG is not used. Nothing else changed. **High** |
| Checked | Emulator: light and dark at the normal width, and light and dark at **360 dp** (720 × 1520 px, density 320). App test updated (label "RunLime", tagline present, no banner). **iOS not tested.** |
| Too heavy or tall on a small screen? | **No, I don't think so.** At 360 dp it is about 100 dp tall, roughly a seventh of the screen, and the greeting and details still show above the fold. I did not shrink it. |

Left: before (banner). Then after: light, dark, light 360 dp, dark 360 dp.

![Profile before and after](img/profile-header-2026-12-20.jpg)

## 3. Messages 2026-12-20-01 §2 and 2026-12-18-01 §3: menu discoverability and the photo path (your choice)

### Audit: how you post a photo today (APK 611ab294)

| Where | What it says now | Problem |
|---|---|---|
| Side menu → "Race photos" | Opens a feed called "Following"; the "Post a photo" button is at the **bottom**, after every photo | The menu name says where photos are, not that you can add one; the button is hard to find |
| Profile | "Post a photo" button under "Race photos" | Fine, but deep in the page |
| Race page | "Post a photo" only after you've checked in, at the bottom of the gallery | Not clear why it's missing before check-in |
| Upload screen | Title "Post a photo", button "Post" | OK |
| Shoes, Leaderboards, Profile | Inside the closed "Run", "Community" and "Me" groups | Two taps, and you need to know which group |

### Proposed photo wording (in both options; "Cheer" unchanged; no new art)

- **Race photos screen:** a big **"Share a race photo"** button at the top.
- **Race page:** "Share your photo from this race", with the line "Runners who checked in at this race can share photos here."
- **Profile:** "Share a race photo".
- **Upload screen:** title "Share a race photo", button **"Share"**.

Alternatives if you prefer: "Add a photo" / "Add your race photo".

![Photo wording: before (Profile), then Race photos, race page, profile, upload](img/photos-wording-2026-12-20.jpg)

### Option A: most-used items at the top of the side menu

The top of the menu is: Start a run, My races, Run history, Race photos, Shoes, Leaderboards, Profile and badges. The groups below keep the rest. One tap after opening the menu; Home unchanged.

Trade-off: the menu gets longer, so "Settings and help" now needs a scroll on this screen size.

![Option A: menu before, then option A light and dark](img/menu-option-a-2026-12-20.jpg)

### Option B: a shortcuts row on Home

Under the calendar: **Share a photo · Race photos · Shoes · Leaderboards · Profile**. The menu is unchanged. Zero taps to see them; it adds a row to Home.

![Option B: Home light and dark, menu unchanged](img/menu-option-b-2026-12-20.jpg)

Both are on proposal branches (`claude/menu-option-a`, `claude/menu-option-b`), not on `main`. App tests pass on each (349/349 on B). **Please pick A or B** (or both) and the wording; I'll put your choice on `phase-6`.

## 4. Message 2026-12-20-01 §3: website "Use my current location"

| | |
|---|---|
| Cause | Our own security header said `Permissions-Policy: geolocation=()`, which **turns location off for every page of the site**. The browser refuses before asking you, and that looks like "denied". It was not the secure origin (the site is https), a cached denial or a timeout. **High**: reproduced locally in Chromium with location granted: blocked "by permissions policy" under the old header, works under the new one. |
| Fix (`a9dc189`) | The header now allows location for our own site only (`geolocation=(self)`); camera and microphone stay off. Errors now say which case it is: **blocked** (with Chrome on Android steps: lock icon → Permissions → Location → Allow, or Settings → Site settings → Location), **unavailable** (turn on Location / Google Location Accuracy), or **timed out** (try again outdoors or near a window). |
| Tests | Website test pins the header; a new end-to-end test gives the browser a location and checks that "Use my current location" fills the start pin (10.65050, -61.50000). CI passed. |
| Live | Deployed to staging from `main` (`88209b3`, "Deploy web" passed). **Medium**: I can't open the staging site from here, so I haven't seen it live. Please retry on your phone; if Chrome still says blocked, follow the steps in the error message once (Chrome may remember the earlier refusal). |

## 5. Message 2026-12-20-01 §4: sample results CSV

"**Download a sample CSV**" link under the file picker in the Results panel (organiser and admin). The file has `Place, Bib, Name, Category, Time`, with 8 rows of "Sample Runner One…Eight". Tests: the results parser reads the sample (8 rows, last time 1:02:15 = 3735 s), and the end-to-end test checks the link and the file's header. Live on staging with the deploy above. **High**

## 6. Message 2026-12-18-01 §1/§2 and 2026-12-20-01 §5

- **§1 5K plan reachable** from the side menu **and** from a race page ("Train for this race"). This is a checklist item in `docs/phase-7/INTEGRATION-CHECKLIST.md`, to verify with screenshots at integration. Codex builds it.
- **§2 daily steps** (Phase 7, Codex, Health Connect). Checklist items:
  - personal stats only, never on boards, team boards or badges;
  - not on public profiles;
  - in-context permission with an off switch;
  - in the L7 Health Connect legal draft;
  - free basic.
  - I have not edited the L7 legal draft: it is part of Codex's Phase 7 legal work. Tell me if you want me to add the steps paragraph now.
- **20-01 §5:** noted. C4 (1.5 km walk) and OR (official results) stay open for you.

## 7. Checks run

| Check | Result |
|---|---|
| CI on `phase-6` (`ed06d79`, then the merge commit `88209b3`) | Passed. The first run on `88209b3` failed one website end-to-end step ("Saved." not shown within 5 s) that had passed on identical app code 20 minutes earlier; the single re-run passed. I count it as a one-off but will watch for it. **High** |
| Dependency audit | A **new critical advisory** for `vite` (test tooling only, never in the app or website) failed CI. Patched to 7.3.8 (`ed06d79`), within the 72-hour rule. **High** |
| `main` | Fast-forwarded to `88209b3` (timer fix 1, profile, website, CSV). `fe51341` (timer fix 2) goes to `main` once its CI and emulator check pass. Now **`main` = `fe51341`** (CI 50677133060 green, emulator 50677139567 green). **High** |
| Emulator | Graphics screens incl. the profile plaque and 360 dp (run 50666953354, all pass); photo screens on option A (50667460639, pass); option B screens (50673833983, pass); option A screens (50673845664, pass); Phase 6 run check before/after (section 1). |
| Not tested | iOS; a real phone (needs the next APK); the live staging website (blocked from this environment). |

## 8. Credentials and settings

**No credentials, keys, tokens or environment variables were created, changed or deleted. No build sync** (no APK was built). **High**

## 9. Other notes

- **A branch named `claude/phase-7-integration`** is running emulator checks on GitHub. **I did not create it** and have not touched it. Please check who started it (another session or assistant?).
- Dependabot's own "Dependabot Updates" job failed on `main` while refreshing its grouped update. That is GitHub's job, not caused by these changes, and I left it alone.
- Next APK: Expo build **9 of 15** this month, after your option pick (or now, without the menu change, if you prefer; say which).

## 10. Questions for you

1. **Menu: option A, option B, or both?**
2. **Photo wording:** "Share a race photo" / "Share", or "Add a photo" / "Add"?
3. **APK timing:** build now with the timer fix (menu as it is today), or wait for your answer to question 1?
4. **Steps in the L7 Health Connect draft:** leave it to Codex's Phase 7 legal work, or should I add the paragraph now (docs only)?
