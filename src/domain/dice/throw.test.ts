import { describe, expect, test } from 'vitest';
import { chain, dot, rotate } from '../geometry/vector-math.ts';
import { turnAround } from '../geometry/rotation.ts';
import { NO_ROTATION, ORIGIN, type Quat } from '../geometry/vector.ts';
import { restingRotation } from '../matter/die.ts';
import { poseAt, THROW_SECONDS, type Throw } from './throw.ts';

const faces = Array.from({ length: 20 }, (_, index) => index + 1);
const thrown = (result: number, from: Quat = restingRotation(7)): Throw => ({
  from,
  result,
  axis: [0.8, 0.5, 0.3],
});

const degreesBetween = (a: Quat, b: Quat) => {
  const same = Math.abs(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
  return (2 * Math.acos(Math.min(1, same)) * 180) / Math.PI;
};
const steps = (from: number, to: number) =>
  Array.from({ length: Math.round((to - from) * 120) }, (_, step) => from + step / 120);
const speedAt = (roll: Throw, seconds: number) =>
  degreesBetween(poseAt(roll, seconds).rotation, poseAt(roll, seconds + 1 / 120).rotation) * 120;

describe('a throw', () => {
  test.each(faces)('ends exactly at rest on %i', (result) => {
    for (const seconds of [THROW_SECONDS, THROW_SECONDS + 3]) {
      expect(poseAt(thrown(result), seconds)).toEqual({ rotation: restingRotation(result), offset: ORIGIN });
    }
  });

  test('comes to rest without a jump', () => {
    const last = poseAt(thrown(14), THROW_SECONDS - 1e-4);
    expect(degreesBetween(last.rotation, restingRotation(14))).toBeLessThan(0.1);
    expect(Math.hypot(...last.offset)).toBeLessThan(0.001);
  });

  test.each([
    { from: NO_ROTATION },
    { from: restingRotation(3) },
    { from: chain(restingRotation(20), turnAround([0, 1, 0], 0.3)) },
  ])('starts from the pose the die is in: $from', ({ from }) => {
    const { rotation, offset } = poseAt(thrown(9, from), 0);
    expect(degreesBetween(rotation, from)).toBeLessThan(0.001);
    expect(offset).toEqual(ORIGIN);
  });

  test('moves without a jump', () => {
    const roll = thrown(12);
    for (const seconds of steps(0, THROW_SECONDS)) {
      const [now, next] = [poseAt(roll, seconds), poseAt(roll, seconds + 1 / 120)];
      expect(degreesBetween(now.rotation, next.rotation)).toBeLessThan(20);
      expect(Math.abs(now.offset[1] - next.offset[1])).toBeLessThan(0.03);
    }
  });

  test('tumbles fast at first and is almost still at the end', () => {
    expect(speedAt(thrown(5), 0.3)).toBeGreaterThan(700);
    expect(speedAt(thrown(5), THROW_SECONDS - 0.1)).toBeLessThan(60);
  });

  test('hops once, bounces lower, and never sinks', () => {
    const heights = steps(0, THROW_SECONDS).map((seconds) => poseAt(thrown(5), seconds).offset[1]);
    const peaks = heights.filter(
      (height, step) => height > (heights[step - 1] ?? 0) && height >= (heights[step + 1] ?? 0),
    );
    expect(peaks).toHaveLength(2);
    expect(peaks[1]).toBeLessThan(peaks[0]! / 2);
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(0);
  });

  test('rocks past the face it lands on by a little', () => {
    const facing = steps(1.1, THROW_SECONDS).map((seconds) =>
      dot(rotate(poseAt(thrown(5), seconds).rotation, [0, 0, 1]), rotate(restingRotation(5), [0, 0, 1])),
    );
    expect(Math.min(...facing)).toBeGreaterThan(Math.cos(Math.PI / 6));
  });
});
