import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { normalize } from '../geometry/vector-math.ts';
import type { Bitmap } from './shape.ts';

export interface Pick {
  readonly index: number;
  /** How far the draw went into the picked item, from 0 to 1. */
  readonly fraction: number;
}

/** Picks an item by weight for a draw from 0 to 1. Evenly spaced draws give evenly spaced picks. */
export function weightedPicker(weights: ArrayLike<number>): (draw: number) => Pick {
  const ends = new Float64Array(weights.length);
  let total = 0;
  for (let i = 0; i < weights.length; i++) {
    total += weights[i] ?? 0;
    ends[i] = total;
  }
  return (draw) => {
    const goal = draw * total;
    let low = 0;
    let high = ends.length - 1;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((ends[middle] ?? 0) > goal) high = middle;
      else low = middle + 1;
    }
    const start = low === 0 ? 0 : (ends[low - 1] ?? 0);
    const weight = (ends[low] ?? 0) - start;
    return { index: low, fraction: weight > 0 ? (goal - start) / weight : 0 };
  };
}

/** Bell shaped around 0 and never beyond -1 to 1. */
export const bell = (random: Random) => ((random() + random() + random()) / 3) * 2 - 1;

export const randomDirection = (random: Random): Vec3 =>
  normalize([bell(random), bell(random), bell(random)]);

export type Triangle = readonly [Vec3, Vec3, Vec3];

export function pointInTriangle([a, b, c]: Triangle, random: Random): Vec3 {
  const root = Math.sqrt(random());
  const split = random();
  const toA = 1 - root;
  const toB = root * (1 - split);
  const toC = root * split;
  return [
    a[0] * toA + b[0] * toB + c[0] * toC,
    a[1] * toA + b[1] * toB + c[1] * toC,
    a[2] * toA + b[2] * toB + c[2] * toC,
  ];
}

export interface Ink {
  readonly pixels: number;
  /** Width over height of the box around the ink. */
  readonly aspect: number;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  /** A point on the ink, in pixels from the top left. */
  point(draw: number, random: Random): readonly [x: number, y: number];
}

export function inkOf({ width, height, alpha }: Bitmap): Ink | null {
  let pixels = 0;
  let [left, top, right, bottom] = [width, height, 0, 0];
  for (let i = 0; i < alpha.length; i++) {
    const value = alpha[i] ?? 0;
    if (value === 0) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    pixels += value / 255;
    left = Math.min(left, x);
    right = Math.max(right, x + 1);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y + 1);
  }
  if (pixels === 0) return null;

  const pick = weightedPicker(alpha);
  return {
    pixels,
    aspect: (right - left) / (bottom - top),
    left,
    top,
    right,
    bottom,
    point(draw, random) {
      const { index, fraction } = pick(draw);
      return [(index % width) + fraction, Math.floor(index / width) + random()];
    },
  };
}
