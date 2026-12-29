import { ORIGIN, type Vec3 } from '../../domain/geometry/vector.ts';
import { unitOf } from '../../domain/stage/spot.ts';

export interface StageProjection {
  readonly x: number;
  readonly y: number;
  readonly pixelsPerUnit: number;
  place(center: { x: number; y: number }, scale: number): void;
  toStage(clientX: number, clientY: number): Vec3;
}

export function createStageProjection(): StageProjection {
  let x = 0;
  let y = 0;
  let pixelsPerUnit = 0;
  return {
    get x() {
      return x;
    },
    get y() {
      return y;
    },
    get pixelsPerUnit() {
      return pixelsPerUnit;
    },
    place(center, scale) {
      x = center.x;
      y = center.y;
      pixelsPerUnit = unitOf({ scale });
    },
    toStage(clientX, clientY) {
      if (pixelsPerUnit === 0) return ORIGIN;
      return [(clientX - x) / pixelsPerUnit, (y - clientY) / pixelsPerUnit, 0];
    },
  };
}
