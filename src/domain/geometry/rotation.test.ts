import { expect, test } from 'vitest';
import { partOf, turnAround } from './rotation.ts';
import { rotate } from './vector-math.ts';
import { NO_ROTATION, type Quat } from './vector.ts';

const UP = [0, 1, 0] as const;
const closeTo = (values: readonly number[]) => values.map((value) => expect.closeTo(value, 6) as number);

test('turns around an axis', () => {
  expect(rotate(turnAround(UP, Math.PI / 2), [0, 0, 1])).toEqual(closeTo([1, 0, 0]));
});

test('half of a turn, done twice, is the turn', () => {
  const half = partOf(turnAround(UP, 1.2), 0.5);
  expect(half).toEqual(closeTo(turnAround(UP, 0.6)));
});

test('no share is no turn, and the whole is the turn itself', () => {
  const turn = turnAround(UP, 2);
  expect(partOf(turn, 0)).toEqual(NO_ROTATION);
  expect(partOf(turn, 1)).toBe(turn);
});

test('goes the short way, whichever sign the rotation is written with', () => {
  const flipped = turnAround(UP, 1).map((value) => -value) as unknown as Quat;
  expect(partOf(flipped, 0.5)).toEqual(closeTo(turnAround(UP, 0.5)));
});
