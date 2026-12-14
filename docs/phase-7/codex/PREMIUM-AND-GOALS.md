Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Premium and goals beyond race day

## Recommendation for Friday

Retain race-date preparation. Test **consistency without a booked race** as the first additional coaching idea.
A walker with two free evenings can judge whether a plan fits their week without choosing a distance or a finish time.
Ask casual 5 km participants how they actually prepare. The observation that some train without a specific race
is a useful recruitment hypothesis. We have no local demand or purchase evidence yet.

One prospective consumer tier is easier to explain and test than several overlapping subscriptions.
The four names below describe uses within that tier. Keep business products separate.
No new feature, price, collection, entitlement, service or release is authorised by this assessment.

| Area | Candidate value after the pilot | Dependencies and risk | First validation |
| --- | --- | --- | --- |
| Coach | Adaptive plans, personal guided outings, explanations | Qualified review of progression, reliable tracking and paused audio, linked completions. A missed outing can be a bad match for a schedule. | Ask walkers and runners if they understood a reduction and could fit the next session into their week. |
| Performance | Comparable trends, predictions, private weekly review | Moving time omits stops. Imports may duplicate recordings. Sparse data can produce misleading comparisons. | Independently replay known histories, compare similar efforts and show evidence or an unavailable reason. |
| Race Intelligence | Prepare for a local race, course splits, optional post-race comparison | Course permission, route accuracy, current event details, heat data rights and freshness. A fixed target can be unrealistic on a climb. | Check split sums on real permitted courses and ask whether users can tell a target from a result. |
| Explore | Smart alerts and personal suggestions | Route rights, dated checks of surfaces and lighting, moderation, location privacy and liability. Reports can expire. | Assess demand for discovery separately. Defer route work until source rights, update responsibility and safety wording are reviewed. |

Keep the calendar and registration links, community, basic statistics and tracked PBs, basic voice, heat guidance
and the standard First 5K free as proposed, subject to programme review. Basic wearable import is a reasonable free
candidate if permissions, deduplication and support are manageable. Additional analysis could be paid.
The permanent free floor includes basic tracking, lock-screen stats, basic race alerts, safety including live sharing,
privacy, data access, download and deletion, boards and badges. Only qualifying race activity can affect boards
or badges. No plan, goal, streak, prediction or walk earns public credit.

During the pilot, leave `premium.enabled` off. Unlock every available feature, including offline and entitlement-error
paths. Keep the candidate label “Premium (free during the pilot)”. No paywall, price, payment details, billing or countdown.
After separate approval, use server-enforced `premium.features.<id>` free/premium switches with an explicit protected
free list. Test changes without a new APK, expired access, stale cache, offline use and continued data access.
Respect store and cancellation rules before any future sale. Keep organiser promotion clearly labelled and employer
reporting aggregated, with small groups suppressed. Never expose individual training or routes to employers.

## Proposed private contract for a later decision

The current race-date generator stays independent. A future caller could choose either the existing race input
or a goal request. These are interface sketches for review only.

| Record | Proposed fields and meaning |
| --- | --- |
| Goal | Walking or running, one goal, preferred local weekdays, available minutes per day, recent activity window with coverage, optional target date and one target quantity with units. Supply today's local date and policy version. |
| Completion | Stable activity ID, optional session ID, local start date, activity type, moving and elapsed seconds, optional distance in metres, source, completion status and optional perceived effort. Unknown differs from zero. |
| Decision | Original and revised dated targets, units, previous and proposed weekly minutes, evidence window, missing inputs and plain-language reasons such as missed day, shorter session, time limit or insufficient history. |

For consistency, measure chosen active days. For maintenance, keep a recent achievable volume. For distance and endurance,
use metres and time respectively. For pace, require comparable uninterrupted efforts and allow no estimate.
For return after a break, ask for a current starting point and have restart rules reviewed. No marathon, medical
or recovery programming is proposed. If no target date is supplied, review one week at a time. If a goal will not
fit, explain the conflict and offer a later date or a smaller goal. Never cram missed work into spare days.

Actual-load adaptation is feasible with reliable records. Validate non-negative finite times, moving time no greater than
elapsed time, plausible speeds, owner and date. Deduplicate device and watch records before summing. Credit partial
outings once at their observed duration. Count unscheduled minutes towards load without marking a scheduled outing
complete unless linked. Separate walking and running exposure. Do not infer effort from speed. Missing effort is neutral.
Until a coach approves the rules, avoid automatic increases from incomplete data, unusually hard efforts or a long gap.
Example explanation for a future design — “You ran for 12 of the planned 20 minutes. We have kept Friday easy.”
Keep decisions deterministic and reproducible from the same inputs. No external AI or new data collection.

Test duplicate and overlapping imports, split sessions, manual edits, partial completions, missing histories, explicit
zero, contradictory preferences, no feasible days, late sync, walks, pauses, leap day and Trinidad midnight.
Replay the same inputs twice and in different arrival orders. Assert one credit per activity, no catch-up doubling,
bounded weekly changes, unchanged history, clear reasons and no cross-account or public effects.
Require independent checks of examples, owner-only storage and deletion, device tests in locked and paused states,
and qualified review before sharing plans. Strength and mobility need original content, rights and professional review.
A later weekly report needs comparable periods, explicit missing-data labels and opt-in delivery. Both remain parked.

## Pilot feasibility

Four to six weeks with about 50 adults is plausible for usability research if the phase gates, device readiness,
moderation and support cover are in place. It cannot validate a nine-week programme end to end. Recruit across walkers,
beginners, casual event entrants, regular and competitive runners, clubs, watch owners and people without watches.
Include people with no upcoming race. Avoid treating a club-heavy sample as representative of Trinidad and Tobago.

Start with a small group before inviting the balance. For capacity planning only, 10 minutes of onboarding each
for 50 people is 8 hours 20 minutes. Ten 15-minute enquiries a week add 2 hours 30 minutes before moderation,
triage, retesting and escalation. Name a support lead and backup. Pause invitations if safety reports or the existing
moderation response window cannot be covered. No start date or spending commitment.

Use only approved aggregate daily feature counts with opt-out and the optional survey. Compare weekly usage totals
and ask how often people returned, which suggestion changed their plans, what got in the way and what they already use.
If goal mode is absent, ask about interest separately from experienced usefulness. Aggregates cannot identify
unique repeat users, cohort retention or conversion. Interview work or extra tracking would need separate approval.
Keep the pilot app price-free. If separately approved outside the app, test hypothetical TT$39, TT$49 and TT$69 monthly
and TT$399 annually with a would-not-pay choice. A small voluntary survey cannot establish demand or actual sales.

**Decisions requested** — Nicholas and the Main Reviewer should choose whether to authorise a consistency prototype,
actual-duration records and a qualified programme review, agree which candidates remain free after the pilot,
and confirm participant numbers against support cover. Keep existing phase approval gates.
