import type { Vec3 } from '../../domain/geometry/vector.ts';
import { createListeners } from '../listeners.ts';
import type { Drag, StageView } from '../ports/stage-view.ts';

/** A stage on which a test plays the visitor. */
export interface FakeStage extends StageView {
  press(point: Vec3): void;
  act(): void;
  move(point: Vec3 | null): void;
  drag(drag: Drag): void;
  drop(drag: Drag): void;
  listeners(): number;
}

export function createFakeStage(): FakeStage {
  const presses = createListeners<(point: Vec3) => void>();
  const actions = createListeners<() => void>();
  const moves = createListeners<(point: Vec3 | null) => void>();
  const drags = createListeners<{ move(drag: Drag): void; end(drag: Drag): void }>();
  return {
    onPress: presses.add,
    onAction: actions.add,
    onMove: moves.add,
    onDrag: drags.add,
    press: (point) => presses.each((handler) => handler(point)),
    act: () => actions.each((handler) => handler()),
    move: (point) => moves.each((handler) => handler(point)),
    drag: (drag) => drags.each((handlers) => handlers.move(drag)),
    drop: (drag) => drags.each((handlers) => handlers.end(drag)),
    listeners: () => presses.size + actions.size + moves.size + drags.size,
  };
}
