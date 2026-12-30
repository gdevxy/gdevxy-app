import { beforeEach, describe, expect, test } from 'vitest';
import { seededRandom } from '../../domain/geometry/random.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { Drag } from '../ports/stage-view.ts';
import type { Effect } from '../ports/speaker.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { dustythready } from './dustythready.ts';
import type { World } from './world.ts';

const COUNT = 10_000;
const across: Drag = { start: [0, 1, 0], end: [0, -1, 0] };
const beside: Drag = { start: [-0.2, 1.3, 0], end: [0.2, 1.3, 0] };

let swarm: FakeSwarm;
let stage: FakeStage;
let said: string[];
let played: Effect[];
let lines: string[];
let frames: number;
let shown: Shape;
let world: World;

const open = async (reducedMotion = false) => {
  swarm = createFakeSwarm(COUNT);
  stage = createFakeStage();
  said = [];
  played = [];
  lines = [];
  frames = 0;
  world = dustythready(
    {
      draw: () => lines.push('draw'),
      cut: () => lines.push('cut'),
      clear: () => lines.push('clear'),
    },
    { effect: (effect) => played.push(effect) },
  )({
    swarm,
    stage,
    announcer: { announce: (text) => said.push(text) },
    random: seededRandom(5),
    workshop: createFakeWorkshop(seededRandom(5)),
    reducedMotion,
    reshape: (shape) => {
      shown = shape;
    },
    requestFrame: () => frames++,
    giveUp() {},
  });
  shown = await world.shape(COUNT);
  world.enter();
  world.update(0);
};
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) world.update(1 / 60);
};
const falling = () => swarm.release?.reduce((sum, value) => sum + value, 0) ?? 0;
const brightest = () => Math.max(0, ...swarm.glow.values());

const placeOf = ({ positions }: Shape, particle: number) => positions.slice(particle * 4, particle * 4 + 3);

beforeEach(() => open());

describe('dustythready', () => {
  test('its cloth waves', () => {
    expect(swarm.wave).toBeGreaterThan(0);
  });

  test('a drag draws a line, and the cut comes when it ends', () => {
    stage.drag(across);
    expect(lines).toEqual(['draw']);
    expect(said).toEqual([]);
    stage.drop(across);
    expect(lines).toEqual(['draw', 'cut']);
    expect(said).toEqual(['Cut. The cloth falls to dust and weaves itself back.']);
  });

  test('the seam lights at once, and the cloth holds for a moment before it falls', () => {
    stage.drop(across);
    expect(brightest()).toBeGreaterThan(1);
    run(0.05);
    expect(falling()).toBe(0);
    run(0.25);
    expect(falling()).toBeGreaterThan(COUNT * 0.3);
  });

  test('the dust weaves itself back 2.5 seconds later, thread by thread', () => {
    stage.drop(across);
    run(0.4);
    const all = falling();
    run(2);
    expect(falling()).toBe(all);
    run(0.9);
    expect(falling()).toBeGreaterThan(0);
    expect(falling()).toBeLessThan(all);
    run(2);
    expect(swarm.release).toBeNull();
    expect(swarm.glow.size).toBe(0);
  });

  test.each([
    ['on the cloth', [0, 0, 0]],
    ['beside the cloth', [-1.45, 1.4, 0]],
  ] as const)('a press %s cuts it, with a sound', (_, point) => {
    stage.press(point);
    expect(said).toHaveLength(1);
    expect(played).toEqual([{ kind: 'cut' }]);
  });

  test('a drag beside the cloth cuts nothing', () => {
    stage.drag(beside);
    stage.drop(beside);
    expect(lines).toEqual(['draw', 'clear']);
    expect(said).toEqual([]);
    run(1);
    expect(swarm.release).toBeNull();
  });

  test('its button always cuts, also when most of the cloth is gone', () => {
    for (let i = 0; i < 12; i++) {
      stage.act();
      run(0.3);
      expect(falling()).toBeGreaterThan(0);
    }
    expect(said).toHaveLength(12);
  });

  test('a second cut takes more away', () => {
    stage.drop({ start: [0.6, 1, 0], end: [0.6, -1, 0] });
    run(0.3);
    const first = falling();
    stage.drop({ start: [-0.6, 1, 0], end: [-0.6, -1, 0] });
    expect(falling()).toBe(first);
    run(0.3);
    expect(falling()).toBeGreaterThan(first);
  });

  test('is busy until the cloth is whole again', () => {
    expect(world.isBusy!()).toBe(false);
    stage.drop(across);
    run(3);
    expect(world.isBusy!()).toBe(true);
    run(1.5);
    expect(world.isBusy!()).toBe(false);
  });

  test('is whole and quiet again when the visitor comes back', () => {
    stage.drop(across);
    run(0.5);
    world.leave();
    expect(stage.listeners()).toBe(0);
    expect(lines.at(-1)).toBe('clear');
    swarm.setRelease(null);
    world.enter();
    run(0.5);
    expect(swarm.release).toBeNull();
  });
});

describe('with reduced motion', () => {
  beforeEach(() => open(true));

  test('the cut part glows and nothing moves, then it rests', () => {
    const before = swarm.rotation;
    expect(swarm.wave).toBe(0);
    stage.act();
    run(0.5);
    expect(brightest()).toBeGreaterThan(0);
    expect(swarm.release).toBeNull();
    expect(swarm.bursts).toEqual([]);
    expect(swarm.rotation).toEqual(before);
    run(4);
    expect(swarm.glow.size).toBe(0);
    const asked = frames;
    run(1);
    expect(frames).toBe(asked);
  });
});

test('the shape shown after a cut has the matter where it was', () => {
  const whole = shown;
  stage.drop(across);
  expect(shown).not.toBe(whole);
  expect(placeOf(shown, 17)).toEqual(placeOf(whole, 17));
});
