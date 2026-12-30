import { describe, expect, test } from 'vitest';
import { createNetwork } from '../community/network.ts';
import { type Random, seededRandom } from '../geometry/random.ts';
import { cardShape } from './card.ts';
import { clothShape } from './cloth.ts';
import { dieShape } from './die.ts';
import { groundShape } from './ground.ts';
import { microphoneShape } from './microphone.ts';
import { networkShape } from './network.ts';
import { LOOSE_GROUP, type Bitmap, type Shape } from './shape.ts';
import { litCells, showBars, terminalShape, type Pane, type TerminalBars } from './terminal.ts';

const inkedLeftHalf: Bitmap = {
  width: 85,
  height: 55,
  alpha: Uint8Array.from({ length: 85 * 55 }, (_, pixel) => (pixel % 85 < 42 ? 255 : 0)),
};
const blank: Bitmap = { width: 85, height: 55, alpha: new Uint8Array(85 * 55) };
const network = createNetwork(seededRandom(1));
const halfFull: TerminalBars = { particles: 0.5, frame: 0.5, scroll: 0.5 };
const widePane: Pane = { width: 2.6, height: 1.2, titleHeight: 0.2, barsHeight: 0.35 };
const tallPane: Pane = { width: 2.1, height: 2.6, titleHeight: 0.24, barsHeight: 0.5 };

const shapes: [string, (count: number, random: Random) => Shape][] = [
  ['card', (count, random) => cardShape(count, random, inkedLeftHalf)],
  ['blank card', (count, random) => cardShape(count, random, blank)],
  ['network', (count, random) => networkShape(count, random, network)],
  [
    'die',
    (count, random) =>
      dieShape(
        count,
        random,
        Array.from({ length: 20 }, () => inkedLeftHalf),
      ),
  ],
  ['blank die', (count, random) => dieShape(count, random, [])],
  ['terminal', (count, random) => showBars(terminalShape(count, random, widePane), widePane, halfFull)],
  ['tall terminal', (count, random) => terminalShape(count, random, tallPane)],
  ['cloth', clothShape],
  ['microphone', microphoneShape],
  ['ground', groundShape],
];

const channel = (floats: Float32Array, offset: number) => floats.filter((_, i) => i % 4 === offset);
const sameFloats = (a: Float32Array, b: Float32Array) =>
  a.length === b.length && a.every((n, i) => n === b[i]);
const groupsOf = (shape: Shape) => channel(shape.positions, 3);
const spanOf = (shape: Shape, axis: number) => {
  const groups = groupsOf(shape);
  const held = channel(shape.positions, axis).filter((_, i) => groups[i] !== LOOSE_GROUP);
  return held.reduce((max, n) => Math.max(max, n), -9) - held.reduce((min, n) => Math.min(min, n), 9);
};

describe.each(shapes)('%s', (_, build) => {
  describe.each([1_000, 100_000])('with %i particles', (count) => {
    const shape = build(count, seededRandom(11));

    test('has 4 floats per particle, all finite', () => {
      expect(shape.positions).toHaveLength(count * 4);
      expect(shape.colors).toHaveLength(count * 4);
      expect(shape.positions.every(Number.isFinite)).toBe(true);
      expect(shape.colors.every(Number.isFinite)).toBe(true);
    });

    test('fits the stage', () => {
      expect(shape.positions.every((n, i) => i % 4 === 3 || Math.abs(n) <= 1.5)).toBe(true);
    });

    test('groups are whole numbers from 0 to 63', () => {
      expect(groupsOf(shape).every((group) => Number.isInteger(group) && group >= 0 && group <= 63)).toBe(
        true,
      );
    });

    test('colors are displayable and every particle has a size', () => {
      expect(shape.colors.every((n, i) => (i % 4 === 3 ? n > 0 && n <= 4 : n >= 0 && n <= 1))).toBe(true);
    });

    test('about 6 percent is loose dust', () => {
      const loose = groupsOf(shape).filter((group) => group === LOOSE_GROUP).length;
      expect(loose / count).toBeCloseTo(0.06, 2);
    });

    test('same seed gives the same shape', () => {
      const again = build(count, seededRandom(11));
      expect(sameFloats(again.positions, shape.positions)).toBe(true);
      expect(sameFloats(again.colors, shape.colors)).toBe(true);
    });
  });

  test('100,000 particles take under 150 ms', () => {
    const durations = Array.from({ length: 5 }, () => {
      const start = performance.now();
      build(100_000, seededRandom(1));
      return performance.now() - start;
    });
    expect(Math.min(...durations)).toBeLessThan(150);
  });
});

test('no particles make an empty shape', () => {
  shapes.forEach(([, build]) => expect(build(0, seededRandom(1)).positions).toHaveLength(0));
});

test('the card is 85 by 55', () => {
  const card = cardShape(100_000, seededRandom(1), blank);
  expect(spanOf(card, 0) / spanOf(card, 1)).toBeCloseTo(85 / 55, 1);
});

const leftHalf = (shape: Shape) => {
  const groups = groupsOf(shape);
  return channel(shape.positions, 0).filter((x, i) => x < 0 && groups[i] !== LOOSE_GROUP).length;
};

test('the face of the card is printed where the bitmap has ink', () => {
  const printed = leftHalf(cardShape(20_000, seededRandom(1), inkedLeftHalf));
  const unprinted = leftHalf(cardShape(20_000, seededRandom(1), blank));
  expect(printed).toBeGreaterThan(unprinted + 3_000);
});

test('network particles carry a node near them, and every node has some', () => {
  const shape = networkShape(100_000, seededRandom(1), network);
  const held = new Set(groupsOf(shape).filter((group) => group !== LOOSE_GROUP));
  expect([...held].toSorted((a, b) => a - b)).toEqual(network.nodes.map((_, node) => node));
});

test('every face of the die has particles', () => {
  const shape = dieShape(10_000, seededRandom(1), []);
  expect(new Set(groupsOf(shape)).size).toBe(21);
});

describe('terminal', () => {
  const terminal = terminalShape(20_000, seededRandom(1), widePane);
  const litParticles = (bars: TerminalBars) =>
    channel(showBars(terminal, widePane, bars).colors, 0).filter((red) => red > 0.25).length;

  test.each(['particles', 'frame', 'scroll'] as const)('a fuller %s bar has more lit particles', (bar) => {
    const levels = [0, 0.25, 0.5, 0.75, 1].map((level) => litParticles({ ...halfFull, [bar]: level }));
    levels.slice(1).forEach((lit, i) => expect(lit).toBeGreaterThan((levels[i] ?? 0) + 100));
  });

  test('bars stay between empty and full', () => {
    const outside = { particles: 7, frame: -1, scroll: Number.NaN };
    expect(litParticles(outside)).toBe(litParticles({ particles: 1, frame: 0, scroll: 0 }));
  });

  test('bars move no particle when they change, and leave the given shape as it was', () => {
    const colors = terminal.colors.slice();
    const shown = showBars(terminal, widePane, halfFull);
    expect(shown.positions).toBe(terminal.positions);
    expect(shown.colors).not.toBe(terminal.colors);
    expect(sameFloats(terminal.colors, colors)).toBe(true);
  });

  test('a bar lights whole cells, and any amount above nothing lights one', () => {
    expect(litCells({ particles: 0, frame: 0.001, scroll: 1 })).toEqual({
      particles: 0,
      frame: 1,
      scroll: 32,
    });
  });

  test.each([
    ['wide', widePane],
    ['tall', tallPane],
  ])('fills its %s pane, and leaves the screen between title and bars free', (_, pane) => {
    const shape = terminalShape(50_000, seededRandom(1), pane);
    expect(spanOf(shape, 0)).toBeCloseTo(pane.width, 1);
    expect(spanOf(shape, 1)).toBeCloseTo(pane.height, 1);
    const top = pane.height / 2 - pane.titleHeight;
    const bottom = pane.barsHeight - pane.height / 2;
    const [x, y, groups] = [channel(shape.positions, 0), channel(shape.positions, 1), groupsOf(shape)];
    const isInside = (i: number) =>
      groups[i] !== LOOSE_GROUP &&
      Math.abs(x[i]!) < pane.width / 2 - 0.02 &&
      y[i]! < top - 0.02 &&
      y[i]! > bottom + 0.02;
    const bright = channel(shape.colors, 0).filter((red, i) => isInside(i) && red > 0.15);
    expect(bright).toHaveLength(0);
  });
});

test('the cloth is wider than it is tall, and balanced around its middle', () => {
  const cloth = clothShape(100_000, seededRandom(1));
  expect(spanOf(cloth, 0)).toBeGreaterThan(1.5 * spanOf(cloth, 1));
  const left = channel(cloth.positions, 0).filter((x) => x < 0).length;
  expect(left / 100_000).toBeCloseTo(0.5, 1);
});

test('the ground is wide and deep, and lies below the middle of the stage', () => {
  const ground = groundShape(100_000, seededRandom(1));
  expect(spanOf(ground, 0)).toBeGreaterThan(2.5);
  expect(spanOf(ground, 2)).toBeGreaterThan(2.5);
  const heights = channel(ground.positions, 1);
  expect(heights.filter((y) => y < 0).length / heights.length).toBeGreaterThan(0.9);
});

test('the ground has a glint for each thing that drops: gold accounts, purple sites and blue installations', () => {
  const { positions, colors } = groundShape(100_000, seededRandom(1));
  const groups = channel(positions, 3);
  const kindOf = (group: number) => {
    const [red = 0, green = 0, blue = 0] = [0, 1, 2].map((offset) =>
      channel(colors, offset).reduce(
        (sum, value, particle) => sum + (groups[particle] === group ? value : 0),
        0,
      ),
    );
    if (red > blue) return 'gold';
    return red > green ? 'purple' : 'blue';
  };
  expect([1, 2, 3, 4, 5, 6, 7, 8].map(kindOf)).toEqual([
    'gold',
    'gold',
    'gold',
    'gold',
    'purple',
    'purple',
    'blue',
    'blue',
  ]);
});
