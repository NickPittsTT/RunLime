Prepared by Codex for Nicholas. DRAFT: awaiting Main Reviewer review.

# Feature 15 · RunLime Personal Coach

**Historical assessment.** The 19 December authorisation permits the [staged draft](COACH-REVIEW.md). Production activation and measurements remain blocked. The following proposal predates that decision.

**Original decision requested** — Approve a professional review of a voluntary, private activity planner for adults. Start with walking consistency and maintenance. Keep the existing race planner intact. Defer collection of height and weight until the purpose, protections and wording have separate approval.

This is a feasibility assessment of the [19 December proposal](https://github.com/NickPittsTT/RunLime/blob/chatgpt/owner-week-2026-12-14/docs/chatgpt-week/feature-15-personal-coach-proposal-2026-12-19.md) against Phase 7 commit 0330f1e. It authorises no code, collection, permission, account, billing or release. Existing features 1–14 and their review gates take priority.

## What a participant would see

1. Open Training → Personal Coach after the existing 18+ check. Choose a goal, preferred activity, experience, available days and minutes. Skip any optional question. Show a useful path with no measurements, device health access or activity history.
2. Choose whether Coach may read saved RunLime outings for this purpose. Preview a week in Trinidad and Tobago time, including rest, a reason for each proposed change and which information was missing. Offer keep, shorten, move, skip and pause. Confirm changes before replacing the current plan.
3. After an outing, optionally answer “How did that feel?” with easy, manageable, hard or skip. At week's end, review recorded time, available days and what felt manageable. Offer a repeat or a smaller week. No countdown, penalty, public score or automatic increase.
4. Pause stops suggestions and prompts immediately. Resume asks about current availability and recent activity. Leave Coach removes its local records after offering export. Ordinary tracking, calendar, step display and safety tools remain usable.

| Goal | What changes | Evidence of progress |
| --- | --- | --- |
| Walking consistency | Fit walks around chosen days and rest | Distinct days with a qualifying walk |
| Maintenance | Offer to repeat a manageable routine | Recent recorded time by activity and optional feedback |
| Endurance | Propose reviewed duration changes only when evidence supports them | Recorded moving time, with walks and runs separate |
| Running performance | Restrict comparisons to comparable, eligible outings | Pace trends with source and uncertainty, no promised result |
| Race preparation | Open the existing dated plan and preserve its taper | Linked sessions and the existing pre-heat target |
| Weight-management support | Let the participant choose a sustainable activity habit and hide all body-related wording | Chosen active days or time, enjoyment and feasibility. Weight change never determines success |

No BMI grading, ideal weight, target-loss dates, diet or calorie-deficit calculations, food compensation, guaranteed outcomes, clinical advice or inference of fitness from body size. Height has no demonstrated scheduling purpose here. Omit it by default. Offer a separately approved private measurement record only if participants want it. Changing any measurement must leave the proposed activity identical.

## How to extend the existing planner

Keep the dated race entry point. In a later authorised change, extract the recording validation and overlap checks from `packages/shared/src/training/review/plans.ts` into a pure shared helper. Preserve existing race fixtures. Add a separate rolling Monday–Sunday planner without a synthetic race date or taper. Reuse the calendar helpers, versioned links in `planStore.ts`, and guided playback where appropriate. The current adapter in `trainingHistory.ts` supplies runs for race plans. A goal adapter must explicitly include validated walks in a separate stream. Do not pass walks through the running filters.

Use one active schedule. Switching goals pauses the previous schedule. A booked race must not silently add a second training week. Give the planner a TT date, availability, policy version, permitted recorded evidence with coverage, optional feedback and prior accepted schedule. Return proposed slots, evidence totals, missing data, reasons and alternatives. No external AI, background service or network request is needed for decisions.

| Signal | Treatment |
| --- | --- |
| Saved workout | Validate owner, ID, start/end, type, moving and elapsed seconds. Use actual moving seconds on the TT start day. Deduplicate IDs, withhold conflicts and flag overlaps for correction. Link one recording to one slot. Unlinked minutes consume the relevant budget once. |
| Missed, moved or partial | A confirmed miss supplies no recorded time. A partial supplies only its actual time. Moving an outing releases its original slot. Preserve rest, avoid conflicts and never redistribute a shortfall as extra work. |
| No history, missing duration, offline gaps or truncated history | Mark unknown. Ask what is currently manageable or offer a reviewed starter choice. Hold progression. A stated preference is never a completed workout. |
| Perceived difficulty | Optional and independent of speed. Hard or contradictory feedback blocks increases and offers rest, reduction or repetition. Missing feedback supplies no evidence for escalation. |
| Steps and imported health sessions | Excluded. Existing display permission gives no coaching consent. Any later reuse needs a separate approved purpose, opt-in and source reconciliation. Never convert steps to training minutes or add a watch copy of a GPS outing. |

**Worked example.** Someone chooses two walks of 20 minutes. Tuesday's linked walk lasts 12 moving minutes. An unlinked Thursday walk lasts eight. Show 20 recorded minutes, one partial outing and one unlinked walk. If Thursday replaced Friday, offer to link it to Friday, preserving Thursday as the actual date. The total stays 20 minutes. If the participant reports “hard”, offer to shorten or rest. No additional 20-minute debt arises. A late duplicate, larger step count or edited weight must leave this decision unchanged.

Only suggest progression after adequate coverage, manageable feedback, sufficient rest and a feasible schedule. Apply professionally reviewed rules per activity, experience and goal. Change one dimension at a time. Do not transplant race growth percentages or convert running minutes into walking equivalents. When no rule fits, explain why and offer pause or a fresh baseline. Stop suggestions on a reported concern and show professionally approved support wording. No automated diagnosis or symptom questionnaire.

## Private data and lifecycle

Proposed local records use an account-specific namespace, schema version and random plan revision. Existing 18+ eligibility is sufficient. No new birth date, exact age, gender, medical history, location, food log or free text.

| Optional record | Minimum fields and retention proposal |
| --- | --- |
| Goal and choices | Goal, activity, experience band, weekdays, available minutes, display units and pause state. Keep only the active revision and previous accepted week for undo. |
| Permissions | Purpose, notice version, choice and date. Separate participation, use of saved outings, and measurements. Store choices for the active profile only, subject to counsel's consent-record requirements. |
| Evidence and feedback | Read permitted workout summaries on demand. Store only session references and optional difficulty for the current and previous four TT weeks. Recompute when a source changes. No copied routes or raw health samples. |
| Measurements, if approved later | Independent nullable height and weight with measurement date and preferred units. Latest value only initially. Require separate approval for a dated trend log with a defined expiry. Remove either value independently. |

Accept kg or lb and cm or ft/in. Use 1 lb = 0.45359237 kg and 1 in = 2.54 cm. Store one canonical value per quantity and round only for display. Validate finite positive input, locale decimals, whole feet and inches from zero up to but excluding 12. Reject ambiguous or mixed units. Ask for confirmation on unusual values using reviewed limits. Never substitute an average for missing input. Show units before saving and permit correction, skipping and deletion without losing access.

**Important existing boundary.** `apps/mobile/src/lib/runPrefs.ts` stores a tracker-specific weight in AsyncStorage. `tracker.ts` derives calorie estimates, and `runSync.ts` sends run fields including `calories_est` and `calories_basis` to the server. These derived values can be sensitive. Do not prefill, overwrite or infer Coach measurements from this path. Do not put Coach fields on a run object, which is spread into the upload payload. Ask privacy reviewers to assess the existing derived values separately.

Use existing SecureStore only after verifying capacity, device-only protection, backup exclusion, locked-device behaviour and deletion. Keep body data out of plan inputs, shared cards, notifications, usage counts, crash reports, logs, ads, AI services, boards, badges, clubs and workplace totals. Only existing qualifying race activity counts competitively. Exclude sensitive screen names and goal labels from telemetry. Redact app-switcher previews and never speak measurements.

Revocation must stop reads, cancel pending work and remove affected references and derived suggestions. Clear memory on background and account changes. Purge local Coach data on sign-out, deletion or leaving Coach. If cleanup fails, block reuse, retry and report the failure. Test iOS Keychain persistence after reinstall and Android restore. Do not promise remote erasure of an offline phone. A local-only profile will not roam across devices. Explain this before saving.

The current Your Data screen calls a server export. Add a separate user-initiated local export only after approval. Require an unlocked account, preview categories and units, leave measurements deselected by default, and clean temporary files after sharing, cancellation, errors and next launch. Explain that exported copies remain under the recipient's control. If secure export, reliable isolation or cleanup cannot be demonstrated with current tools, defer persistence.

## Delivery and review gates

| Stage | Work after approval | Exit evidence |
| --- | --- | --- |
| 0 · Current | Scope and risk review only | Nicholas and Main Reviewer agree permitted goals, consent, retention, exceptions and named professional reviewers |
| 1 · Private planner | Shared deterministic walking and maintenance rules, no measurements, no health imports | Coach-approved scenarios, recovery and pause behaviour, unchanged race-plan fixtures |
| 2 · Mobile experience | Same controls on both platforms, optional history, feedback, explanations, export and deletion | Physical Android and iPhone tests, privacy inspection and usability review with adult walkers and runners |
| 3 · Separate decisions | Consider further goals, neutral weight-management wording and optional measurements independently | Professional sign-off, policy assessment, new scope approval and repeat tests. Keep blocked items disabled |

**Professional questions before implementation**

- A qualified running and walking coach or exercise professional must specify starter choices, rest spacing, minimum evidence, progression caps, mixed activities, difficult sessions and returns after a break. Review First 5K separately.
- A clinician experienced in physical activity should review scope, exclusions, when to suspend suggestions and how to direct someone to appropriate care. A registered dietitian and an eating-disorder-informed professional should review optional weight wording, risk of compulsive exercise, hiding measurements and withdrawal. Remove the weight-specific path if the risks cannot be mitigated.
- Trinidad and Tobago privacy counsel must assess purpose, lawful basis, consent evidence, retention, access, correction, export, erasure and device backups. Security review must trace derived data and failure paths. Platform reviewers must check current Apple App Privacy, App Review, Google Play health declarations and Data safety obligations before submission.
- Nicholas and the Main Reviewer approve scope and wording. Independent reviewers verify the exact implementation and evidence. Existing Phase 7 approval and integration gates remain separate.

## Equivalent Android and iPhone acceptance

The initial manual path must work with no Health Connect or HealthKit access, including denial, revocation or an unsupported provider. No additional health permission or entitlement is proposed. Existing native verification remains open in [PARITY](PARITY.md).

1. Replay identical inputs on both platforms at TT midnight, Sunday rollover, leap day and after travel. Require identical slots, reasons and totals. Test the worked example, duplicate and conflicting records, edited and deleted runs, late sync, unavailable days, long gaps, pause and concurrent race goals.
2. Compare blank measurements with different valid values and with removed values. Require identical coaching. Check 5 ft 6 in → 167.64 cm, 100 lb → 45.359237 kg, repeated unit switches, decimal comma, invalid inches, empty and out-of-range fields.
3. Test TalkBack and VoiceOver reading order, explicit units, scalable text, touch targets, dark and light contrast, non-colour status labels and a discreet exit. Check lock, kill, restart, offline use, two accounts, deletion, backup and reinstall on physical devices.
4. Inspect network payloads, logs, crash capture, analytics, screenshots, notifications, exports and competitive totals using synthetic fixtures. Require zero Coach data in unintended destinations. Verify refusal and withdrawal do not change free access. An isolation failure blocks release.

During the pilot every available feature stays free. Recommend keeping basic goals, profile controls and optional measurement tracking free long term. Advanced personalisation and reports may be evaluated later. No billing, sales prompts or Premium changes are proposed.
