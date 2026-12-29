import { scale } from '../geometry/vector-math.ts';
import type { Vec3 } from '../geometry/vector.ts';

/** Distance from the viewer to the middle of the stage. */
export const EYE = 6;

/** Where a visitor sees a point, on the plane through the middle of the stage. */
export const seenAt = ([x, y, z]: Vec3): Vec3 => scale([x, y, 0], EYE / (EYE - z));
