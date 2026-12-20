import { racePacePlan as split, type RacePaceInput } from '../racePacePlan';
import { comparable, evidence, ratio, type RaceEffort } from './estimates';

type Input = Omit<RacePaceInput, 'best'> & {
  best?: { run: RaceEffort; today: string };
  maxRatio?: number;
};

/** Both target sources fix a pre-heat time. Elevation changes its distribution only. */
export function racePacePlan(input: Input) {
  const maxRatio = ratio.parse(input.maxRatio);
  const plan = split(input);
  if (input.best && !comparable(evidence.parse(input.best.run), plan.totalM, maxRatio)) {
    throw new RangeError('Choose a comparable, uninterrupted tracked race or enter a target');
  }
  // Round cumulative timestamps once. Adjacent differences always add to the displayed finish.
  const displaySplits = plan.splits.map((s,i) => ({
    distanceM:s.distanceM, atS:Math.round(s.atS),
    seconds:Math.round(s.atS)-Math.round(plan.splits[i-1]?.atS ?? 0),
  }));
  const reference = input.best ? { date:input.best.run.date, distanceM:input.best.run.distanceM,
    movingS:input.best.run.movingS } : null;
  return { ...plan, displaySplits, reference, mode: 'fixed-before-heat' as const, source: input.best ? 'race-estimate' : 'target' };
}
