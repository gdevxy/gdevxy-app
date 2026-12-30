import type { Random } from '../geometry/random.ts';
import { LOOSE_GROUP, type Shape } from '../matter/shape.ts';
import { cutMask, type Point } from './cut.ts';

/** The groups of a cut cloth. */
export const CLOTH_PARTS = { held: 0, seam: 1, dust: 2, spark: 3 } as const;

const SEAM_REACH = 0.022;

/** A cloth that can be cut several times, and that weaves itself back from its seams. */
export interface MendingCloth {
  /** 1 for every particle that is cut off. Each cut starts a new mask and leaves the one before as it was. */
  readonly loose: Uint8Array;
  /** Cuts what still hangs, where the visitor sees it. False when the line goes through nothing. */
  cut(seen: Shape, start: Point, end: Point): boolean;
  /** 0 leaves everything that is cut off loose, 1 makes the cloth whole. */
  mend(share: number): void;
  look(): Shape;
}

const isGold = ({ colors }: Shape, particle: number) => colors[particle * 4]! > colors[particle * 4 + 2]!;

function distanceTo([x1, y1]: Point, [x2, y2]: Point): (x: number, y: number) => number {
  const [dx, dy] = [x2 - x1, y2 - y1];
  const length = Math.hypot(dx, dy);
  return (x, y) => Math.abs(dx * (y - y1) - dy * (x - x1)) / length;
}

function withoutLoose({ positions, colors }: Shape, loose: Uint8Array): Shape {
  const hanging = new Float32Array(positions);
  loose.forEach((isLoose, particle) => {
    if (isLoose) hanging[particle * 4 + 3] = LOOSE_GROUP;
  });
  return { positions: hanging, colors };
}

export function createMendingCloth(cloth: Shape): MendingCloth {
  const count = cloth.positions.length / 4;
  const parts = Float32Array.from({ length: count }, (_, particle) => cloth.positions[particle * 4 + 3]!);
  const wholeParts = parts.slice();
  const fromSeam = new Float32Array(count);
  let loose = new Uint8Array(count);

  return {
    get loose() {
      return loose;
    },
    cut(seen, start, end) {
      const hanging = withoutLoose(seen, loose);
      const freed = cutMask(hanging, start, end);
      if (!freed.includes(1)) return false;
      const distance = distanceTo(start, end);
      const next = loose.slice();
      let farthest = 0;
      for (let particle = 0; particle < count; particle++) {
        if (hanging.positions[particle * 4 + 3] === LOOSE_GROUP) continue;
        const away = distance(seen.positions[particle * 4]!, seen.positions[particle * 4 + 1]!);
        parts[particle] = away <= SEAM_REACH ? CLOTH_PARTS.seam : wholeParts[particle]!;
        if (!freed[particle]) continue;
        next[particle] = 1;
        fromSeam[particle] = away;
        farthest = Math.max(farthest, away);
        if (isGold(cloth, particle)) parts[particle] = CLOTH_PARTS.spark;
        else if (away > SEAM_REACH) parts[particle] = CLOTH_PARTS.dust;
      }
      freed.forEach((isFreed, particle) => {
        if (isFreed) fromSeam[particle]! /= farthest;
      });
      loose = next;
      return true;
    },
    mend(share) {
      for (let particle = 0; particle < count; particle++) {
        if (fromSeam[particle]! <= share) loose[particle] = 0;
      }
    },
    look() {
      const positions = new Float32Array(cloth.positions);
      parts.forEach((part, particle) => {
        positions[particle * 4 + 3] = part;
      });
      return { positions, colors: cloth.colors };
    },
  };
}

const TIP = 0.15;
const HALF_CUT = 1.3;
const STEEPEST_LEAN = 0.45;

/** A random line through a thread of the cloth, away from its two tips. */
export function lineThrough(cloth: Shape, random: Random): [start: Point, end: Point] {
  const count = cloth.positions.length / 4;
  const hangs = (particle: number) => cloth.positions[particle * 4 + 3] !== LOOSE_GROUP;
  let [left, right] = [Infinity, -Infinity];
  for (let particle = 0; particle < count; particle++) {
    if (!hangs(particle)) continue;
    left = Math.min(left, cloth.positions[particle * 4]!);
    right = Math.max(right, cloth.positions[particle * 4]!);
  }
  const goal = left + (right - left) * (TIP + (1 - 2 * TIP) * random());
  let anchor: Point = [0, 0];
  let closest = Infinity;
  for (let particle = 0; particle < count; particle++) {
    if (!hangs(particle)) continue;
    const away = Math.abs(cloth.positions[particle * 4]! - goal);
    if (away >= closest) continue;
    closest = away;
    anchor = [cloth.positions[particle * 4]!, cloth.positions[particle * 4 + 1]!];
  }
  return lineAt(anchor, random);
}

/** A line across the cloth through a point, with a random lean. */
export function lineAt(anchor: Point, random: Random): [start: Point, end: Point] {
  const lean = (random() - 0.5) * 2 * STEEPEST_LEAN;
  const [across, down] = [Math.sin(lean) * HALF_CUT, Math.cos(lean) * HALF_CUT];
  return [
    [anchor[0] - across, anchor[1] + down],
    [anchor[0] + across, anchor[1] - down],
  ];
}
