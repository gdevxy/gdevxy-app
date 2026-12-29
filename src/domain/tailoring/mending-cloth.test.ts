import { describe, expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import { clothShape } from '../matter/cloth.ts';
import { LOOSE_GROUP } from '../matter/shape.ts';
import { cutMask } from './cut.ts';
import { CLOTH_PARTS, createMendingCloth, lineThrough } from './mending-cloth.ts';

const cloth = clothShape(10_000, seededRandom(3));
const groupsIn = (positions: Float32Array) => positions.filter((_, index) => index % 4 === 3);
const total = (mask: Uint8Array) => mask.reduce((sum, value) => sum + value, 0);
const middle = [
  [0, 1],
  [0, -1],
] as const;

describe('a cloth that mends itself', () => {
  test('is whole until it is cut', () => {
    expect(total(createMendingCloth(cloth).loose)).toBe(0);
  });

  test('loses what the cut frees', () => {
    const mending = createMendingCloth(cloth);
    expect(mending.cut(cloth, ...middle)).toBe(true);
    expect([...mending.loose]).toEqual([...cutMask(cloth, ...middle)]);
  });

  test('stays as it is when the line misses', () => {
    const mending = createMendingCloth(cloth);
    expect(mending.cut(cloth, [0, 1.2], [0.1, 1.2])).toBe(false);
    expect(total(mending.loose)).toBe(0);
  });

  test('can be cut again where it still hangs, but not where it is gone', () => {
    const mending = createMendingCloth(cloth);
    mending.cut(cloth, [0.4, 1.2], [0.4, -1.2]);
    const first = total(mending.loose);
    expect(mending.cut(cloth, [0.9, 1.2], [0.9, -1.2])).toBe(false);
    expect(mending.cut(cloth, [-0.6, 1.2], [-0.6, -1.2])).toBe(true);
    expect(total(mending.loose)).toBeGreaterThan(first);
  });

  test('keeps what already falls apart from the cloth that a new cut is about to free', () => {
    const mending = createMendingCloth(cloth);
    mending.cut(cloth, [0.4, 1.2], [0.4, -1.2]);
    const falling = mending.loose;
    const before = total(falling);
    mending.cut(cloth, [-0.6, 1.2], [-0.6, -1.2]);
    expect(total(falling)).toBe(before);
  });

  test('weaves back from the seam outwards, until it is whole', () => {
    const mending = createMendingCloth(cloth);
    mending.cut(cloth, ...middle);
    const freed = mending.loose.slice();
    mending.mend(0.5);
    const distances = (wanted: number) =>
      [...freed.keys()]
        .filter((particle) => freed[particle] === 1 && mending.loose[particle] === wanted)
        .map((particle) => Math.abs(cloth.positions[particle * 4]!));
    expect(distances(0).length).toBeGreaterThan(0);
    expect(distances(1).length).toBeGreaterThan(0);
    expect(Math.max(...distances(0))).toBeLessThanOrEqual(Math.min(...distances(1)));
    mending.mend(1);
    expect(total(mending.loose)).toBe(0);
  });

  test('names its parts, so that they can glow: the seam, falling dust and golden sparks', () => {
    const mending = createMendingCloth(cloth);
    mending.cut(cloth, ...middle);
    const { positions, colors } = mending.look();
    const groups = groupsIn(positions);
    expect(new Set(groups)).toEqual(
      new Set([CLOTH_PARTS.held, CLOTH_PARTS.seam, CLOTH_PARTS.dust, CLOTH_PARTS.spark, LOOSE_GROUP]),
    );
    groups.forEach((group, particle) => {
      if (group === CLOTH_PARTS.spark)
        expect(colors[particle * 4]!).toBeGreaterThan(colors[particle * 4 + 2]!);
      if (group === CLOTH_PARTS.held) expect(mending.loose[particle]).toBe(0);
    });
    expect(colors).toBe(cloth.colors);
  });
});

test('a random line always goes through the cloth, and not only at its tip', () => {
  for (let seed = 0; seed < 200; seed++) {
    const freed = total(cutMask(cloth, ...lineThrough(cloth, seededRandom(seed))));
    expect(freed / 10_000, `seed ${seed}`).toBeGreaterThan(0.05);
  }
});
