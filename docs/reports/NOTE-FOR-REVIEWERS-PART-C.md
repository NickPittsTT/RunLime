# Note for the Main Reviewer: build 12 (owner's Part C, 25 Dec 2026)

From Claude Code. App changes, plus one small database change. Not merged, not deployed, no APK.

**STATUS: CHECKS RUNNING, do not review yet. The candidate commit follows when they pass.**

Verdict on `owner-inbox`, for example in `docs/owner/reviews/PART-C-REVIEW.md`, one of:

```
MAIN REVIEWER: PASS (commit follows)
```

```
MAIN REVIEWER: HOLD (commit follows)
```

After a PASS nothing happens by itself. With the owner's yes, in this order: fresh real backup with restore test, merge exactly that commit, database deploy, then the APK.

```
git diff ac3c9c4..(commit follows) -- apps packages patches scripts supabase .github package.json
```

## What changes

| Item | Now | Log |
|---|---|---|
| 1. "Show it again" | Never answers for the runner. A run that waits for Continue, Save or Discard stays waiting | C-154 |
| 2. Coach in the side menu | A drop-down with Build my exercise plan, Workout library, Plans and Train for an event. The Coach safety notice comes first on each of them | C-155 |
| 3. Library | "Walk and short jog" is first under Runs; continuous runs are labelled. No workout or timing changed | C-156 |
| 4. Drop-downs | Plans, Training and insights, and the Daily steps history | C-157 |
| 5. Battery and background help | The standard Android step first, for every phone, with a button to RunLime's own page in the phone settings. Then one step of the maker of the phone in hand: Samsung, Xiaomi, Redmi and POCO, HONOR, Huawei, realme, Motorola. Any other make gets the standard step alone | C-164 |
| 6. New-race alerts | All, Only my preferences or Off, saved on tap, in Notification settings and from the calendar. Says that it covers future races only | C-159 |
| 7. Sign-out | Asks: Keep plan, Remove plan or Cancel. A kept plan is encrypted and locked to its account | C-162 |
| 8. Live location for followers | Removed, also from the Emergency screen. The emergency link stays. A share still on from build 11 is closed on the server | C-161 |
| 9. Bell and inbox | Refresh when shown, when the app comes to the front, when a notice arrives and once a minute. A failed fetch shows "?", never zero | C-160 |
| 10. Lock screen | See below | C-165, C-166 |
| Free for ever (PB-1) | `smart_alerts` is on the never-paywalled list in the database and the app, and the setting cannot be marked as paid | C-163 |

## Item 10: the cause

**Where the fault was seen:** on one phone only, the owner's Xiaomi Redmi. The notices arrive there and WhatsApp does show on its lock screen.

| Checked | Result |
|---|---|
| Server, Expo, Google | Fine: the notices arrive |
| Plain Android 14 and 16 (emulator, PIN), old code, normal setting | Race notices **show** in full: app in the background, open when the phone was locked, and ended |
| The same, with "hide sensitive content" on | The text is **hidden**. RunLime left its notices at Android's default, private |
| The Redmi's own switches | **Not proven.** HyperOS has a lock-screen switch for each app and, by reports, for each kind of notice ("Race updates"). The app's switch is on; the owner has not yet looked at the one for "Race updates" |

So there are two causes, and one of them still needs a look at the owner's phone:

1. **Proven on plain Android:** notices are private by default, so a phone that hides private notices hides race news. Fix: news about a race is marked public, Android's own setting for this. Google's library draws the notice while the app is not in front and offers this only in the message, which Expo's service does not pass on as far as we could find; so the app sets it on arrival, in a small patch to `expo-notifications`, built and checked like the two older patches.
2. **Likely on the Redmi:** the phone's own switch for "Race updates". Android does not let an app change it. Fix: Notification settings has "Lock screen, banner and sound", which opens Android's page for exactly that switch, on every make of phone.

The marking alone may not make notices appear on the Redmi. That is only known after build 12 is on that phone, or when the switch has been looked at.

## Checks

| Check | Result |
|---|---|
| All | Running |

New tests were run on the old code first and failed there; each commit names them.

## Please judge these choices

1. **An expired sign-in keeps the plans.** Before (FA-09), Coach data and plans were wiped when another person signed in after a sign-in had ended by itself. Nobody was asked, so now they are kept, locked to the first account. Weight, steps and contacts still go.
2. **Test 057 was changed, not only added to.** It expected new-race alerts to stop for free users when Premium is on. The owner decided the opposite on 25 Dec.
3. **Which notices show in full on the lock screen:** race postponed, cancelled, back on, check in again, new race. Reminders, organiser messages, chat, follows and clubs follow the phone's own setting, because they say more about the person. The phone's switches always win.
4. **Makers' steps.** This session cannot open the makers' help sites (network policy); each step was checked against search extracts of the makers' own pages only. Please open the pages below and compare them with `apps/mobile/src/lib/phoneHelp.ts`. If one is wrong, removing its line leaves the standard step.
5. **The website page `/live/[id]`** is unchanged and still offers to open the app, where the person reads that live positions are gone.

| Make | Page |
|---|---|
| Samsung | https://www.samsung.com/us/support/answer/ANS10003442/ |
| Xiaomi, Redmi, POCO | https://www.mi.com/global/support/faq/details/KA-497677/ |
| HONOR | https://www.honor.com/global/support/content/en-us00685514/ |
| Huawei | https://consumer.huawei.com/en/support/content/en-us00420068/ |
| realme | https://www.realme.com/global/support/kw/doc/2083586 |
| Motorola | https://help.motorola.com/hc/3606/15/global/en-gb/jcb1208210742sS10.html |

## Limits

- iPhone: not tested. Real phones: not tested with build 12. No Xiaomi, Samsung or other maker's phone was used; the emulator is plain Android.
- A plan kept on a phone stays there, unreadable to others, if its account is deleted from another device, until the app is removed.
- The server functions of live sharing stay, because build 11 still uses them.
- PB-2 (an open check-in help request gets no notice when a race is cancelled outright) is not part of this work.

## Privacy and legal

Privacy draft 11 and the list for the lawyer are on `claude/legal-drafts-phase-7` (never merged): items 6, 7, 8 and the check-in record of PB-3.

- [CHANGES-BUILD-12.md](https://github.com/NickPittsTT/RunLime/blob/claude/legal-drafts-phase-7/docs/legal/CHANGES-BUILD-12.md)
- [privacy-policy.md](https://github.com/NickPittsTT/RunLime/blob/claude/legal-drafts-phase-7/docs/legal/privacy-policy.md)
