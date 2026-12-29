import { createListeners } from '../../application/listeners.ts';
import type { Drag, StageView } from '../../application/ports/stage-view.ts';
import type { Vec3 } from '../../domain/geometry/vector.ts';
import { afterNextFrame } from '../scheduling.ts';
import { stageOf } from './page-layout.ts';

const DRAG_PIXELS = 8;
const PATIENCE_MS = 2000;
const MAIN_BUTTON = 1;
const ENOUGH_IN_VIEW = 0.8;
const CONTROLS = 'a, button, input, .terminal';

interface Gesture {
  readonly pointer: number;
  readonly x: number;
  readonly y: number;
  readonly start: Vec3;
  dragging: boolean;
}

/** `toStage` turns a point of the window into stage coordinates. */
export function createStageView(
  section: HTMLElement,
  toStage: (clientX: number, clientY: number) => Vec3,
  bringIntoView: (stage: HTMLElement) => void,
): StageView {
  const presses = createListeners<(point: Vec3) => void>();
  const actions = createListeners<() => void>();
  const moves = createListeners<(point: Vec3 | null) => void>();
  const drags = createListeners<{ move(drag: Drag): void; end(drag: Drag): void }>();
  const stage = stageOf(section);
  let gesture: Gesture | null = null;
  let askedAt = -Infinity;

  const pointOf = (event: PointerEvent) => toStage(event.clientX, event.clientY);
  const isOwn = (event: PointerEvent) => gesture?.pointer === event.pointerId;

  const becomesDrag = ({ x, y }: Gesture, event: PointerEvent) => {
    const [across, down] = [Math.abs(event.clientX - x), Math.abs(event.clientY - y)];
    return Math.hypot(across, down) >= DRAG_PIXELS && (event.pointerType === 'mouse' || across > down);
  };

  const abandon = () => {
    if (!gesture) return;
    const { start, dragging } = gesture;
    gesture = null;
    if (dragging) drags.each((handlers) => handlers.end({ start, end: start }));
  };

  stage.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || (event.target as Element).closest(CONTROLS)) return;
    const start = pointOf(event);
    gesture = { pointer: event.pointerId, x: event.clientX, y: event.clientY, start, dragging: false };
  });

  stage.addEventListener('pointermove', (event) => {
    if (!event.isPrimary) return;
    const point = pointOf(event);
    moves.each((moved) => moved(point));
    if (!gesture || !isOwn(event)) return;
    if (!(event.buttons & MAIN_BUTTON)) return abandon();
    if (!gesture.dragging && becomesDrag(gesture, event)) {
      gesture.dragging = true;
      stage.setPointerCapture(event.pointerId);
    }
    if (gesture.dragging) {
      const drag = { start: gesture.start, end: point };
      drags.each((handlers) => handlers.move(drag));
    }
  });

  stage.addEventListener('pointerup', (event) => {
    if (!gesture || !isOwn(event)) return;
    const { start, dragging, x, y } = gesture;
    gesture = null;
    const end = pointOf(event);
    if (dragging) drags.each((handlers) => handlers.end({ start, end }));
    else if (Math.hypot(event.clientX - x, event.clientY - y) < DRAG_PIXELS)
      presses.each((press) => press(end));
  });

  stage.addEventListener('pointercancel', (event) => {
    if (isOwn(event)) abandon();
  });

  for (const gone of ['pointerleave', 'pointercancel'] as const) {
    stage.addEventListener(gone, (event) => {
      if (event.isPrimary) moves.each((moved) => moved(null));
    });
  }

  const isInView = () => {
    const { top, bottom } = stage.getBoundingClientRect();
    return Math.min(bottom, innerHeight) - Math.max(top, 0) >= (bottom - top) * ENOUGH_IN_VIEW;
  };

  /** A world that is left in the very next frame had no time to answer, and is asked again when it is back. */
  const forgetIfAnswered = () => {
    if (actions.size > 0) askedAt = -Infinity;
  };

  section.querySelector('button[data-action]')?.addEventListener('click', () => {
    const isHeard = actions.size > 0;
    actions.each((act) => act());
    if (isHeard && isInView()) return;
    askedAt = performance.now();
    bringIntoView(stage);
    if (isHeard) afterNextFrame(forgetIfAnswered);
  });

  return {
    onPress: presses.add,
    onAction(handler) {
      const unsubscribe = actions.add(handler);
      if (performance.now() - askedAt < PATIENCE_MS) queueMicrotask(handler);
      askedAt = -Infinity;
      return unsubscribe;
    },
    onMove: moves.add,
    onDrag: drags.add,
  };
}
