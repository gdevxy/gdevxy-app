import type { Quat, Vec3 } from './vector.ts';

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, factor: number): Vec3 => [a[0] * factor, a[1] * factor, a[2] * factor];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const length = (a: Vec3): number => Math.sqrt(dot(a, a));
export const distance = (a: Vec3, b: Vec3): number => length(subtract(a, b));
export const mix = (a: Vec3, b: Vec3, amount: number): Vec3 => add(scale(a, 1 - amount), scale(b, amount));

export function normalize(a: Vec3): Vec3 {
  const size = length(a);
  return size === 0 ? [0, 0, 1] : scale(a, 1 / size);
}

export function perpendicularTo(a: Vec3): Vec3 {
  return normalize(cross(a, Math.abs(a[1]) < Math.abs(a[0]) ? [0, 1, 0] : [1, 0, 0]));
}

export function rotate(rotation: Quat, a: Vec3): Vec3 {
  const axis: Vec3 = [rotation[0], rotation[1], rotation[2]];
  const turn = scale(cross(axis, a), 2);
  return add(add(a, scale(turn, rotation[3])), cross(axis, turn));
}

/** The rotation that does `first`, then `second`. */
export function chain(first: Quat, second: Quat): Quat {
  const [ax, ay, az, aw] = second;
  const [bx, by, bz, bw] = first;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}
