import { beforeEach, describe, expect, test } from 'vitest';
import { createNetwork } from '../../domain/community/network.ts';
import { signalFrom } from '../../domain/community/signal.ts';
import { seededRandom } from '../../domain/geometry/random.ts';
import { AFTERGLOW_SECONDS } from '../../domain/matter/broadcast.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import { seenAt } from '../../domain/stage/perspective.ts';
import type { Effect } from '../ports/speaker.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { axonia } from './axonia.ts';
import type { World } from './world.ts';

const COUNT = 2_000;
const network = createNetwork(seededRandom(1));
const REACHED = 'The signal reached all 40 people.';

let swarm: FakeSwarm;
let stage: FakeStage;
let said: string[];
let played: Effect[];
let shown: Shape[];
let frames: number;
let world: World;

const open = async (reducedMotion = false) => {
  swarm = createFakeSwarm(COUNT);
  stage = createFakeStage();
  said = [];
  played = [];
  shown = [];
  frames = 0;
  world = axonia(network, { effect: (effect) => played.push(effect) })({
    swarm,
    stage,
    announcer: { announce: (text) => said.push(text) },
    random: seededRandom(4),
    workshop: createFakeWorkshop(seededRandom(4)),
    reducedMotion,
    reshape: (shape) => shown.push(shape),
    requestFrame: () => frames++,
    giveUp() {},
  });
  await world.shape(COUNT);
  world.enter();
};
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) world.update(1 / 60);
};
const brightest = () => Math.max(0, ...swarm.glow.values());

beforeEach(() => open());

describe('axonia', () => {
  test('is dark and quiet until someone fires', () => {
    run(1);
    expect(brightest()).toBe(0);
    expect(said).toEqual([]);
  });

  test('the signal is heard for as long as it travels', () => {
    expect(played).toEqual([]);
    stage.press(seenAt(network.nodes[0]!));
    expect(played).toEqual([{ kind: 'signal', seconds: signalFrom(network, 0).seconds }]);
  });

  test.each([0, 13, 39])('fires person %i when pressed where they are seen', (person) => {
    stage.press(seenAt(network.nodes[person]!));
    const { seconds } = signalFrom(network, person);
    run(seconds - 0.1);
    expect(said).toEqual([]);
    run(0.2);
    expect(said).toEqual([REACHED]);
  });

  test('fires someone with the button', () => {
    stage.act();
    run(0.1);
    expect(brightest()).toBeGreaterThan(1);
    run(3.1);
    expect(said).toEqual([REACHED]);
  });

  test('is busy during the signal, and dark again afterwards', () => {
    expect(world.isBusy!()).toBe(false);
    stage.act();
    expect(world.isBusy!()).toBe(true);
    run(3 + AFTERGLOW_SECONDS + 0.1);
    expect(world.isBusy!()).toBe(false);
    expect(brightest()).toBe(0);
  });

  test('a new signal takes the place of one on its way', () => {
    stage.act();
    run(0.3);
    stage.act();
    run(3.1);
    expect(said).toEqual([REACHED]);
  });

  test('a signal ends when the world is left', () => {
    stage.act();
    run(0.3);
    world.leave();
    expect(stage.listeners()).toBe(0);
    world.enter();
    run(3.1);
    expect(said).toEqual([]);
  });
});

describe('with reduced motion', () => {
  beforeEach(() => open(true));

  test('everyone lights up at once, then rests', () => {
    stage.act();
    expect(said).toEqual([REACHED]);
    expect(swarm.glow.size).toBeGreaterThan(40);
    run(3);
    expect(swarm.glow.size).toBe(0);
    const asked = frames;
    run(1);
    expect(frames).toBe(asked);
  });
});
