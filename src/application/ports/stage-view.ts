import type { Vec3 } from '../../domain/geometry/vector.ts';
import type { Unsubscribe } from './unsubscribe.ts';

export interface Drag {
  readonly start: Vec3;
  readonly end: Vec3;
}

/** What a visitor does on the stage of one world, in stage coordinates. */
export interface StageView {
  onPress(handler: (point: Vec3) => void): Unsubscribe;
  onAction(handler: () => void): Unsubscribe;
  onMove(handler: (point: Vec3 | null) => void): Unsubscribe;
  onDrag(handlers: { move(drag: Drag): void; end(drag: Drag): void }): Unsubscribe;
}
