import { turnAround } from '../../domain/geometry/rotation.ts';
import type { Quat } from '../../domain/geometry/vector.ts';

const PACE = 0.5;

/** A gentle turn to both sides, as far as `reach` in radians. */
export const swayAt = (seconds: number, reach: number): Quat =>
  turnAround([0, 1, 0], Math.sin(seconds * PACE) * reach);
