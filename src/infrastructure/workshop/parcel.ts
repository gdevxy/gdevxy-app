import type { NetworkMatter, Place } from '../../domain/matter/network.ts';
import type { Shape } from '../../domain/matter/shape.ts';

const NOWHERE = -1;

/** Matter as plain data, whose memory can be handed from one thread to another. */
export interface Parcel {
  readonly shape: Shape;
  /** For a network, two numbers per particle: its neuron and -1, or its axon and the way along it. */
  readonly places?: Float32Array;
}

export function pack(matter: Shape | NetworkMatter): Parcel {
  if (!('placeOf' in matter)) return { shape: matter };
  const { shape, placeOf } = matter;
  const places = new Float32Array(shape.positions.length / 2).fill(NOWHERE);
  for (let particle = 0; particle * 2 < places.length; particle++) {
    const place = placeOf(particle);
    if (!place) continue;
    places[particle * 2] = place.kind === 'neuron' ? place.node : place.edge;
    if (place.kind === 'axon') places[particle * 2 + 1] = place.along;
  }
  return { shape, places };
}

export function unpack({ shape, places }: Parcel): Shape | NetworkMatter {
  if (!places) return shape;
  const placeOf = (particle: number): Place | null => {
    const [part, along] = [places[particle * 2]!, places[particle * 2 + 1]!];
    if (part === NOWHERE) return null;
    return along === NOWHERE ? { kind: 'neuron', node: part } : { kind: 'axon', edge: part, along };
  };
  return { shape, placeOf };
}

export const memoryOf = ({ shape, places }: Parcel): ArrayBuffer[] =>
  [shape.positions, shape.colors, ...(places ? [places] : [])].map(({ buffer }) => buffer as ArrayBuffer);
