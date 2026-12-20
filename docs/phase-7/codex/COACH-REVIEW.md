Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Personal Coach · habits-draft-2

**For synthetic review only.** The [19 December directive](https://github.com/NickPittsTT/RunLime/blob/chatgpt/owner-week-2026-12-14/docs/chatgpt-week/feature-15-owner-direction-2026-12-19.md) supersedes the general development deferral in [the original assessment](PERSONAL-COACH.md). The screen has no Expo route, menu, deep link or activation switch. No live user enrolment. Review this version alongside First 5K and race plans. No trainer, clinical, legal, independent, Main Reviewer or release approval is implied.

## Changes since habits-draft-1

The [fifth independent review](https://github.com/NickPittsTT/RunLime/blob/chatgpt/owner-week-2026-12-14/docs/chatgpt-week/reviews/CX-REVIEW-005-6875967.md) identified two new approval gates. The review harness now requires account-specific race status and a revision covering changes across devices. Only the tests supply this information. No production provider or new account data collection has been added. With no provider the screen cannot create a schedule.

The draft input range matches the existing examples, from 0 to 60 usual minutes weekly and 1 to 25 available per outing. These are test limits with no claim of medical suitability. Reject larger inputs without substituting a different baseline. The certified trainer must specify appropriate bounds and exclusions before any use. There is no automated progression.

## What is ready for review

1. **Manual preview.** Choose walking consistency or maintain a walking or running routine. Enter usual weekly minutes for that activity, available minutes per outing and preferred days. For Monday activity confirm the previous Sunday was a rest day. This optional choice applies only to this TT week. Optionally describe last week as easy, manageable or hard. No automatic increase. Pause removes suggestions. Resume requires a fresh baseline and availability. Leaving clears choices. There is no stored commitment, automatic enrolment or reminder.
2. **Optional evidence.** Explicitly choose one preview using synced RunLime outings only. Only simulated verified coverage allows the query in these tests. The query uses the session owner's ID and existing owner RLS, from previous TT Monday through request time. It requests ID, owner, activity, start, end, moving and elapsed seconds and review status. Results and edits stay in memory. It avoids the unowned outbox, steps, device health, coordinates, measurements, estimates and tracker preferences. No AI or separate service. The existing server can still log authenticated request metadata.
3. **Activation withheld.** Before any pilot route require verified adult eligibility and current participation terms, isolated storage, validated history coverage and all approvals. Any future persistent schedule, longer history, personal measurements, performance progression or weight-related wording requires a separate decision. Keep the pilot free. No coach activity feeds rankings, badges or employer reports.

## Programme rules for the certified trainer

These are engineering examples for evaluation, not exercise advice. Rules apply to one Monday–Sunday week in America/Port_of_Spain, including while travelling.

- Protect the week boundary. Without explicit confirmation, leave Monday free even after a move. A recorded Sunday run or walk overrides confirmation. Never carry confirmation to a later week. The withheld Monday allocation stays unused.
- Take preferred days in calendar order, leaving at least one day between proposed outings. Divide the weekly ceiling by the original slot count, round down to whole minutes and cap by time available. Keep past slots in the divisor. Edits can move to an explicitly chosen free day in the same week, halve whole minutes or skip. Do not redistribute missed or skipped time.
- In manual mode use the stated routine. With history use the lower of baseline and prior week's recorded seconds of the chosen type. No recorded baseline after a break gives no new target. Hard feedback halves the ceiling. Easy or manageable never raises it. No target for zero or sub-minute allocations.
- Count each valid outing once on its TT start date. Walk and run seconds are separate. Both reduce the remaining time available. A different activity never satisfies a goal. Rest covers recorded days and adjacent days, including the end day for an outing crossing midnight. A matching date is descriptive adherence, never a verified link or competitive result. A partial uses actual seconds. Extra minutes cannot increase the next target.
- Withhold suggestions for ambiguous overlaps, conflicting IDs, uncertain speed status, invalid times, another owner's records or incomplete responses. Identical copies collapse. Rebuild from the latest snapshot to remove deleted or moved credit. Do not treat missing evidence as a confirmed miss. Never infer completion from elapsed time, steps or imported workouts.
- Current saved race plans on this phone and simulated plans on another device take precedence. An unknown race state holds both modes. Missing or stale outing coverage holds history use and allows a separate manual choice when race status is clear. Coach checks the race index before loading any outings. No active second schedule, playback or race plan mutation. Pause, clear, background or account changes invalidate pending requests. Recheck at TT midnight.

## Versioned examples · habits-draft-2

Synthetic week beginning Monday 14 December 2026. All times are TT. Unless stated otherwise, fixtures confirm the previous Sunday was a rest day and race status is clear. Replay with packages/shared/test/training/coach.test.ts and mobile CoachReview.test.tsx.

| Fixture | Expected draft output |
|---|---|
| Walking consistency, manual 60 min weekly, 25 available, Mon/Tue/Wed/Fri | Mon, Wed and Fri 20 min each. Tue is rest. Starting Wed leaves only Wed and Fri. |
| Same choices, hard week | Mon, Wed and Fri 10 min each. No automatic increase on easy feedback. |
| Prior week 60 min walking, Monday 10 min walking and 20 min running | One matching day, 600 walking seconds and 1,200 running seconds. Monday partial. Wednesday 20 min and Friday 10 min. Skipping Wednesday leaves Friday at 10. |
| Maintenance running, same choices, prior week only walking | No running target. Review baseline. With 60 prior running minutes the Monday 20 min run completes one planned day. |
| Manual Friday moved to Saturday and shortened | Saturday 10 min, Friday free. Thursday move refused next to Wednesday. Pause removes suggestions. |
| Sunday outing then Monday plan, Sunday unknown, or recorded late Sunday activity despite rest confirmation | Monday stays free. No move into Monday. No redistribution. Verify again across New Year and after travel. |
| Baseline 61 min, outing 26 min or unavailable race status | No schedule. Revisit the input or check verification status. |
| Another device adds a race, changes or deletes an outing, or reports unsynced activity | Discard the affected preview. Review again with fresh permission or continue manually if the race check allows. |
| Race plan still current, conflicting records or missing authorisation | Race takes priority. Conflicting evidence withholds guidance. Manual choice never requests outings. |

## Sign-off record to complete before any use

Record reviewer name, qualification, review date, programme version, release SHA, disposition, exceptions and retest evidence. Any rule or wording change needs a new review.

- [ ] Certified trainer to accept or revise target population, minimum experience, realistic input ceilings, zero and low baselines, rest across week boundaries, missed outings, hard feedback, shortening, return from illness or a break, taper interaction, cross-training load and suitable wording. Technical input checks are not safe prescription limits.
- [ ] Trainer to check duration-only adherence, extra activity, week changes, partial records and whether no increase remains appropriate. Review First 5K timing and race growth separately. No clinical decision by a trainer alone.
- [ ] Qualified clinician to advise on exclusions, stopping, medical referral and safety messages where relevant. Seek nutrition and eating-disorder expertise before any future weight-management scope. No weight outcome, food compensation or medical advice.
- [ ] Certified lawyer to review every legal policy including pilot notice, participation risk acknowledgment, privacy, lawful use of history, withdrawal, minors, rights, retention, international transfers and store disclosures. Preserve statutory rights. Do not publish drafts.
- [ ] Privacy and platform reviewers to prove session isolation, export and deletion, no analytics, backup or OS preview leakage, device consent, signed capabilities and supported OS behaviour. Test on hardware with synthetic data only.

**Limits to resolve.** The synthetic revision and notification contract cannot certify production outboxes or device identity. Require an approved authority for ownership, coverage from prior TT Monday through preview time, concurrent plan exclusion, withdrawal, offline devices and monotonically changing revisions. Prove data loss or a delayed update cannot silently restore a schedule. The manual path relies on the participant for rest information. Verify corrupted storage handling and changes during edits. Verify focus changes, rollover and app-switcher protection with the approved navigation design. No ongoing history grant, cross-device persistence or automatic progression in this stage.
