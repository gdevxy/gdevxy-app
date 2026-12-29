/** Four floats per particle: x, y, z, group and r, g, b, size. The stage spans -1.5 to 1.5 on every axis. */
export interface Shape {
  readonly positions: Float32Array;
  readonly colors: Float32Array;
}

export interface Bitmap {
  readonly width: number;
  readonly height: number;
  readonly alpha: Uint8Array;
}

export const GROUP_COUNT = 64;

/** Dust that floats around a shape and belongs to no part of it. */
export const LOOSE_GROUP = GROUP_COUNT - 1;
