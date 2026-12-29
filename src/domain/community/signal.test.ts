import { describe, expect, test } from 'vitest';
import type { Network } from './network.ts';
import { signalFrom } from './signal.ts';

const chain = (size: number, spacing: number): Network => ({
  nodes: Array.from({ length: size }, (_, node) => [node * spacing, 0, 0] as const),
  edges: Array.from({ length: size - 1 }, (_, node) => [node, node + 1] as const),
});

describe('a signal through the network', () => {
  test('the start node fires at once', () => {
    expect(signalFrom(chain(5, 0.2), 2).nodes[2]).toBe(0);
  });

  test('neighbors fire before nodes two steps away, in both directions', () => {
    const times = signalFrom(chain(5, 0.2), 2).nodes;
    expect(times[1]).toBeGreaterThan(0);
    expect(times[1]).toBeLessThan(times[0]!);
    expect(times[3]).toBeLessThan(times[4]!);
  });

  test('a longer axon takes longer', () => {
    const fork: Network = {
      nodes: [
        [0, 0, 0],
        [0.1, 0, 0],
        [0, 0.4, 0],
      ],
      edges: [
        [0, 1],
        [0, 2],
      ],
    };
    const times = signalFrom(fork, 0).nodes;
    expect(times[2]).toBeCloseTo(times[1]! * 4);
  });

  test('the signal follows the shortest path, not the fewest steps', () => {
    const detour: Network = {
      nodes: [
        [0, 0, 0],
        [1, 0, 0],
        [0.5, 1, 0],
        [0.3, 0, 0],
        [0.7, 0, 0],
      ],
      edges: [
        [0, 2],
        [2, 1],
        [0, 3],
        [3, 4],
        [4, 1],
      ],
    };
    const straight = signalFrom(chain(2, 1), 0).nodes[1]!;
    expect(signalFrom(detour, 0).nodes[1]).toBeCloseTo(straight);
  });

  test.each([
    ['forty close people', chain(40, 0.05)],
    ['forty distant people', chain(40, 1)],
    ['a thousand people', chain(1000, 1)],
  ])('reaches %s within 3 seconds', (_, network) => {
    const times = signalFrom(network, 0).nodes;
    expect(times).toHaveLength(network.nodes.length);
    expect(Math.max(...times)).toBeLessThanOrEqual(3);
    expect(times.slice(1).every((time, node) => time > times[node]!)).toBe(true);
  });

  test('a node without a path never fires', () => {
    const apart: Network = { ...chain(3, 0.2), edges: [[0, 1]] };
    expect(signalFrom(apart, 0).nodes[2]).toBe(Infinity);
  });

  test('a start without connections reaches nobody else', () => {
    const alone: Network = { ...chain(3, 0.2), edges: [[1, 2]] };
    expect(signalFrom(alone, 0).nodes).toEqual([0, Infinity, Infinity]);
  });

  test('a lone node is reached at once', () => {
    expect(signalFrom(chain(1, 1), 0).nodes).toEqual([0]);
  });
});

const line: Network = {
  nodes: [
    [0, 0, 0],
    [0.4, 0, 0],
    [1, 0, 0],
  ],
  edges: [
    [0, 1],
    [2, 1],
  ],
};
const ring: Network = {
  nodes: [
    [0, 0, 0],
    [1, 0, 0],
    [0.5, 0.6, 0],
  ],
  edges: [
    [0, 1],
    [0, 2],
    [1, 2],
  ],
};

describe('a signal on its way along an axon', () => {
  test('leaves one person as they fire and arrives as the next one does', () => {
    const { nodes, alongAxon } = signalFrom(line, 0);
    expect(alongAxon(0, 0)).toBeCloseTo(nodes[0]!);
    expect(alongAxon(0, 1)).toBeCloseTo(nodes[1]!);
    expect(alongAxon(0, 0.5)).toBeCloseTo((nodes[0]! + nodes[1]!) / 2);
  });

  test('travels against the direction in which the axon was drawn', () => {
    const { nodes, alongAxon } = signalFrom(line, 0);
    expect(alongAxon(1, 1)).toBeCloseTo(nodes[1]!);
    expect(alongAxon(1, 0)).toBeCloseTo(nodes[2]!);
  });

  test('comes from both ends of an axon that joins two woken people', () => {
    const { nodes, alongAxon } = signalFrom(ring, 0);
    const middle = alongAxon(2, 0.5);
    expect(alongAxon(2, 0)).toBeCloseTo(nodes[1]!);
    expect(alongAxon(2, 1)).toBeCloseTo(nodes[2]!);
    expect(middle).toBeGreaterThan(nodes[1]!);
    expect(middle).toBeGreaterThan(nodes[2]!);
  });

  test('knows when the last one fires', () => {
    const signal = signalFrom(ring, 1);
    expect(signal.seconds).toBe(Math.max(...signal.nodes));
  });
});
