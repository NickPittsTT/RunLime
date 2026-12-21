import { nextCue as advance, type Step, type Workout } from '../workouts';

/** One actionable cue per tick. The underlying state consumes even suppressed thresholds. */
export function nextCue(...args: Parameters<typeof advance>) {
  const { workout, cues } = advance(...args);
  const current = cues.filter(c => c.index === workout.state.index);
  const speech = cues.find(c => c.event === 'complete') ??
    current.find(c => c.event === 'start') ?? current.find(c => c.event === 'last30') ?? current[0];
  // A Coach session's single "Halfway" never gets lost behind a step change in the same tick: say both.
  const half = args[0].halfway === 'session' ? cues.find(c => c.event === 'halfway') : undefined;
  if (speech && half && speech !== half && speech.event !== 'complete') return { workout, cues: [{ ...speech, text: `${speech.text} ${half.text}` }] };
  return { workout, cues: speech ? [speech] : [] };
}

// Draft for coach review. Three timed outings per week, including the final one.
// Each row is repetitions, seconds running, seconds walking between repetitions.
const blocks = [
  [7, 60, 90], [6, 75, 105], [6, 80, 105],
  [6, 85, 110], [5, 110, 135], [5, 120, 140],
  [5, 130, 150], [5, 140, 160], [5, 150, 170],
] as const;

export const first5K: Workout[][] = blocks.map(([reps, runS, walkS]) =>
  Array.from({ length: 3 }, () => {
    const steps: Step[] = [{ type: 'warm-up', durationS: 300 }];
    for (let i = 0; i < reps; i++) {
      if (i) steps.push({ type: 'walk', durationS: walkS });
      steps.push({ type: 'run', durationS: runS });
    }
    steps.push({ type: 'cool-down', durationS: 300 });
    return { steps };
  }));

/** Keep the opening and closing walks. Omit the last run and its preceding walk. */
export function shorterOuting(week:number, outing:number):Workout | undefined {
  const steps=first5K[week]?.[outing]?.steps;
  if (!steps) return undefined;
  return { steps:[...steps.slice(0,-3),steps.at(-1)!] };
}
