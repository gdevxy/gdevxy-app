import { beforeEach, describe, expect, test } from 'vitest';
import { seededRandom } from '../../domain/geometry/random.ts';
import { WAVE_COUNT, waveGroup } from '../../domain/matter/microphone.ts';
import type { Effect } from '../ports/speaker.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { talks } from './talks.ts';
import type { World } from './world.ts';

const COUNT = 1_000;

let swarm: FakeSwarm;
let stage: FakeStage;
let said: string[];
let played: Effect[];
let frames: number;
let world: World;

const open = async (reducedMotion = false) => {
  swarm = createFakeSwarm(COUNT);
  stage = createFakeStage();
  said = [];
  played = [];
  frames = 0;
  world = talks({ effect: (effect) => played.push(effect) })({
    swarm,
    stage,
    announcer: { announce: (text) => said.push(text) },
    random: seededRandom(4),
    workshop: createFakeWorkshop(seededRandom(4)),
    reducedMotion,
    reshape() {},
    requestFrame: () => frames++,
    giveUp() {},
  });
  await world.shape(COUNT);
  world.enter();
};
const run = (seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) world.update(1 / 60);
};
const glowOf = (wave: number) => swarm.glow.get(waveGroup(wave)) ?? 0;
const brightest = () => Math.max(0, ...swarm.glow.values());

beforeEach(() => open());

test('is dark and silent until the microphone is tapped', () => {
  run(1);
  expect(brightest()).toBe(0);
  expect(played).toEqual([]);
  expect(world.isBusy?.()).toBe(false);
});

test.each([
  ['a press', () => stage.press([0, 0, 0])],
  ['the button', () => stage.act()],
])('%s taps it, which is heard and told', (_, tap) => {
  tap();
  expect(played).toEqual([{ kind: 'taps', at: [0, 0.38] }]);
  expect(said).toEqual(['The microphone is on.']);
});

test('the light runs outwards, then the waves rest', () => {
  stage.press([0, 0, 0]);
  expect(glowOf(0)).toBeGreaterThan(1);
  expect(glowOf(WAVE_COUNT - 1)).toBe(0);
  run(1.05);
  expect(glowOf(WAVE_COUNT - 1)).toBeGreaterThan(1);
  expect(world.isBusy?.()).toBe(true);
  run(2);
  expect(brightest()).toBe(0);
  expect(world.isBusy?.()).toBe(false);
});

test('is dark when the visitor comes back', () => {
  stage.press([0, 0, 0]);
  world.leave();
  expect(brightest()).toBe(0);
});

describe('with reduced motion', () => {
  beforeEach(() => open(true));

  test('all waves light up evenly for a while, and frames are asked for until they rest', () => {
    stage.press([0, 0, 0]);
    expect(new Set(Array.from({ length: WAVE_COUNT }, (_, wave) => glowOf(wave)))).toEqual(new Set([1]));
    expect(frames).toBe(1);
    run(3);
    expect(brightest()).toBe(0);
  });
});
