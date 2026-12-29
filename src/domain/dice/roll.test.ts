import { describe, expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import { rollD20 } from './roll.ts';

const feed =
  (...values: number[]) =>
  () =>
    values.shift()!;

describe('rollD20', () => {
  test('gives whole numbers from 1 to 20', () => {
    expect(rollD20(feed(0))).toBe(1);
    expect(rollD20(feed(19))).toBe(20);
    expect(rollD20(feed(4_294_967_279))).toBe(20);
  });

  test('draws again above the last full set of twenty, so no face is favored', () => {
    expect(rollD20(feed(4_294_967_280, 4_294_967_295, 13))).toBe(14);
  });

  test('puts each face within 5 percent of its share over 200,000 rolls', () => {
    const random = seededRandom(20);
    const next = () => Math.floor(random() * 2 ** 32);
    const tally = new Map<number, number>();
    for (let roll = 0; roll < 200_000; roll++) {
      const face = rollD20(next);
      tally.set(face, (tally.get(face) ?? 0) + 1);
    }
    expect([...tally.keys()].toSorted((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    for (const count of tally.values()) expect(Math.abs(count - 10_000)).toBeLessThanOrEqual(500);
  });
});
