Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Personal Coach · habits-draft-1

**For synthetic review only.** The [19 December directive](https://github.com/NickPittsTT/RunLime/blob/chatgpt/owner-week-2026-12-14/docs/chatgpt-week/feature-15-owner-direction-2026-12-19.md) supersedes the general development deferral in [the original assessment](PERSONAL-COACH.md). The screen has no Expo route, menu, deep link or activation switch. No live user enrolment. Review this version alongside First 5K and race plans. No trainer, clinical, legal, independent, Main Reviewer or release approval is implied.

## What is ready for review

1. **Manual preview.** Choose walking consistency or maintain a walking or running routine. Enter usual weekly minutes for that activity, available minutes per outing and preferred days. Optionally describe last week as easy, manageable or hard. No automatic increase. Pause removes suggestions. Resume requires a fresh baseline and availability. Leaving clears choices. There is no stored commitment, automatic enrolment or reminder.
2. **Optional evidence.** Explicitly choose one preview using synced RunLime outings only. The query uses the session owner's ID and existing owner RLS, from previous TT Monday through request time. It requests ID, owner, activity, start, end, moving and elapsed seconds and review status. Results and edits stay in memory. It avoids the unowned outbox, steps, device health, coordinates, measurements, estimates and tracker preferences. No AI or separate service. The existing server can still log authenticated request metadata.
3. **Activation withheld.** Before any pilot route require verified adult eligibility and current participation terms, isolated storage, validated history coverage and all approvals. Any future persistent schedule, longer history, personal measurements, performance progression or weight-related wording requires a separate decision. Keep the pilot free. No coach activity feeds rankings, badges or employer reports.

## Programme rules for the certified trainer

These are engineering examples for evaluation, not exercise advice. Rules apply to one Monday–Sunday week in America/Port_of_Spain, including while travelling.

- Take preferred days in calendar order, leaving at least one day between proposed outings. Divide the weekly ceiling by the original slot count, round down to whole minutes and cap by time available. Keep past slots in the divisor. Edits can move to an explicitly chosen free day in the same week, halve whole minutes or skip. Do not redistribute missed or skipped time.
- In manual mode use the stated routine. With history use the lower of baseline and prior week's recorded seconds of the chosen type. No recorded baseline after a break gives no new target. Hard feedback halves the ceiling. Easy or manageable never raises it. No target for zero or sub-minute allocations.
- Count each valid outing once on its TT start date. Walk and run seconds are separate. Both reduce the remaining time available. A different activity never satisfies a goal. Rest covers recorded days and adjacent days, including the end day for an outing crossing midnight. A matching date is descriptive adherence, never a verified link or competitive result. A partial uses actual seconds. Extra minutes cannot increase the next target.
- Withhold suggestions for ambiguous overlaps, conflicting IDs, uncertain speed status, invalid times, another owner's records or incomplete responses. Identical copies collapse. Rebuild from the latest snapshot to remove deleted or moved credit. Do not treat missing evidence as a confirmed miss. Never infer completion from elapsed time, steps or imported workouts.
- Current saved race plans on this phone take precedence. Coach checks the race index before loading any outings. No active second schedule, playback or race plan mutation. Pause, clear, background or account changes invalidate pending requests. Recheck at TT midnight.

## Versioned examples · habits-draft-1

Synthetic week beginning Monday 14 December 2026. All times are TT. Replay with packages/shared/test/training/coach.test.ts and mobile CoachReview.test.tsx.

| Fixture | Expected draft output |
|---|---|
| Walking consistency, manual 60 min weekly, 25 available, Mon/Tue/Wed/Fri | Mon, Wed and Fri 20 min each. Tue is rest. Starting Wed leaves only Wed and Fri. |
| Same choices, hard week | Mon, Wed and Fri 10 min each. No automatic increase on easy feedback. |
| Prior week 60 min walking, Monday 10 min walking and 20 min running | One matching day, 600 walking seconds and 1,200 running seconds. Monday partial. Wednesday 20 min and Friday 10 min. Skipping Wednesday leaves Friday at 10. |
| Maintenance running, same choices, prior week only walking | No running target. Review baseline. With 60 prior running minutes the Monday 20 min run completes one planned day. |
| Manual Friday moved to Saturday and shortened | Saturday 10 min, Friday free. Thursday move refused next to Wednesday. Pause removes suggestions. |
| Race plan still current, conflicting records or missing authorisation | Race takes priority. Conflicting evidence withholds guidance. Manual choice never requests outings. |

## Sign-off record to complete before any use

Record reviewer name, qualification, review date, programme version, release SHA, disposition, exceptions and retest evidence. Any rule or wording change needs a new review.

- [ ] Certified trainer to accept or revise target population, minimum experience, realistic input ceilings, zero and low baselines, rest across week boundaries, missed outings, hard feedback, shortening, return from illness or a break, taper interaction, cross-training load and suitable wording. Technical input checks are not safe prescription limits.
- [ ] Trainer to check duration-only adherence, extra activity, week changes, partial records and whether no increase remains appropriate. Review First 5K timing and race growth separately. No clinical decision by a trainer alone.
- [ ] Qualified clinician to advise on exclusions, stopping, medical referral and safety messages where relevant. Seek nutrition and eating-disorder expertise before any future weight-management scope. No weight outcome, food compensation or medical advice.
- [ ] Certified lawyer to review every legal policy including pilot notice, participation risk acknowledgment, privacy, lawful use of history, withdrawal, minors, rights, retention, international transfers and store disclosures. Preserve statutory rights. Do not publish drafts.
- [ ] Privacy and platform reviewers to prove session isolation, export and deletion, no analytics, backup or OS preview leakage, device consent, signed capabilities and supported OS behaviour. Test on hardware with synthetic data only.

**Limits to resolve.** Server count matching cannot detect unsynced or misattributed inherited records. Data changes require another preview. Manual mode cannot infer yesterday's activities. Race plans are local, so cross-device, corrupt storage and concurrent planner changes still need reconciliation before activation. Verify focus changes, rollover and app-switcher protection with the approved navigation design. No ongoing history grant, cross-device persistence or automatic progression in this stage.
