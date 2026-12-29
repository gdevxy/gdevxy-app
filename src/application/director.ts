import type { Random } from '../domain/geometry/random.ts';
import type { Shape } from '../domain/matter/shape.ts';
import { hasCaughtUp, towards } from '../domain/stage/catch-up.ts';
import { morphAt } from '../domain/stage/pace.ts';
import { currentWorld, type Placement } from '../domain/stage/placement.ts';
import { WORLD_IDS, type WorldId } from '../domain/stage/world-id.ts';
import type { Announcer } from './ports/announcer.ts';
import type { StageView } from './ports/stage-view.ts';
import type { Swarm } from './ports/swarm.ts';
import type { Unsubscribe } from './ports/unsubscribe.ts';
import type { Workshop } from './ports/workshop.ts';
import { createRepertoire } from './repertoire.ts';
import { createSwarmHold, type SwarmHold } from './swarm-hold.ts';
import type { World, WorldFactory } from './worlds/world.ts';

export interface Director {
  readonly current: WorldId | null;
  /** Whether stopping now would take something from the visitor. */
  readonly isBusy: boolean;
  /** Has the shapes made that a visitor at `placement` needs first. True when that visitor has something to see. */
  prepare(placement: Placement): boolean;
  /** Shows `placement`, or stays with the nearest world that has a shape and catches up later. */
  direct(placement: Placement): void;
  update(seconds: number): void;
  stop(): void;
}

export interface Production {
  readonly swarm: Swarm;
  readonly worlds: Readonly<Record<WorldId, WorldFactory>>;
  readonly stages: Readonly<Record<WorldId, StageView>>;
  readonly announcer: Announcer;
  readonly random: Random;
  readonly workshop: Workshop;
  readonly reducedMotion: boolean;
  requestFrame(): void;
  /** Asks for the end of the swarm, since a shape cannot be made. */
  giveUp(reason: unknown): void;
}

interface Act {
  readonly world: World;
  readonly hold: SwarmHold;
  readonly stage: StageView;
}

const CATCH_UP_SECONDS = 0.8;

export function createDirector(production: Production): Director {
  const { swarm, worlds, stages, announcer, random, workshop, reducedMotion, requestFrame } = production;
  const acts = new Map(WORLD_IDS.map((id) => [id, prepareAct(id)]));
  const repertoire = createRepertoire({
    make: (id) => acts.get(id)!.world.shape(swarm.count),
    onMade: requestFrame,
    onFailed: giveUp,
  });
  const isReady = (id: WorldId) => repertoire.shapeOf(id) !== undefined;
  let visitor: Placement | null = null;
  let shown: Placement | null = null;
  let isBehind = false;
  let isStopped = false;
  let current: Act | null = null;
  let forgetPointer: Unsubscribe | null = null;

  function giveUp(reason: unknown): void {
    if (!isStopped) production.giveUp(reason);
  }

  function prepareAct(id: WorldId): Act {
    const hold = createSwarmHold(swarm);
    const stage = stages[id];
    const reshape = (shape: Shape) => {
      if (isStopped) return;
      repertoire.keep(id, shape);
      if (shown?.from === id || shown?.to === id) setShapes(shown);
      requestFrame();
    };
    const context = {
      swarm: hold.swarm,
      stage,
      announcer,
      random,
      workshop,
      reducedMotion,
      reshape,
      requestFrame,
      giveUp,
    };
    return { world: worlds[id](context), hold, stage };
  }

  function setShapes({ from, to }: Placement): void {
    swarm.setShapes(repertoire.shapeOf(from)!, repertoire.shapeOf(to)!);
  }

  /** The part of `placement` that can be shown with the shapes made so far. */
  function reachable({ from, to, progress }: Placement): Placement | null {
    if (isReady(from) && isReady(to)) return { from, to, progress: morphAt(progress) };
    const only = [from, to].find(isReady);
    return only ? { from: only, to: only, progress: 0 } : null;
  }

  function show(next: Placement): void {
    const isNewPair = shown?.from !== next.from || shown.to !== next.to;
    shown = next;
    if (isNewPair) setShapes(next);
    swarm.setProgress(next.progress);
    const world = currentWorld(next);
    const strength = Math.abs(1 - 2 * next.progress);
    if (current?.world.id !== world) {
      leave();
      acts.get(world)!.hold.setStrength(strength);
      enter(world);
    }
    current?.hold.setStrength(strength);
  }

  /** Keeps both shapes when the visitor arrives at one of them. */
  function showAtOnce(goal: Placement): void {
    if (goal.from !== goal.to || !shown || (shown.from !== goal.from && shown.to !== goal.from)) show(goal);
    else show({ ...shown, progress: shown.to === goal.from ? 1 : 0 });
  }

  function catchUp(seconds: number): void {
    const goal = visitor && reachable(visitor);
    if (!goal || !visitor || !shown) return;
    show(towards(shown, goal, seconds / CATCH_UP_SECONDS));
    if (isReady(visitor.from) && isReady(visitor.to)) isBehind = !hasCaughtUp(shown, goal);
  }

  function leave(): void {
    if (!current) return;
    forgetPointer?.();
    forgetPointer = null;
    current.world.leave();
    current.hold.release();
    current = null;
  }

  function enter(id: WorldId): void {
    current = acts.get(id)!;
    current.hold.take();
    if (!reducedMotion) forgetPointer = current.stage.onMove(swarm.setPointer);
    current.world.enter();
  }

  return {
    get current() {
      return current?.world.id ?? null;
    },
    get isBusy() {
      return current?.world.isBusy?.() ?? false;
    },
    prepare(placement) {
      repertoire.follow(placement);
      return isReady(currentWorld(placement));
    },
    direct(placement) {
      visitor = placement;
      repertoire.follow(placement);
      const goal = reachable(placement);
      isBehind ||= !isReady(placement.from) || !isReady(placement.to);
      if (goal && (!shown || !isBehind || reducedMotion)) showAtOnce(goal);
    },
    update(seconds) {
      if (isBehind && !reducedMotion) catchUp(seconds);
      current?.world.update(seconds);
    },
    stop() {
      isStopped = true;
      repertoire.close();
      leave();
    },
  };
}
