import { currentWorld, type Placement } from './placement.ts';

const HOLD = 0.2;

export const eased = (share: number) => share * share * (3 - 2 * share);

/** How far the matter has changed. It keeps still near both worlds and changes in between. */
export function morphAt(progress: number): number {
  return eased(Math.min(1, Math.max(0, (progress - HOLD) / (1 - 2 * HOLD))));
}

export function withoutMorph(placement: Placement): Placement {
  const world = currentWorld(placement);
  return { from: world, to: world, progress: 0 };
}
