import { normalize, scale } from './vector-math.ts';
import { NO_ROTATION, type Quat, type Vec3 } from './vector.ts';

export function turnAround(axis: Vec3, radians: number): Quat {
  const [x, y, z] = scale(normalize(axis), Math.sin(radians / 2));
  return [x, y, z, Math.cos(radians / 2)];
}

/** The same turn, taken only for a share of the way. Goes the short way around. */
export function partOf(rotation: Quat, share: number): Quat {
  if (share >= 1) return rotation;
  const [x, y, z, w] = rotation;
  const side = w < 0 ? -1 : 1;
  const sine = Math.hypot(x, y, z);
  if (share <= 0 || sine === 0) return NO_ROTATION;
  return turnAround([x * side, y * side, z * side], 2 * Math.atan2(sine, Math.abs(w)) * share);
}
