import { beforeEach, describe, expect, test } from 'vitest';
import { KNOCKS, THROW_SECONDS } from '../../domain/dice/throw.ts';
import { seededRandom } from '../../domain/geometry/random.ts';
import type { Item } from '../../domain/loot/item.ts';
import { restingRotation } from '../../domain/matter/die.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { Effect } from '../ports/speaker.ts';
import { createFakeLootView, type FakeLootView } from '../testing/fake-loot-view.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { gemumasuta } from './gemumasuta.ts';
import type { World } from './world.ts';

const COUNT = 1_000;
const treasure: Item = { name: 'A page', type: 'Screen', properties: ['+1'], requirement: 'None' };

let swarm: FakeSwarm;
let stage: FakeStage;
let loot: FakeLootView;
let said: string[];
let played: Effect[];
let shown: Shape[];
let rolls: number;
let plain: Shape;
let world: World;

const open = async (result: number, reducedMotion = false) => {
  swarm = createFakeSwarm(COUNT);
  stage = createFakeStage();
  loot = createFakeLootView();
  said = [];
  played = [];
  shown = [];
  rolls = 0;
  const rollDie = () => {
    rolls++;
    return result;
  };
  world = gemumasuta({
    sounds: { effect: (effect) => played.push(effect) },
    digits: async () => [],
    rollDie,
    treasure,
    loot,
  })({
    swarm,
    stage,
    announcer: { announce: (text) => said.push(text) },
    random: seededRandom(4),
    workshop: createFakeWorkshop(seededRandom(4)),
    reducedMotion,
    reshape: (shape) => shown.push(shape),
    requestFrame() {},
    giveUp() {},
  });
  plain = await world.shape(COUNT);
  world.enter();
};
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) world.update(1 / 60);
};

describe('the sound of a throw', () => {
  test('is every knock on the table, once per throw', async () => {
    await open(14);
    stage.press([0, 0, 0]);
    stage.press([0, 0, 0]);
    expect(played).toEqual([{ kind: 'knocks', knocks: KNOCKS }]);
  });

  test('is a single knock at once with reduced motion', async () => {
    await open(14, true);
    stage.press([0, 0, 0]);
    expect(played).toEqual([{ kind: 'knocks', knocks: [{ seconds: 0, force: expect.any(Number) }] }]);
  });
});

describe('a throw of 14', () => {
  beforeEach(() => open(14));

  test('lands on 14, then lights the face and says so', () => {
    stage.press([0, 0, 0]);
    run(THROW_SECONDS + 0.05);
    expect(swarm.rotation).toEqual(restingRotation(14));
    expect(swarm.glow.size).toBe(0);
    expect(said).toEqual([]);
    run(0.5);
    expect(swarm.glow.get(13)).toBeGreaterThan(0.5);
    expect(said).toEqual(['You rolled 14.']);
    run(3);
    expect(loot.shown).toBeNull();
    expect(swarm.release).toBeNull();
  });

  test('shakes loose some dust as it lands', () => {
    stage.act();
    run(0.5);
    expect(swarm.bursts).toEqual([]);
    run(THROW_SECONDS);
    expect(swarm.bursts).toHaveLength(1);
    expect(swarm.bursts[0]!.strength).toBeLessThan(0.3);
  });

  test('cannot be thrown while it rolls, and can be thrown again afterwards', () => {
    stage.act();
    stage.act();
    stage.press([0, 0, 0]);
    run(2.5);
    expect(rolls).toBe(1);
    expect(said).toHaveLength(1);
    stage.act();
    expect(swarm.glow.size).toBe(0);
    run(2.5);
    expect(said).toHaveLength(2);
  });

  test('says its result early when the world is left, and nothing more afterwards', () => {
    stage.act();
    run(0.5);
    world.leave();
    expect(said).toEqual(['You rolled 14.']);
    expect(stage.listeners()).toBe(0);
    world.enter();
    run(3);
    world.leave();
    expect(said).toHaveLength(1);
    world.enter();
    stage.act();
    expect(rolls).toBe(2);
  });

  test('keeps the world busy until the result has been read', () => {
    expect(world.isBusy!()).toBe(false);
    stage.act();
    expect(world.isBusy!()).toBe(true);
    run(3);
    expect(world.isBusy!()).toBe(true);
    run(3);
    expect(world.isBusy!()).toBe(false);
  });
});

describe('a throw of 1', () => {
  beforeEach(() => open(1));

  test('drops everything for 1.2 seconds', () => {
    stage.act();
    run(THROW_SECONDS);
    expect(swarm.release).toBeNull();
    run(1);
    expect(said).toEqual(['You rolled 1. It happens to the best.']);
    expect(swarm.release).toHaveLength(COUNT);
    expect(swarm.release!.every((released) => released === 1)).toBe(true);
    stage.act();
    expect(rolls).toBe(1);
    run(1.5);
    expect(swarm.release).toBeNull();
    stage.act();
    expect(rolls).toBe(2);
  });
});

describe('a throw of 20', () => {
  beforeEach(async () => {
    await open(20);
    stage.act();
    run(3.5);
  });

  test('raises a beam and drops an item', () => {
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^You rolled 20\./);
    expect(said[0]).toContain('A page');
    expect(loot.shown).toBe(treasure);
    expect(shown).toHaveLength(1);
    expect(shown[0]).not.toBe(plain);
  });

  test('the visitor can dismiss the item, which keeps the world busy until then', () => {
    run(10);
    expect(world.isBusy!()).toBe(true);
    loot.dismiss();
    expect(world.isBusy!()).toBe(false);
    expect(loot.shown).toBeNull();
    expect(shown.at(-1)).toBe(plain);
  });

  test('the next throw and leaving take the item away', () => {
    stage.act();
    expect(loot.shown).toBeNull();
    expect(shown.at(-1)).toBe(plain);
    run(3.5);
    expect(loot.shown).toBe(treasure);
    world.leave();
    expect(loot.shown).toBeNull();
    expect(shown.at(-1)).toBe(plain);
  });
});

describe('with reduced motion', () => {
  test('the die turns at once', async () => {
    await open(14, true);
    stage.act();
    expect(swarm.rotation).toEqual(restingRotation(14));
    expect(swarm.glow.get(13)).toBeGreaterThan(0);
    expect(said).toEqual(['You rolled 14.']);
  });

  test('a 1 falls nowhere, and a 20 still drops its item', async () => {
    await open(1, true);
    stage.act();
    expect(swarm.release).toBeNull();
    expect(said).toHaveLength(1);
    await open(20, true);
    stage.act();
    expect(loot.shown).toBe(treasure);
  });
});
