import { expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import { rotate } from '../geometry/vector-math.ts';
import { dieShape, restingRotation } from './die.ts';
import { raiseBeam } from './light-beam.ts';
import { LOOSE_GROUP } from './shape.ts';

const COUNT = 10_000;
const die = dieShape(COUNT, seededRandom(1), []);
const rest = restingRotation(20);
const lit = raiseBeam(die, rest, seededRandom(2));
const particles = Array.from({ length: COUNT }, (_, i) => i);
const isBeam = (i: number) => lit.positions[i * 4 + 3] === LOOSE_GROUP;
const placeOf = (i: number) => {
  const [x = 0, y = 0, z = 0] = lit.positions.subarray(i * 4, i * 4 + 3);
  return rotate(rest, [x, y, z]);
};

test('the beam stands upright on a die at rest', () => {
  const beam = particles.filter(isBeam).map(placeOf);
  expect(beam.length).toBeGreaterThan(COUNT * 0.08);
  expect(beam.every(([x]) => Math.abs(x) < 0.5)).toBe(true);
  expect(beam.every(([, , z]) => z <= 0)).toBe(true);
  expect(Math.max(...beam.map(([, y]) => y))).toBeGreaterThan(2);
});

test('most of the die stays as it was', () => {
  const kept = particles.filter((i) => !isBeam(i));
  expect(kept.length).toBeGreaterThan(COUNT * 0.75);
  for (const i of kept.slice(0, 500)) {
    expect(lit.positions.subarray(i * 4, i * 4 + 4)).toEqual(die.positions.subarray(i * 4, i * 4 + 4));
    expect(lit.colors.subarray(i * 4, i * 4 + 4)).toEqual(die.colors.subarray(i * 4, i * 4 + 4));
  }
});

test('the die it was made from does not change', () => {
  expect(die.positions).toEqual(dieShape(COUNT, seededRandom(1), []).positions);
});
