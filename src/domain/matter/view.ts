import { rotate } from '../geometry/vector-math.ts';
import type { Quat } from '../geometry/vector.ts';
import { seenAt } from '../stage/perspective.ts';
import type { Shape } from './shape.ts';

/** The shape as it appears on the plane that pointers move on: turned, and wider apart where it is nearer. */
export function seenFromFront({ positions, colors }: Shape, rotation: Quat): Shape {
  const seen = new Float32Array(positions);
  for (let at = 0; at < seen.length; at += 4) {
    seen.set(seenAt(rotate(rotation, [positions[at]!, positions[at + 1]!, positions[at + 2]!])), at);
  }
  return { positions: seen, colors };
}
