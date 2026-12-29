import type { Random } from '../geometry/random.ts';
import type { Vec3 } from '../geometry/vector.ts';
import { distance } from '../geometry/vector-math.ts';

export interface Network {
  readonly nodes: readonly Vec3[];
  readonly edges: readonly (readonly [from: number, to: number])[];
}

const PEOPLE = 40;
const HUBS = 6;
const FRIENDSHIPS = 5;
const CANDIDATES = 16;
const HUB_SPREAD: Vec3 = [0.74, 0.64, 0.5];
const STAGE: Vec3 = [1, 0.95, 0.75];

const between = (random: Random, min: number, max: number) => min + random() * (max - min);
const signed = (random: Random) => random() * 2 - 1;
const inside = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));

/** People side by side read as separate even when one stands far behind, so depth counts for less. */
const apparentDistance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], (a[2] - b[2]) * 0.15);

function roomiest(others: readonly Vec3[], propose: () => Vec3): Vec3 {
  const room = (place: Vec3) => Math.min(...others.map((other) => apparentDistance(place, other)));
  return Array.from({ length: CANDIDATES }, propose).reduce((best, place) =>
    room(place) > room(best) ? place : best,
  );
}

function placeHub(random: Random): Vec3 {
  return [signed(random) * HUB_SPREAD[0], signed(random) * HUB_SPREAD[1], signed(random) * HUB_SPREAD[2]];
}

function placeAround(hub: Vec3, random: Random): Vec3 {
  const angle = random() * Math.PI * 2;
  const reach = between(random, 0.26, 0.66);
  return [
    inside(hub[0] + Math.cos(angle) * reach, STAGE[0]),
    inside(hub[1] + Math.sin(angle) * reach, STAGE[1]),
    inside(hub[2] + signed(random) * 0.4, STAGE[2]),
  ];
}

const nearest = (nodes: readonly Vec3[], node: Vec3, choices: readonly number[]) =>
  choices.reduce((best, choice) =>
    distance(nodes[choice] ?? node, node) < distance(nodes[best] ?? node, node) ? choice : best,
  );

export function createNetwork(random: Random): Network {
  const nodes: Vec3[] = [];
  const edges: [number, number][] = [];

  for (let hub = 0; hub < HUBS; hub++) {
    const place = roomiest(nodes, () => placeHub(random));
    if (hub > 0) edges.push([nearest(nodes, place, [...nodes.keys()]), hub]);
    nodes.push(place);
  }

  for (let person = HUBS; person < PEOPLE; person++) {
    const hub = person % HUBS;
    nodes.push(roomiest(nodes, () => placeAround(nodes[hub] as Vec3, random)));
    edges.push([hub, person]);
  }

  for (let friendship = 0; friendship < FRIENDSHIPS; friendship++) {
    const person = HUBS + friendship * HUBS + friendship;
    const strangers = [...nodes.keys()].filter((other) => other >= HUBS && other % HUBS !== person % HUBS);
    const friend = nearest(nodes, nodes[person] as Vec3, strangers);
    if (!edges.some(([from, to]) => from === friend && to === person)) edges.push([person, friend]);
  }

  return { nodes, edges };
}
