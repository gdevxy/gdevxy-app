import type { Quat, Vec3 } from '../../domain/geometry/vector.ts';
import { NO_ROTATION, ORIGIN } from '../../domain/geometry/vector.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { Swarm } from '../ports/swarm.ts';

export interface FakeSwarm extends Swarm {
  from: Shape | null;
  to: Shape | null;
  progress: number;
  rotation: Quat;
  offset: Vec3;
  readonly glow: Map<number, number>;
  release: Uint8Array | null;
  wave: number;
  pointer: Vec3 | null;
  readonly bursts: { readonly origin: Vec3; readonly strength: number }[];
}

export function createFakeSwarm(count = 4): FakeSwarm {
  const swarm: FakeSwarm = {
    count,
    from: null,
    to: null,
    progress: 0,
    rotation: NO_ROTATION,
    offset: ORIGIN,
    glow: new Map(),
    release: null,
    wave: 0,
    pointer: null,
    bursts: [],
    setShapes(from, to) {
      Object.assign(swarm, { from, to });
    },
    setProgress(progress) {
      swarm.progress = progress;
    },
    setTransform(rotation, offset) {
      Object.assign(swarm, { rotation, offset });
    },
    setGlow(group, amount) {
      if (amount === 0) swarm.glow.delete(group);
      else swarm.glow.set(group, amount);
    },
    setRelease(mask) {
      swarm.release = mask;
    },
    setWave(amount) {
      swarm.wave = amount;
    },
    burst(origin, strength) {
      swarm.bursts.push({ origin, strength });
    },
    setPointer(point) {
      swarm.pointer = point;
    },
    settle() {},
    step() {},
    render() {},
  };
  return swarm;
}
