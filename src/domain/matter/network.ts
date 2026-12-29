import type { Network } from '../community/network.ts';
import { type Curve, pointOn } from '../geometry/curve.ts';
import type { Random } from '../geometry/random.ts';
import { ORIGIN, type Vec3 } from '../geometry/vector.ts';
import {
  add,
  cross,
  distance,
  mix,
  normalize,
  perpendicularTo,
  scale,
  subtract,
} from '../geometry/vector-math.ts';
import { blend, type Color, gradient, hex } from './color.ts';
import { compose, looseDust, type Painter } from './composition.ts';
import { bell, randomDirection, weightedPicker } from './sampling.ts';
import { LOOSE_GROUP, type Shape } from './shape.ts';

const VIOLET = hex('#6e3ceb');
const PINK = hex('#de3b78');
const BLUSH = hex('#ff7eb0');
const GLOW = hex('#ffe3ee');

interface Neuron {
  readonly at: Vec3;
  readonly radius: number;
  readonly color: Color;
}

interface Branch extends Curve {
  readonly from: number;
  readonly to: number;
}

function neuronsOf({ nodes, edges }: Network): Neuron[] {
  const degrees = nodes.map(() => 0);
  for (const node of edges.flat()) degrees[node] = (degrees[node] ?? 0) + 1;
  return nodes.map((at, node) => {
    const importance = Math.min(1, ((degrees[node] ?? 0) - 1) / 7);
    return {
      at,
      radius: 0.036 + 0.058 * importance,
      color: gradient([VIOLET, PINK, BLUSH], 0.1 + 0.8 * importance + 0.1 * at[2]),
    };
  });
}

function axonsOf({ nodes, edges }: Network, random: Random): Branch[] {
  return edges.map(([from, to]) => {
    const start = nodes[from] ?? ORIGIN;
    const end = nodes[to] ?? ORIGIN;
    const sway = scale(randomDirection(random), distance(start, end) * 0.22);
    return { from, to, start, end, bend: add(mix(start, end, 0.5), sway) };
  });
}

function dendritesOf(neurons: readonly Neuron[], random: Random): Branch[] {
  return neurons.flatMap(({ at, radius }, node) =>
    Array.from({ length: 5 + Math.round(radius * 80) }, () => {
      const direction = randomDirection(random);
      const reach = radius * (2.2 + 1.6 * random());
      const curl = scale(randomDirection(random), reach * 0.45);
      const stem: Branch = {
        from: node,
        to: node,
        start: at,
        bend: add(at, scale(direction, reach * 0.6)),
        end: add(add(at, scale(direction, reach)), curl),
      };
      const fork = pointOn(stem, 0.55);
      const twig = add(fork, scale(normalize(subtract(scale(direction, 1.4), normalize(curl))), reach * 0.5));
      return [stem, { from: node, to: node, start: fork, bend: mix(fork, twig, 0.5), end: twig }];
    }).flat(),
  );
}

function somas(neurons: readonly Neuron[]): Painter {
  const pick = weightedPicker(neurons.map(({ radius }) => radius ** 1.7));
  return (draw, random) => {
    const { index, fraction } = pick(draw);
    const { at, radius, color } = neurons[index] as Neuron;
    const core = fraction < 0.04;
    const reach = core ? 0.35 * random() : 0.35 + 0.75 * Math.sqrt(random());
    return {
      at: add(at, scale(randomDirection(random), radius * reach)),
      color: core ? GLOW : blend(color, BLUSH, 0.25 * random()),
      brightness: core ? 0.35 : 0.1 + 0.16 * random(),
      size: core ? 2 : 0.8 + 0.4 * random(),
      group: index,
    };
  };
}

const ALMOST_THERE = 0.999;
const STRANDS = 3;
const SHEATH = 0.085;

/** Three strands wound around each other, with the gaps in the sheath that real axons have. */
function axons(branches: readonly Branch[], neurons: readonly Neuron[]): Painter {
  const lengths = branches.map(({ start, end }) => distance(start, end));
  const sides = branches.map(({ start, end }) => {
    const side = perpendicularTo(subtract(end, start));
    return [side, normalize(cross(subtract(end, start), side))] as const;
  });
  const pick = weightedPicker(lengths);
  return (draw, random) => {
    const { index, fraction: along } = pick(draw);
    const branch = branches[index] as Branch;
    const [side, other] = sides[index] ?? [ORIGIN, ORIGIN];
    const walked = along * (lengths[index] ?? 0);
    const flare = 1 + 1.6 * (2 * along - 1) ** 6;
    const angle = (Math.floor(random() * STRANDS) / STRANDS) * Math.PI * 2 + walked * 26;
    const spread = 0.0075 * flare;
    const across = Math.cos(angle) * spread + bell(random) * 0.004;
    const upward = Math.sin(angle) * spread + bell(random) * 0.004;
    const sheathed = Math.sin((walked / SHEATH) * Math.PI) ** 2;
    const pulse = random() < 0.03;
    const from = neurons[branch.from] as Neuron;
    const to = neurons[branch.to] as Neuron;
    return {
      at: add(pointOn(branch, along), add(scale(side, across), scale(other, upward))),
      color: blend(from.color, to.color, along),
      brightness: pulse ? 0.8 : 0.13 + 0.27 * sheathed,
      size: pulse ? 1.5 : 0.7 + 0.35 * sheathed,
      group: neurons.length + index + Math.min(along, ALMOST_THERE),
    };
  };
}

function dendrites(branches: readonly Branch[], neurons: readonly Neuron[]): Painter {
  const pick = weightedPicker(branches.map(({ start, end }) => distance(start, end)));
  return (draw, random) => {
    const { index, fraction } = pick(draw);
    const branch = branches[index] as Branch;
    const along = fraction ** 1.3;
    const thickness = 0.006 * (1 - along) + 0.0015;
    return {
      at: add(pointOn(branch, along), scale(randomDirection(random), thickness)),
      color: (neurons[branch.from] as Neuron).color,
      brightness: 0.6 - 0.35 * along,
      size: 0.85 - 0.35 * along,
      group: branch.from,
    };
  };
}

export type Place =
  | { readonly kind: 'neuron'; readonly node: number }
  | { readonly kind: 'axon'; readonly edge: number; readonly along: number };

/** The shape of a network, and what each particle is part of. */
export interface NetworkMatter {
  readonly shape: Shape;
  /** Null for loose dust. */
  placeOf(particle: number): Place | null;
}

/** While painting, `group` tells the exact place: a neuron, or an axon with the way along it as the fraction. */
export function networkMatter(count: number, random: Random, network: Network): NetworkMatter {
  const neurons = neuronsOf(network);
  const loose = neurons.length + network.edges.length;
  const dust = looseDust([1.49, 1.3, 1.3], [VIOLET, VIOLET, PINK, BLUSH]);
  const shape = compose(
    count,
    random,
    [
      { share: 0.26, paint: somas(neurons) },
      { share: 0.5, paint: axons(axonsOf(network, random), neurons) },
      { share: 0.24, paint: dendrites(dendritesOf(neurons, random), neurons) },
    ],
    (draw, source) => ({ ...dust(draw, source), group: loose }),
  );
  const addresses = Float32Array.from({ length: count }, (_, particle) => shape.positions[particle * 4 + 3]!);

  const placeOf = (particle: number): Place | null => {
    const address = addresses[particle]!;
    if (address >= loose) return null;
    if (address < neurons.length) return { kind: 'neuron', node: address };
    const edge = Math.floor(address) - neurons.length;
    return { kind: 'axon', edge, along: address % 1 };
  };
  const nearestNeuron = (place: Place) =>
    place.kind === 'neuron' ? place.node : network.edges[place.edge]![place.along < 0.5 ? 0 : 1];

  for (let particle = 0; particle < count; particle++) {
    const place = placeOf(particle);
    shape.positions[particle * 4 + 3] = place ? nearestNeuron(place) : LOOSE_GROUP;
  }
  return { shape, placeOf };
}

export const networkShape = (count: number, random: Random, network: Network): Shape =>
  networkMatter(count, random, network).shape;
