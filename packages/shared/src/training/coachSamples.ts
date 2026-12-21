import type { CoachSetup, WeekLog } from './coachPlan';

/** The six sample people of the trainer pack (owner message 2026-12-21-06 §6.4). Synthetic; no real person. */
const base = { days: 3, sessionMinutes: 30, readiness: {}, acceptedRisk: false } as const;
export const coachSamples: { id: string; who: string; setup: CoachSetup; logs: Record<number, Partial<WeekLog>>; story: string }[] = [
  { id: 'a', who: 'Inactive 45-year-old, 105 kg, 1.70 m, weight-loss goal, 3 days, 30 minutes',
    setup: { ...base, goal: 'lose_weight', level: 'cant_walk_30', ageBand: '40-49', weightKg: 105, heightCm: 170 }, logs: {},
    story: 'Completes every session and rates each week manageable.' },
  { id: 'b', who: '28-year-old who can run 10 minutes, First 5K / start-running goal, 3 days, 30 minutes',
    setup: { ...base, goal: 'start_running', level: 'run_10', ageBand: '18-29' }, logs: {},
    story: 'Completes every session and rates each week manageable. (With the "First 5K" goal itself, Coach links to First 5K instead; this shows Coach\'s own start-running plan.)' },
  { id: 'c', who: '62-year-old walker, walk-more goal, 4 days, 30 minutes',
    setup: { ...base, goal: 'walk_more', days: 4, level: 'walk_30', ageBand: '60+' }, logs: {},
    story: 'Completes every session and rates each week manageable.' },
  { id: 'd', who: '35-year-old who can run 30 minutes, 10K goal, 4 days, 60 minutes',
    setup: { ...base, goal: 'run_further', days: 4, sessionMinutes: 60, level: 'run_30', ageBand: '30-39' }, logs: {},
    story: 'Completes every session and rates each week manageable.' },
  { id: 'e', who: 'Weight-loss person (92 kg, 1.65 m, can walk 30 minutes), 4 days, 45 minutes, reports "hard" in week 3',
    setup: { ...base, goal: 'lose_weight', days: 4, sessionMinutes: 45, level: 'walk_30', ageBand: '30-39', weightKg: 92, heightCm: 165 },
    logs: { 3: { feels: ['hard'] } }, story: 'Rates week 3 "hard"; every other week manageable.' },
  { id: 'f', who: '45-year-old who can run 1 minute, start-running goal, 3 days, 30 minutes, misses 10 days in week 4',
    setup: { ...base, goal: 'start_running', level: 'run_1', ageBand: '40-49' }, logs: { 4: { done: 0, daysOff: 10 } },
    story: 'Does no sessions in week 4 (10 days since the last outing when week 5 starts).' },
];
