import { expect, test } from 'vitest';
import { turnAround } from '../geometry/rotation.ts';
import { NO_ROTATION } from '../geometry/vector.ts';
import { seenFromFront } from './view.ts';

const shape = (...positions: number[]) => ({
  positions: new Float32Array(positions),
  colors: new Float32Array(positions.length),
});

test('matter on the plane of the stage is seen where it is', () => {
  const seen = seenFromFront(shape(0.5, -0.25, 0, 7), NO_ROTATION);
  expect([...seen.positions]).toEqual([0.5, -0.25, 0, 7]);
});

test('near matter is seen further from the middle than far matter', () => {
  const { positions } = seenFromFront(shape(1, 1, 1, 0, 1, 1, -1, 0), NO_ROTATION);
  expect(positions[0]).toBeGreaterThan(1);
  expect(positions[4]).toBeLessThan(1);
});

test('turned matter is seen where the turn takes it', () => {
  const { positions } = seenFromFront(shape(1, 0, 0, 0), turnAround([0, 0, 1], Math.PI / 2));
  expect(positions[0]).toBeCloseTo(0);
  expect(positions[1]).toBeCloseTo(1);
});
