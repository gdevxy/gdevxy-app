import type { Random } from '../../domain/geometry/random.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { WorldId } from '../../domain/stage/world-id.ts';
import type { Announcer } from '../ports/announcer.ts';
import type { StageView } from '../ports/stage-view.ts';
import type { Swarm } from '../ports/swarm.ts';
import type { Workshop } from '../ports/workshop.ts';

export interface WorldContext {
  readonly swarm: Swarm;
  readonly stage: StageView;
  readonly announcer: Announcer;
  readonly random: Random;
  readonly workshop: Workshop;
  readonly reducedMotion: boolean;
  /** Replaces this world's shape while the visitor is in it. */
  reshape(shape: Shape): void;
  /** Needed when motion is reduced, since frames are then drawn only on request. */
  requestFrame(): void;
  /** Ends the swarm, for when a shape cannot be made. */
  giveUp(reason: unknown): void;
}

/** `enter` and `leave` run as the world becomes, and stops being, the one on screen. `update` runs only in between. */
export interface World {
  readonly id: WorldId;
  /** Asked for before the world is entered for the first time. */
  shape(count: number): Promise<Shape>;
  enter(): void;
  leave(): void;
  update(seconds: number): void;
  /** Whether something the visitor started, and would miss, is still going on. */
  isBusy?(): boolean;
}

export type WorldFactory = (context: WorldContext) => World;
