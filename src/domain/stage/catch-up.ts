import { currentWorld, type Placement } from './placement.ts';
import type { WorldId } from './world-id.ts';

const includes = ({ from, to }: Placement, world: WorldId) => from === world || to === world;
const isSamePair = (a: Placement, b: Placement) => a.from === b.from && a.to === b.to;

function wholeWorld({ from, to, progress }: Placement): WorldId | null {
  if (progress === 0) return from;
  return progress === 1 ? to : null;
}

const moved = (shown: Placement, progress: number, step: number): Placement => ({
  ...shown,
  progress: shown.progress + Math.min(step, Math.max(-step, progress - shown.progress)),
});

/** One step from what is shown to `goal`. The two worlds are exchanged only while one of them is whole. */
export function towards(shown: Placement, goal: Placement, step: number): Placement {
  if (isSamePair(shown, goal)) return moved(shown, goal.progress, step);
  const whole = wholeWorld(shown);
  if (whole === goal.from) return { ...goal, progress: 0 };
  if (whole === goal.to) return { ...goal, progress: 1 };
  if (includes(goal, shown.to)) return moved(shown, 1, step);
  if (includes(goal, shown.from)) return moved(shown, 0, step);
  if (whole === null) return moved(shown, Math.round(shown.progress), step);
  return { from: whole, to: currentWorld(goal), progress: 0 };
}

export const hasCaughtUp = (shown: Placement, goal: Placement): boolean =>
  goal.from === goal.to
    ? wholeWorld(shown) === goal.from
    : isSamePair(shown, goal) && shown.progress === goal.progress;
