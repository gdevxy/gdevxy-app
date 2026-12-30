import { beforeEach, describe, expect, test } from 'vitest';
import { rotate } from '../../domain/geometry/vector-math.ts';
import type { Vec3 } from '../../domain/geometry/vector.ts';
import { createFakeSpeaker, type FakeSpeaker } from '../testing/fake-speaker.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { card } from './card.ts';
import type { World } from './world.ts';

const cardFace = { width: 1, height: 1, alpha: new Uint8Array([255]) };

let swarm: FakeSwarm;
let stage: FakeStage;
let speaker: FakeSpeaker;
let clock: number;
let said: [text: string, audience?: string][];
let frames: number;
let world: World;

const open = (reducedMotion = false) => {
  swarm = createFakeSwarm();
  stage = createFakeStage();
  speaker = createFakeSpeaker();
  clock = 0;
  said = [];
  frames = 0;
  world = card({ cardFace, sounds: { bell: speaker.ring }, seconds: () => clock })({
    swarm,
    stage,
    announcer: { announce: (text, audience) => said.push([text, audience]) },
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
const facing = (): Vec3 => rotate(swarm.rotation, [0, 0, 1]);
const degreesBetween = (a: Vec3, b: Vec3) =>
  (Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])) * 180) / Math.PI;

beforeEach(() => open());

describe('the card', () => {
  test('turns towards the pointer, by 12 degrees at most', () => {
    stage.move([0, 0, 0]);
    run(6);
    const straight = facing();
    stage.move([50, 0, 0]);
    run(6);
    expect(facing()[0]).toBeGreaterThan(straight[0]);
    expect(degreesBetween(facing(), straight)).toBeGreaterThan(8);
    expect(degreesBetween(facing(), straight)).toBeLessThanOrEqual(12.01);
  });

  test('moves gently on its own', () => {
    run(5);
    const before = facing();
    run(1);
    expect(degreesBetween(facing(), before)).toBeGreaterThan(0.1);
    expect(degreesBetween(facing(), before)).toBeLessThan(12);
  });

  test('bursts where it is pressed', () => {
    stage.press([0.5, 0.2, 0]);
    expect(swarm.bursts).toEqual([{ origin: [0.5, 0.2, 0], strength: 1 }]);
    expect(said).toHaveLength(1);
  });

  test('tells of a burst only to those who cannot see it', () => {
    stage.press([0.5, 0.2, 0]);
    expect(said).toEqual([['The card bursts and comes back together.', 'screen-readers']]);
  });

  test('bursts with its button', () => {
    stage.act();
    expect(swarm.bursts).toHaveLength(1);
    expect(said).toHaveLength(1);
  });

  test('rings with every burst, higher when tapped faster', () => {
    clock = 10;
    stage.act();
    clock = 10.25;
    stage.press([0, 0, 0]);
    clock = 15;
    stage.act();
    expect(speaker.rung.map(Math.round)).toEqual([196, 784, 196]);
  });

  test('is silent once left', () => {
    world.leave();
    stage.act();
    expect(speaker.rung).toEqual([]);
  });

  test('stops listening when left', () => {
    world.leave();
    expect(stage.listeners()).toBe(0);
  });
});

describe('with reduced motion', () => {
  beforeEach(() => open(true));

  test('stays where it is', () => {
    world.update(0);
    const before = swarm.rotation;
    stage.move([1, 1, 0]);
    run(2);
    expect(swarm.rotation).toEqual(before);
  });

  test('rings all the same', () => {
    stage.act();
    expect(speaker.rung).toHaveLength(1);
  });

  test('lights up instead of bursting, then rests', () => {
    stage.act();
    expect(swarm.bursts).toEqual([]);
    expect(swarm.glow.get(0)).toBeGreaterThan(0);
    run(2);
    expect(swarm.glow.size).toBe(0);
    const asked = frames;
    run(1);
    expect(frames).toBe(asked);
  });
});
