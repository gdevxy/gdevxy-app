import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import type { Color } from './color.ts';
import { randomDirection } from './sampling.ts';
import { LOOSE_GROUP, type Shape } from './shape.ts';

export interface Look {
  readonly at: Vec3;
  readonly color: Color;
  /** Multiplies the color. Overlapping particles add up, so dense areas stay well below 1. */
  readonly brightness: number;
  readonly size: number;
  readonly group?: number;
}

/** Describes one particle. `draw` runs evenly from 0 to 1 over the particles of a part. */
export type Painter = (draw: number, random: Random) => Look;

export interface Part {
  readonly share: number;
  readonly paint: Painter;
}

const LOOSE_SHARE = 0.06;

/** Denser away from the middle, where dust would veil the shape. */
function placeAround(spread: Vec3, random: Random): Vec3 {
  const [x, y, z] = randomDirection(random);
  const reach = 0.25 + 0.375 * (random() + random());
  return [x * reach * spread[0], y * reach * spread[1], z * reach * spread[2]];
}

export function looseDust(spread: Vec3, colors: readonly Color[]): Painter {
  return (draw, random) => ({
    at: placeAround(spread, random),
    color: colors[Math.floor(draw * colors.length)] ?? [1, 1, 1],
    brightness: 0.15 + 0.4 * random() ** 3,
    size: 0.5 + 0.5 * random(),
    group: LOOSE_GROUP,
  });
}

function shuffledSlots(count: number, random: Random): Uint32Array {
  const slots = new Uint32Array(count);
  for (let i = 0; i < count; i++) {
    const swap = Math.floor(random() * (i + 1));
    slots[i] = slots[swap] ?? 0;
    slots[swap] = i;
  }
  return slots;
}

/** Divides the particles over the parts by share. Slots are shuffled, so parts mix when one shape turns into another. */
export function compose(count: number, random: Random, parts: readonly Part[], dust: Painter): Shape {
  const positions = new Float32Array(count * 4);
  const colors = new Float32Array(count * 4);
  const slots = shuffledSlots(count, random);
  const total = parts.reduce((sum, part) => sum + part.share, 0);
  const loose = Math.round(count * LOOSE_SHARE);
  let next = 0;

  const fill = (paint: Painter, end: number) => {
    const start = next;
    for (; next < end; next++) {
      const look = paint((next - start + random()) / (end - start), random);
      const offset = (slots[next] ?? 0) * 4;
      positions[offset] = look.at[0];
      positions[offset + 1] = look.at[1];
      positions[offset + 2] = look.at[2];
      positions[offset + 3] = look.group ?? 0;
      colors[offset] = Math.min(1, look.color[0] * look.brightness);
      colors[offset + 1] = Math.min(1, look.color[1] * look.brightness);
      colors[offset + 2] = Math.min(1, look.color[2] * look.brightness);
      colors[offset + 3] = look.size;
    }
  };

  fill(dust, loose);
  let share = 0;
  for (const part of parts) {
    share += part.share;
    fill(part.paint, loose + Math.round(((count - loose) * share) / total));
  }
  return { positions, colors };
}
