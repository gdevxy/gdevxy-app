import { distance } from '../geometry/vector-math.ts';
import type { Network } from './network.ts';

const SECONDS_PER_UNIT = 1;
const LONGEST_WAIT = 3;

function neighborsOf({ nodes, edges }: Network) {
  const neighbors = nodes.map((): { node: number; length: number }[] => []);
  for (const [from, to] of edges) {
    const length = distance(nodes[from]!, nodes[to]!);
    neighbors[from]!.push({ node: to, length });
    neighbors[to]!.push({ node: from, length });
  }
  return neighbors;
}

function shortestDistances(network: Network, start: number): number[] {
  const neighbors = neighborsOf(network);
  const distances = network.nodes.map(() => Infinity);
  distances[start] = 0;
  const waiting = new Set(network.nodes.keys());
  while (waiting.size > 0) {
    const nearest = [...waiting].reduce((best, node) => (distances[node]! < distances[best]! ? node : best));
    waiting.delete(nearest);
    for (const { node, length } of neighbors[nearest]!) {
      distances[node] = Math.min(distances[node]!, distances[nearest]! + length);
    }
  }
  return distances;
}

const isOnTheWay = (reach: number) => reach > 0 && Number.isFinite(reach);

export interface Signal {
  /** Seconds until each node fires. */
  readonly nodes: readonly number[];
  /** Seconds until the last node fires. */
  readonly seconds: number;
  /** Seconds until the signal passes a point of an axon, from 0 where the axon starts to 1 where it ends. */
  alongAxon(edge: number, along: number): number;
}

/** The signal takes the shortest path to each node. A wide network conducts faster, so nobody waits too long. */
export function signalFrom(network: Network, start: number): Signal {
  const distances = shortestDistances(network, start);
  const farthest = Math.max(...distances.filter(Number.isFinite));
  const seconds = Math.min(LONGEST_WAIT, farthest * SECONDS_PER_UNIT);
  const nodes = distances.map((reach) => (isOnTheWay(reach) ? (reach / farthest) * seconds : reach));
  const pace = farthest > 0 ? seconds / farthest : 0;
  const crossings = network.edges.map(
    ([from, to]) => distance(network.nodes[from]!, network.nodes[to]!) * pace,
  );
  return {
    nodes,
    seconds,
    alongAxon(edge, along) {
      const [from, to] = network.edges[edge]!;
      const crossing = crossings[edge]!;
      return Math.min(nodes[from]! + along * crossing, nodes[to]! + (1 - along) * crossing);
    },
  };
}
