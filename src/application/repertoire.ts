import type { Shape } from '../domain/matter/shape.ts';
import { currentWorld, type Placement } from '../domain/stage/placement.ts';
import { WORLD_IDS, type WorldId } from '../domain/stage/world-id.ts';

/** The shapes of all worlds, made one at a time, the closest to the visitor first. */
export interface Repertoire {
  shapeOf(id: WorldId): Shape | undefined;
  keep(id: WorldId, shape: Shape): void;
  /** Tells where the visitor is. The first call starts the making. */
  follow(placement: Placement): void;
  close(): void;
}

export interface Making {
  make(id: WorldId): Promise<Shape>;
  onMade(): void;
  /** After this no other shape is made. */
  onFailed(reason: unknown): void;
}

export function createRepertoire({ make, onMade, onFailed }: Making): Repertoire {
  const shapes = new Map<WorldId, Shape>();
  let visitor: Placement | null = null;
  let isMaking = false;
  let isClosed = false;

  function closestMissing(placement: Placement): WorldId | undefined {
    const here = WORLD_IDS.indexOf(currentWorld(placement));
    const isOnScreen = (id: WorldId) => id === placement.from || id === placement.to;
    const away = (id: WorldId) => Math.abs(WORLD_IDS.indexOf(id) - here) + (isOnScreen(id) ? 0 : 1);
    return WORLD_IDS.filter((id) => !shapes.has(id)).toSorted((a, b) => away(a) - away(b))[0];
  }

  async function makeNext(): Promise<void> {
    const next = visitor && closestMissing(visitor);
    if (!next || isMaking || isClosed) return;
    isMaking = true;
    try {
      shapes.set(next, await make(next));
    } catch (reason) {
      isClosed = true;
      onFailed(reason);
    }
    isMaking = false;
    if (isClosed) return;
    onMade();
    await makeNext();
  }

  return {
    shapeOf: (id) => shapes.get(id),
    keep: (id, shape) => shapes.set(id, shape),
    follow(placement) {
      visitor = placement;
      void makeNext();
    },
    close() {
      isClosed = true;
    },
  };
}
