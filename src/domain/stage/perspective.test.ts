import { expect, test } from 'vitest';
import { seenAt } from './perspective.ts';

test('a point on the middle plane is seen where it is', () => {
  expect(seenAt([0.4, -0.2, 0])).toEqual([0.4, -0.2, 0]);
});

test('a nearer point is seen farther from the center, a point behind closer to it', () => {
  expect(seenAt([1, 1, 1])[0]).toBeCloseTo(1.2);
  expect(seenAt([1, 1, -1.5])[1]).toBeCloseTo(0.8);
});
