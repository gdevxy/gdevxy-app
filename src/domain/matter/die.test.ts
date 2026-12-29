import { describe, expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { dot, rotate } from '../geometry/vector-math.ts';
import { dieShape, faceNormals, restingRotation } from './die.ts';
import type { Bitmap } from './shape.ts';

const faces = Array.from({ length: 20 }, (_, index) => index + 1);
const normalOf = (face: number) => faceNormals[face - 1] as Vec3;

const letterL: Bitmap = {
  width: 12,
  height: 20,
  alpha: Uint8Array.from({ length: 240 }, (_, pixel) =>
    pixel % 12 < 3 || Math.floor(pixel / 12) >= 17 ? 255 : 0,
  ),
};
const blank: Bitmap = { width: 12, height: 20, alpha: new Uint8Array(240) };

test('has 20 different faces that point outwards by one', () => {
  expect(faceNormals).toHaveLength(20);
  faceNormals.forEach((normal) => expect(dot(normal, normal)).toBeCloseTo(1));
  expect(new Set(faceNormals.map((normal) => normal.map((n) => n.toFixed(3)).join())).size).toBe(20);
});

test.each(faces)('face %i lies opposite the face that makes 21', (face) => {
  expect(dot(normalOf(face), normalOf(21 - face))).toBeCloseTo(-1);
});

test.each(faces)('resting on %i turns that face to the viewer', (face) => {
  const [x, y, z] = rotate(restingRotation(face), normalOf(face));
  expect(x).toBeCloseTo(0);
  expect(y).toBeCloseTo(0);
  expect(z).toBeCloseTo(1);
});

describe('the digits engraved on a resting face', () => {
  const count = 60_000;
  const engraved = dieShape(
    count,
    seededRandom(3),
    faces.map(() => letterL),
  );
  const plain = dieShape(
    count,
    seededRandom(3),
    faces.map(() => blank),
  );

  const quadrants = (shape: typeof engraved, face: number) => {
    const tally = { topLeft: 0, topRight: 0, bottomLeft: 0, bottomRight: 0 };
    const rotation = restingRotation(face);
    for (let i = 0; i < count; i++) {
      const [x = 0, y = 0, z = 0, group] = shape.positions.subarray(i * 4, i * 4 + 4);
      if (group !== face - 1) continue;
      const [right, up, depth] = rotate(rotation, [x, y, z]);
      if (depth < 0.8 || Math.abs(right) > 0.2 || Math.abs(up) > 0.2) continue;
      tally[`${up > 0 ? 'top' : 'bottom'}${right > 0 ? 'Right' : 'Left'}`]++;
    }
    return tally;
  };

  test.each(faces)('are upright and not mirrored on %i', (face) => {
    const letter = quadrants(engraved, face);
    const background = quadrants(plain, face);
    const ink = (corner: keyof typeof letter) => letter[corner] - background[corner];
    expect(ink('topLeft')).toBeGreaterThan(3 * Math.max(1, ink('topRight')));
    expect(ink('bottomLeft')).toBeGreaterThan(ink('bottomRight'));
    expect(ink('bottomRight')).toBeGreaterThan(3 * Math.max(1, ink('topRight')));
  });
});
