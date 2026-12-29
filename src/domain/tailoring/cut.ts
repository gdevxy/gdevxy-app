import { LOOSE_GROUP, type Shape } from '../matter/shape.ts';

export type Point = readonly [x: number, y: number];

/** Wider than the gaps between threads, narrower than the space around a bend. */
const REACH = 0.05;

/**
 * Marks with 1 the cloth on the smaller side of the line. The drag only cuts if cloth lies close to it on both
 * sides between its two ends, which means it went through. Dust around the cloth cannot be cut.
 */
export function cutMask(cloth: Shape, start: Point, end: Point): Uint8Array {
  const [dx, dy] = [end[0] - start[0], end[1] - start[1]];
  const length = Math.hypot(dx, dy);
  const count = cloth.positions.length / 4;
  const sides = new Int8Array(count);
  const tally = { left: 0, right: 0 };
  const crossed = { left: false, right: false };
  for (let particle = 0; particle < count; particle++) {
    if (cloth.positions[particle * 4 + 3] === LOOSE_GROUP) continue;
    const x = cloth.positions[particle * 4]! - start[0];
    const y = cloth.positions[particle * 4 + 1]! - start[1];
    const offset = (dx * y - dy * x) / length;
    const side = Math.sign(offset);
    if (!side) continue;
    const name = side > 0 ? 'left' : 'right';
    sides[particle] = side;
    tally[name]++;
    const along = (x * dx + y * dy) / length;
    if (Math.abs(offset) <= REACH && along >= 0 && along <= length) crossed[name] = true;
  }
  const mask = new Uint8Array(count);
  if (!crossed.left || !crossed.right) return mask;
  const smaller = tally.left < tally.right ? 1 : -1;
  sides.forEach((side, particle) => {
    if (side === smaller) mask[particle] = 1;
  });
  return mask;
}
