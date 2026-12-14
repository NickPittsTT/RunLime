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
  return { ...plan, mode: 'fixed-before-heat' as const, source: input.best ? 'race-estimate' : 'target' };
}
