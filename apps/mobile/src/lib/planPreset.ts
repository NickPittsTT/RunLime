import type { CataloguePlan } from '@runlime/shared/training';

/** The catalogue plan chosen on the Plans screen, for the next visit to Coach or Train for an event (21-11 §6). */
let selection: CataloguePlan | undefined;
export function choosePlan(value?: CataloguePlan) { selection = value; }
export function takePlan<K extends CataloguePlan['kind']>(kind: K): Extract<CataloguePlan, { kind: K }> | undefined {
  if (selection?.kind !== kind) return undefined;
  const next = selection as Extract<CataloguePlan, { kind: K }>;
  selection = undefined;
  return next;
}
