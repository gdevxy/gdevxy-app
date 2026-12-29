import { describe, expect, test } from 'vitest';
import { createNetwork } from '../community/network.ts';
import { signalFrom } from '../community/signal.ts';
import { seededRandom } from '../geometry/random.ts';
import { distance } from '../geometry/vector-math.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { AFTERGLOW_SECONDS, broadcast } from './broadcast.ts';
import { networkMatter } from './network.ts';
import { LOOSE_GROUP } from './shape.ts';

const COUNT = 20_000;
const START = 9;
const network = createNetwork(seededRandom(1));
const matter = networkMatter(COUNT, seededRandom(1), network);
const signal = signalFrom(network, START);
const sent = broadcast(matter, signal);

const at = (particle: number): Vec3 => {
  const [x = 0, y = 0, z = 0] = sent.shape.positions.subarray(particle * 4, particle * 4 + 3);
  return [x, y, z];
};
const groupOf = (particle: number) => sent.shape.positions[particle * 4 + 3]!;
const near = (place: Vec3, reach: number) =>
  Array.from({ length: COUNT }, (_, particle) => particle).filter(
    (particle) => groupOf(particle) !== LOOSE_GROUP && distance(at(particle), place) < reach,
  );
const lightNear = (place: Vec3, reach: number, seconds: number) => {
  const glow = sent.glowAt(seconds);
  const particles = near(place, reach);
  return particles.reduce((sum, particle) => sum + glow[groupOf(particle)]!, 0) / particles.length;
};

const loose = (positions: Float32Array) => positions.filter((n, i) => i % 4 === 3 && n === LOOSE_GROUP);
const brightestAxons = (time: number) => {
  const glow = sent.glowAt(time);
  return glow.slice(-20).indexOf(Math.max(...glow.slice(-20)));
};

describe('a broadcast', () => {
  test('moves and recolors nothing', () => {
    expect(sent.shape.colors).toEqual(matter.shape.colors);
    for (let i = 0; i < COUNT * 4; i++) {
      if (i % 4 !== 3) expect(sent.shape.positions[i]).toBe(matter.shape.positions[i]);
    }
  });

  test('leaves the loose dust alone', () => {
    expect(loose(sent.shape.positions)).toHaveLength(loose(matter.shape.positions).length);
    expect(sent.glowAt(1)).toHaveLength(LOOSE_GROUP);
  });

  test('starts at the person who fires, and nowhere else', () => {
    const farthest = signal.nodes.indexOf(Math.max(...signal.nodes));
    expect(lightNear(network.nodes[START]!, 0.04, 0.1)).toBeGreaterThan(1);
    expect(lightNear(network.nodes[farthest]!, 0.04, 0.1)).toBeLessThan(0.05);
  });

  test('lights an axon part by part', () => {
    const late = signal.seconds * 0.75;
    expect(brightestAxons(late + 0.2)).toBeGreaterThan(brightestAxons(late));
  });

  test('wakes everyone by the end, and then fades entirely', () => {
    for (const node of network.nodes) expect(lightNear(node, 0.04, signal.seconds)).toBeGreaterThan(0.1);
    expect(sent.glowAt(signal.seconds + AFTERGLOW_SECONDS).every((glow) => glow === 0)).toBe(true);
  });
});
