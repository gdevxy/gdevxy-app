import { beforeEach, describe, expect, test } from 'vitest';
import { createFakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { drop } from './drop.ts';
import type { World } from './world.ts';

const LINKS = 7;

let swarm: FakeSwarm;
let landed: number[];
let reached: number;
let world: World;
let frames: number;
let heard: number;

const open = (reducedMotion = false) => {
  swarm = createFakeSwarm();
  landed = [];
  reached = LINKS;
  frames = 0;
  heard = 0;
  world = drop({
    fallenLoot: {
      count: LINKS,
      isReached: (index) => index < reached,
      land: (index) => landed.push(index),
    },
    sounds: { lootDrop: () => heard++ },
  })({
    swarm,
    stage: createFakeStage(),
    announcer: { announce() {} },
    random: () => 0.5,
    workshop: createFakeWorkshop(() => 0.5),
    reducedMotion,
    reshape() {},
    requestFrame: () => frames++,
    giveUp() {},
  });
  world.enter();
};
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) world.update(1 / 60);
};
const lit = () => [...swarm.glow.keys()].toSorted((a, b) => a - b);

beforeEach(() => open());

describe('the drop', () => {
  test('links land one after another, in document order, each lighting its glint', () => {
    run(0.95);
    expect(landed.length).toBeGreaterThan(0);
    expect(landed.length).toBeLessThan(LINKS);
    expect(lit()).toEqual(landed.map((index) => index + 1));
    run(3);
    expect(landed).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(lit()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  test('is heard as the first link lands, not with every link', () => {
    reached = 0;
    run(2);
    expect(heard).toBe(0);
    reached = LINKS;
    run(4);
    expect(landed).toHaveLength(LINKS);
    expect(heard).toBe(1);
  });

  test('a glint flares when its link lands, and then keeps a calm light', () => {
    run(0.75);
    const flare = swarm.glow.get(1)!;
    run(5);
    expect(swarm.glow.get(1)).toBeLessThan(flare);
    expect(swarm.glow.get(1)).toBeGreaterThan(0);
  });

  test('a link waits until the visitor has scrolled to it', () => {
    reached = 3;
    run(4);
    expect(landed).toEqual([0, 1, 2]);
    reached = LINKS;
    run(2);
    expect(landed).toHaveLength(LINKS);
  });

  test('the links land again on the next visit', () => {
    run(4);
    world.leave();
    world.enter();
    run(4);
    expect(landed).toHaveLength(2 * LINKS);
  });
});

test('with reduced motion no link moves, and all glints are lit', () => {
  open(true);
  world.update(0);
  expect(landed).toEqual([]);
  expect(lit()).toEqual([1, 2, 3, 4, 5, 6, 7]);
});
