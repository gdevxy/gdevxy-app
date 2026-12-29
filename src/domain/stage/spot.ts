import { eased } from './pace.ts';
import type { WorldId } from './world-id.ts';

export interface Area {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** Where a shape is drawn, in the units of the page. `scale` is half the width of the shape's space. */
export interface Spot {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  /** Matter that comes from a stage above finds words here first, and lies on the ground below them. */
  readonly belowWords?: boolean;
}

/** Half the width of the stage in its own units. */
const HALF_STAGE = 1.5;

const FILL = 0.54;
const TALLEST = 1.2;

const GROUND_FILL = 0.575;
const GROUND_HEIGHT = 0.75;
const GROUND_DEPTH = 0.83;

export function spotIn({ left, top, width, height }: Area, world: WorldId): Spot {
  const x = left + width / 2;
  if (world === 'drop') {
    const scale = Math.max(width * GROUND_FILL, height * GROUND_HEIGHT);
    return { x, y: top + height - scale * GROUND_DEPTH, scale, belowWords: true };
  }
  if (world === 'claude-plus') return { x, y: top + height / 2, scale: Math.max(width, height) * FILL };
  return { x, y: top + height / 2, scale: Math.min(width, height * TALLEST) * FILL };
}

/** Pixels per stage unit. */
export const unitOf = ({ scale }: Pick<Spot, 'scale'>) => scale / HALF_STAGE;

const mix = (from: number, to: number, share: number) => from * (1 - share) + to * share;

const inOneColumn = (from: Spot, to: Spot) => Math.abs(from.x - to.x) < Math.min(from.scale, to.scale) / 4;

const arrivedBy = (moment: number, share: number) => eased(Math.min(1, share / moment));

/** Between stages above each other lie words, in front of which matter is hard to see. It hurries past them. */
function traveled(from: Spot, to: Spot, share: number): number {
  if (!inOneColumn(from, to)) return share;
  return to.belowWords ? mix(arrivedBy(0.25, share), share * share, 0.5) : arrivedBy(0.66, share);
}

export function spotBetween(from: Spot, to: Spot, share: number): Spot {
  const way = traveled(from, to, share);
  return {
    x: mix(from.x, to.x, way),
    y: mix(from.y, to.y, way),
    scale: from.scale ** (1 - way) * to.scale ** way,
  };
}
