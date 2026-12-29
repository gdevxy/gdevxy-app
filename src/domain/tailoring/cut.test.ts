import { describe, expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import { clothShape } from '../matter/cloth.ts';
import { LOOSE_GROUP, type Shape } from '../matter/shape.ts';
import { cutMask } from './cut.ts';

const COLUMNS = 101;
const ROWS = 21;

/** A flat ribbon from x = -1 to 1 and y = -0.3 to 0.3. */
const cloth: Shape = {
  positions: new Float32Array(
    Array.from({ length: COLUMNS * ROWS }, (_, particle) => [
      -1 + (2 * (particle % COLUMNS)) / (COLUMNS - 1),
      -0.3 + (0.6 * Math.floor(particle / COLUMNS)) / (ROWS - 1),
      0,
      0,
    ]).flat(),
  ),
  colors: new Float32Array(COLUMNS * ROWS * 4),
};

const freed = (mask: Uint8Array) =>
  Array.from(mask.keys())
    .filter((particle) => mask[particle] === 1)
    .map((particle) => cloth.positions[particle * 4]!);

const share = (mask: Uint8Array) => freed(mask).length / mask.length;

describe('cutMask', () => {
  test('a cut through the middle frees just under half', () => {
    const mask = cutMask(cloth, [0, 0.5], [0, -0.5]);
    expect(mask).toHaveLength(COLUMNS * ROWS);
    expect(share(mask)).toBeGreaterThanOrEqual(0.4);
    expect(share(mask)).toBeLessThanOrEqual(0.5);
  });

  test.each([
    ['downwards', [0.8, 0.5], [0.8, -0.5]],
    ['upwards', [0.8, -0.5], [0.8, 0.5]],
  ] as const)('a cut %s near the right end frees only what is right of it', (_, start, end) => {
    const xs = freed(cutMask(cloth, [...start], [...end]));
    expect(xs.length).toBeGreaterThan(0);
    expect(Math.min(...xs)).toBeGreaterThan(0.8);
  });

  test('a short drag inside the cloth cuts along its line', () => {
    expect(share(cutMask(cloth, [0.8, 0.1], [0.8, -0.1]))).toBeGreaterThan(0);
  });

  test.each([
    ['above the cloth, pointing at it', [0, 0.9], [0, 0.5]],
    ['beside the cloth', [1.2, 0.5], [1.2, -0.5]],
    ['along the top of the cloth', [-1, 0.5], [1, 0.5]],
    ['with no length', [0, 0], [0, 0]],
  ] as const)('a line %s frees nothing', (_, start, end) => {
    expect(share(cutMask(cloth, [...start], [...end]))).toBe(0);
  });
});

describe('cutMask on the woven ribbon, with dust floating around it', () => {
  const woven = clothShape(30_276, seededRandom(7));
  const groupOf = (particle: number) => woven.positions[particle * 4 + 3];
  const freedFrom = (start: [number, number], end: [number, number]) =>
    [...cutMask(woven, start, end).entries()]
      .filter(([, isFree]) => isFree === 1)
      .map(([particle]) => particle);

  test.each([
    ['above its middle', [0, 1.05], [0, 0.85]],
    ['above its right half', [0.6, 1], [0.6, 0.85]],
    ['across the dust above it', [-0.5, 0.95], [0.5, 0.9]],
    ['below it', [0, -0.85], [0, -1.05]],
  ] as const)('a drag %s frees nothing', (_, start, end) => {
    expect(freedFrom([...start], [...end])).toHaveLength(0);
  });

  test('a drag through its middle frees just under half, and leaves the dust floating', () => {
    const particles = freedFrom([0, 0.9], [0, -0.9]);
    expect(particles.length / 30_276).toBeGreaterThan(0.4);
    expect(particles.length / 30_276).toBeLessThanOrEqual(0.5);
    expect(particles.filter((particle) => groupOf(particle) === LOOSE_GROUP)).toHaveLength(0);
  });

  test('a short drag inside it cuts, even with the fewest particles', () => {
    const sparse = clothShape(10_000, seededRandom(7));
    expect(cutMask(sparse, [0.8, 0.15], [0.8, 0.05]).some((isFree) => isFree === 1)).toBe(true);
  });

  test('a drag beside a bend does not cut because the ribbon lies further along on both sides', () => {
    const bent: Shape = {
      positions: new Float32Array([-1, 0, 0, 0, -0.9, 0, 0, 0, 0.9, 0, 0, 0, 1, 0, 0, 0]),
      colors: new Float32Array(16),
    };
    expect(cutMask(bent, [0, 0.2], [0, -0.2]).some((isFree) => isFree === 1)).toBe(false);
  });
});
