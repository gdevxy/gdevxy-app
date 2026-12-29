import { expect, test } from 'vitest';
import type { Shape } from '../../domain/matter/shape.ts';
import { createMatterTextures } from './matter-textures.ts';

const shape = (): Shape => ({ positions: new Float32Array(16), colors: new Float32Array(16) });

function uploadsDuring(matter: ReturnType<typeof createMatterTextures>, change: () => void): number {
  const bound = () =>
    [matter.fromPositions, matter.fromColors, matter.toPositions, matter.toColors].map(({ value }) => value);
  const before = new Map(bound().map((texture) => [texture, texture.version]));
  change();
  return [...new Set(bound())].reduce(
    (sum, texture) => sum + texture.version - (before.get(texture) ?? texture.version),
    0,
  );
}

test('shows the given shapes', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, network);
  expect(matter.fromPositions.value.image.data).toBe(card.positions);
  expect(matter.toColors.value.image.data).toBe(network.colors);
});

test('uploads nothing when the shapes stay the same', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, network);
  expect(uploadsDuring(matter, () => matter.setShapes(card, network))).toBe(0);
});

test('a shape that only changed its colors uploads only those', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, network);
  const repainted = { positions: network.positions, colors: new Float32Array(16) };
  expect(uploadsDuring(matter, () => matter.setShapes(card, repainted))).toBe(1);
  expect(matter.toColors.value.image.data).toBe(repainted.colors);
  expect(uploadsDuring(matter, () => matter.setShapes(repainted, card))).toBe(0);
});

test('scrolling on to the next pair uploads only the new shape', () => {
  const matter = createMatterTextures(2);
  const [card, network, die] = [shape(), shape(), shape()];
  matter.setShapes(card, network);
  expect(uploadsDuring(matter, () => matter.setShapes(network, die))).toBe(2);
  expect(matter.fromPositions.value.image.data).toBe(network.positions);
  expect(matter.toPositions.value.image.data).toBe(die.positions);
  expect(uploadsDuring(matter, () => matter.setShapes(card, network))).toBe(2);
});

test('one shape can be both ends, before and after a morph', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, card);
  matter.setShapes(card, network);
  expect(matter.fromPositions.value.image.data).toBe(card.positions);
  expect(matter.toPositions.value.image.data).toBe(network.positions);
  matter.setShapes(network, network);
  expect(matter.fromPositions.value.image.data).toBe(network.positions);
  expect(matter.toPositions.value.image.data).toBe(network.positions);
});

test('resting on one shape keeps its neighbor on the GPU', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, network);
  const neighbor = matter.toPositions.value;
  const uploaded = neighbor.version;
  expect(uploadsDuring(matter, () => matter.setShapes(card, card))).toBe(0);
  matter.setShapes(card, network);
  expect(matter.toPositions.value).toBe(neighbor);
  expect(neighbor.version).toBe(uploaded);
});

test('releases every texture, also while resting on one shape', () => {
  const matter = createMatterTextures(2);
  const [card, network] = [shape(), shape()];
  matter.setShapes(card, network);
  const textures = [matter.fromPositions, matter.fromColors, matter.toPositions, matter.toColors].map(
    ({ value }) => value,
  );
  const released = new Set<unknown>();
  textures.forEach((texture) => texture.addEventListener('dispose', () => released.add(texture)));
  matter.setShapes(card, card);
  matter.dispose();
  expect(released.size).toBe(4);
});

test('refuses a shape or mask for another number of particles', () => {
  const matter = createMatterTextures(3);
  expect(() => matter.setShapes(shape(), shape())).toThrow(RangeError);
  expect(() => matter.setRelease(new Uint8Array(4))).toThrow(RangeError);
});
