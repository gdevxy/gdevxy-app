import { partOf } from '../domain/geometry/rotation.ts';
import { scale } from '../domain/geometry/vector-math.ts';
import { NO_ROTATION, ORIGIN, type Quat, type Vec3 } from '../domain/geometry/vector.ts';
import type { Swarm } from './ports/swarm.ts';

/** One world's hold on the swarm. Without it, the world's wishes are ignored. */
export interface SwarmHold {
  readonly swarm: Swarm;
  take(): void;
  /** 1 follows the world's transform and wave entirely, 0 not at all. */
  setStrength(strength: number): void;
  /** Undoes everything the world did. */
  release(): void;
}

export function createSwarmHold(swarm: Swarm): SwarmHold {
  const lit = new Set<number>();
  let holding = false;
  let strength = 1;
  let rotation: Quat = NO_ROTATION;
  let offset: Vec3 = ORIGIN;
  let wave = 0;

  const ifHolding =
    <T extends unknown[]>(act: (...values: T) => void) =>
    (...values: T) => {
      if (holding) act(...values);
    };
  const applyTransform = () => swarm.setTransform(partOf(rotation, strength), scale(offset, strength));
  const applyWave = () => swarm.setWave(wave * strength);

  return {
    swarm: {
      ...swarm,
      count: swarm.count,
      setTransform: ifHolding((nextRotation, nextOffset) => {
        rotation = nextRotation;
        offset = nextOffset;
        applyTransform();
      }),
      setWave: ifHolding((amount) => {
        wave = amount;
        applyWave();
      }),
      setGlow: ifHolding((group, amount) => {
        if (amount === 0) lit.delete(group);
        else lit.add(group);
        swarm.setGlow(group, amount);
      }),
      setRelease: ifHolding((mask) => swarm.setRelease(mask)),
      burst: ifHolding((origin, force) => swarm.burst(origin, force)),
      setPointer: ifHolding((point) => swarm.setPointer(point)),
    },
    take() {
      holding = true;
    },
    setStrength(next) {
      if (next === strength) return;
      strength = next;
      if (!holding) return;
      applyTransform();
      applyWave();
    },
    release() {
      holding = false;
      rotation = NO_ROTATION;
      offset = ORIGIN;
      wave = 0;
      applyTransform();
      applyWave();
      for (const group of lit) swarm.setGlow(group, 0);
      lit.clear();
      swarm.setRelease(null);
      swarm.setPointer(null);
    },
  };
}
