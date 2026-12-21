# Main Reviewer: Phase 7 review, Part 3a (Personal Coach), 21 Dec 2026

Scope: `packages/shared/src/training/coach.ts`, `apps/mobile/src/components/CoachReview.tsx`, `coachSource.ts`, tests, and `docs/phase-7/codex/PERSONAL-COACH.md` at Codex 1245f18.

## Verdict: well-built safety scaffolding, but NOT the coach the owner asked for
Owner's vision (21 Dec): a dynamic coach that helps with some weight loss through running and walking.

| What was built | Gap against the vision |
|---|---|
| Two goals only: "consistency" (walking only) and "maintenance" | No "start running", "run further" or "lose weight through activity" goals |
| Hard caps: 60 minutes a week, 25 minutes an outing | Too low to be a real programme (public guidance is 150 to 300 minutes of moderate activity a week for adults) |
| Never increases: "No automatic increases"; this week is capped at last week's recorded time | Not dynamic. **Bug-level flaw:** a new user who lets Coach read history, with no outings last week, gets a budget of 0 and no plan at all |
| Weight, height and any weight-loss wording deliberately left out and deferred | The weight-management goal the owner wants is not there |
| Not reachable in the app ("Synthetic trainer review only until approval") | Nothing to test in the pilot as it stands |
| Good: rest days, no "catch-up" doubling, pause, private, never on boards, race plan takes priority, strong data rules | Keep all of this |

## Recommendation: rebuild "Coach v1" on the integration branch (Claude Code), trainer-reviewed
Goals: Walk more · Start running (walk-run) · Run further · Lose weight through activity.
- Weekly minutes target that adapts: grows at most about 10% a week when the last week was completed and felt "easy" or "manageable"; repeats the week when "hard" or partly missed; steps back after a break. Starts from what the person says they can do now, not only from last week's record (fixes the 0-budget flaw).
- Built-in rest days; never more than the person's chosen days; no doubling of missed sessions.
- Uses what RunLime already has: tracked walks and runs, the "How did that feel?" answer, calorie ESTIMATES from the tracker (labelled as estimates).
- Weight-loss support, with guardrails:
  - optional private weight entry (kg or lb), shown only to the user, never on profiles, boards, cards, notifications or crash reports; can be hidden or deleted at any time;
  - weekly trend only (no daily weigh-in prompts); no BMI labels, "ideal weight", target dates or diet/calorie-deficit advice;
  - messages praise activity and consistency, not body size; a gentle note if weight drops fast (more than about 1 kg a week for 2 weeks) suggesting a check with a doctor;
  - "Stop and seek medical advice" wording if the person reports pain, dizziness or chest discomfort; Coach pauses itself;
  - 18+ only (already enforced).
- Plan content: RunLime's own sessions built on well-known public principles (gradual walk-run intervals, about 10% weekly increase, rest days, WHO activity guidance). Do NOT copy branded plans (NHS "Couch to 5K", Hal Higdon, Nike, Runna etc.): copyright and trademark risk, and licensing costs money.
- Every number (starting points, increases, caps, intervals, warning thresholds) in ONE settings table so the trainer's changes are a data edit, not a rebuild.
- Weight is health data: the lawyer pack needs an addendum (what is collected, why, where it is stored, deletion).

Confidence: 0.8 that this is buildable before the pilot by the Phase 7 chat; it reuses Codex's scaffolding and the existing plan engine. Estimate 2 to 4 days of Claude Code work.

## Trainer review
A plain-English trainer pack (sessions, progression rules, caps, warning wording, sample weeks for 4 sample people) should be generated from the settings table so the trainer reviews real numbers. Coach stays hidden in the pilot build until the trainer signs off, then is switched on by setting (no new APK needed if built behind a setting).
