import { expect, test } from 'vitest';
import { seededRandom } from '../geometry/random.ts';
import { turnAround } from '../geometry/rotation.ts';
import { distance, rotate } from '../geometry/vector-math.ts';
import { seenAt } from '../stage/perspective.ts';
import { createNetwork, type Network } from './network.ts';

const seeds = [1, 2, 3, 42, 2026];

const neighborsOf = ({ edges }: Network, node: number) =>
  edges.flatMap(([from, to]) => (from === node ? [to] : to === node ? [from] : []));

const reachableFrom = (network: Network, start: number) => {
  const reached = new Set([start]);
  for (const node of reached) for (const neighbor of neighborsOf(network, node)) reached.add(neighbor);
  return [...reached];
};

test.each(seeds)('all 40 people can be reached from anyone, seed %i', (seed) => {
  const network = createNetwork(seededRandom(seed));
  expect(network.nodes).toHaveLength(40);
  expect(reachableFrom(network, 0)).toHaveLength(40);
});

test.each(seeds)('a few hubs hold many leaves, seed %i', (seed) => {
  const network = createNetwork(seededRandom(seed));
  const degrees = network.nodes.map((_, node) => neighborsOf(network, node).length);
  const hubs = degrees.filter((degree) => degree >= 5).length;
  const leaves = degrees.filter((degree) => degree <= 2).length;
  expect(hubs).toBeGreaterThanOrEqual(4);
  expect(hubs).toBeLessThanOrEqual(8);
  expect(leaves).toBeGreaterThanOrEqual(24);
});

test.each(seeds)('people stand apart, in depth, and inside the stage, seed %i', (seed) => {
  const { nodes } = createNetwork(seededRandom(seed));
  const depths = nodes.map(([, , z]) => z);
  expect(Math.max(...depths) - Math.min(...depths)).toBeGreaterThan(0.8);
  nodes.forEach((node, index) => {
    node.forEach((coordinate) => expect(Math.abs(coordinate)).toBeLessThanOrEqual(1.3));
    nodes.slice(index + 1).forEach((other) => expect(distance(node, other)).toBeGreaterThan(0.1));
  });
});

test('while the network sways, nobody comes near the sides of the stage', () => {
  const turns = [-0.35, -0.2, 0, 0.2, 0.35].map((angle) => turnAround([0, 1, 0], angle));
  const farthest = Array.from({ length: 100 }, (_, seed) => createNetwork(seededRandom(seed)))
    .flatMap(({ nodes }) => nodes)
    .flatMap((node) => turns.map((turn) => Math.abs(seenAt(rotate(turn, node))[0])));
  expect(farthest.reduce((most, x) => Math.max(most, x))).toBeLessThan(1.3);
});

test('no connection is listed twice or joins a node to itself', () => {
  const { edges } = createNetwork(seededRandom(7));
  const names = edges.map(([from, to]) => `${Math.min(from, to)}-${Math.max(from, to)}`);
  expect(new Set(names).size).toBe(edges.length);
  edges.forEach(([from, to]) => expect(from).not.toBe(to));
});

test('the same seed gives the same network', () => {
  expect(createNetwork(seededRandom(5))).toEqual(createNetwork(seededRandom(5)));
});
