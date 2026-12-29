import { describe, expect, test } from 'vitest';
import { hasCaughtUp, towards } from './catch-up.ts';
import type { Placement } from './placement.ts';
import type { WorldId } from './world-id.ts';

const between = (from: WorldId, to: WorldId, progress: number): Placement => ({ from, to, progress });
const whole = (id: WorldId) => between(id, id, 0);

function walk(shown: Placement, goal: Placement): Placement[] {
  const steps = [shown];
  while (!hasCaughtUp(steps.at(-1)!, goal) && steps.length < 100)
    steps.push(towards(steps.at(-1)!, goal, 0.1));
  return steps;
}

const wholeWorldOf = ({ from, to, progress }: Placement) =>
  progress === 0 ? from : progress === 1 ? to : null;

describe.each([
  ['the same two worlds', between('card', 'axonia', 0.1), between('card', 'axonia', 0.75)],
  ['a whole world next to it', whole('card'), whole('axonia')],
  ['a world far away', whole('card'), whole('drop')],
  ['a morph that starts here', whole('card'), between('card', 'axonia', 0.6)],
  ['a morph that ends here', whole('axonia'), between('card', 'axonia', 0.6)],
  ['a morph elsewhere', whole('card'), between('dustythready', 'drop', 0.7)],
  ['elsewhere, from halfway', between('card', 'axonia', 0.4), whole('drop')],
  ['back, from halfway', between('card', 'axonia', 0.4), whole('card')],
  ['the reverse', between('drop', 'card', 0.4), between('card', 'drop', 0.4)],
])('towards %s', (_, shown, goal) => {
  const steps = walk(shown, goal);

  test('arrives', () => {
    expect(hasCaughtUp(steps.at(-1)!, goal)).toBe(true);
  });

  test('never jumps: the worlds change only while one is whole', () => {
    steps.slice(1).forEach((step, index) => {
      const before = steps[index]!;
      const isSamePair = step.from === before.from && step.to === before.to;
      if (isSamePair) expect(Math.abs(step.progress - before.progress)).toBeLessThanOrEqual(0.1 + 1e-9);
      else {
        expect(wholeWorldOf(before)).not.toBeNull();
        expect(wholeWorldOf(step)).toBe(wholeWorldOf(before));
      }
    });
  });
});

test('turns back the short way', () => {
  expect(towards(between('card', 'axonia', 0.4), whole('card'), 0.1).progress).toBeCloseTo(0.3);
});
