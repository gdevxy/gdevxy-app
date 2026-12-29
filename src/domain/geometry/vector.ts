export type Vec3 = readonly [x: number, y: number, z: number];
export type Quat = readonly [x: number, y: number, z: number, w: number];

export const ORIGIN: Vec3 = [0, 0, 0];
export const NO_ROTATION: Quat = [0, 0, 0, 1];
