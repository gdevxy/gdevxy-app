import { expect, test } from 'vitest';
import { createNetwork } from '../../domain/community/network.ts';
import { seededRandom } from '../../domain/geometry/random.ts';
import { groundShape } from '../../domain/matter/ground.ts';
import { networkMatter, type NetworkMatter } from '../../domain/matter/network.ts';
import { memoryOf, pack, unpack } from './parcel.ts';

const COUNT = 2_000;
const send = (matter: Parameters<typeof pack>[0]) => {
  const parcel = pack(matter);
  return unpack(structuredClone(parcel, { transfer: memoryOf(parcel) }));
};

test('a shape arrives as it was, and its memory is handed over', () => {
  const shape = groundShape(COUNT, seededRandom(2));
  const original = structuredClone(shape);
  expect(send(shape)).toEqual(original);
  expect(shape.positions).toHaveLength(0);
});

test('a network arrives with the place of every particle', () => {
  const network = createNetwork(seededRandom(1));
  const matter = networkMatter(COUNT, seededRandom(2), network);
  const particles = Array.from({ length: COUNT }, (_, particle) => particle);
  const places = particles.map(matter.placeOf);
  const arrived = send(matter) as NetworkMatter;
  expect(particles.map(arrived.placeOf)).toEqual(places);
  expect(new Set(places.map((place) => place?.kind))).toEqual(new Set(['neuron', 'axon', undefined]));
});
