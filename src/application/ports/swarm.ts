import type { Quat, Vec3 } from '../../domain/geometry/vector.ts';
import type { Shape } from '../../domain/matter/shape.ts';

export interface Swarm {
  readonly count: number;
  setShapes(from: Shape, to: Shape): void;
  /** 0 is entirely `from`, 1 is entirely `to`. */
  setProgress(progress: number): void;
  setTransform(rotation: Quat, offset: Vec3): void;
  setGlow(group: number, amount: number): void;
  /** One byte per particle: 1 falls freely, 0 is held. `null` calls everything back. */
  setRelease(mask: Uint8Array | null): void;
  setWave(amount: number): void;
  burst(origin: Vec3, strength: number): void;
  setPointer(point: Vec3 | null): void;
  /** Jumps to the targets without motion. */
  settle(): void;
  step(seconds: number): void;
  render(): void;
}
