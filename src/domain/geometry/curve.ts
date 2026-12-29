import type { Vec3 } from './vector.ts';

export interface Curve {
  readonly start: Vec3;
  readonly bend: Vec3;
  readonly end: Vec3;
}

export function pointOn({ start, bend, end }: Curve, progress: number): Vec3 {
  const rest = 1 - progress;
  const a = rest * rest;
  const b = 2 * rest * progress;
  const c = progress * progress;
  return [
    a * start[0] + b * bend[0] + c * end[0],
    a * start[1] + b * bend[1] + c * end[1],
    a * start[2] + b * bend[2] + c * end[2],
  ];
}
