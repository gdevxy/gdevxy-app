import { beforeEach, expect, test, vi } from 'vitest';
import { seededRandom } from '../../domain/geometry/random.ts';
import type { Shape } from '../../domain/matter/shape.ts';
import type { Unsubscribe } from '../ports/unsubscribe.ts';
import type { Workshop } from '../ports/workshop.ts';
import { createFakeStage, type FakeStage } from '../testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from '../testing/fake-swarm.ts';
import { createFakeTerminal, type FakeTerminal } from '../testing/fake-terminal.ts';
import { createFakeWorkshop } from '../testing/fake-workshop.ts';
import { claudePlus } from './claude-plus.ts';
import type { World } from './world.ts';

let swarm: FakeSwarm;
let stage: FakeStage;
let view: FakeTerminal;
let world: World;
let reshaped: Shape[];
let made: Shape;
let scrolled: number;
let runs: Set<() => void>;
let workshop: Workshop;
const requestFrame = vi.fn();
const giveUp = vi.fn();

const open = async (reducedMotion = false) => {
  swarm = createFakeSwarm(1000);
  stage = createFakeStage();
  view = createFakeTerminal();
  reshaped = [];
  scrolled = 0.5;
  runs = new Set();
  workshop = { ...createFakeWorkshop(seededRandom(1)) };
  requestFrame.mockClear();
  const onRun = (handler: () => void): Unsubscribe => {
    runs.add(handler);
    return () => runs.delete(handler);
  };
  world = claudePlus({
    view,
    session: { onRun },
    stats: () => ({ particles: 51_200, frameMs: 8, bytesLoaded: 0 }),
    scrolled: () => scrolled,
  })({
    swarm,
    stage,
    announcer: { announce() {} },
    random: seededRandom(1),
    workshop,
    reducedMotion,
    reshape: (shape) => reshaped.push(shape),
    requestFrame,
    giveUp,
  });
  made = await world.shape(1000);
  world.enter();
  world.update(0);
};
beforeEach(() => open());

test('the bars follow the page at most twice a second, and no particle moves', () => {
  for (let i = 0; i < 16; i++) {
    scrolled = i / 16;
    world.update(1 / 16);
  }
  expect(reshaped).toHaveLength(2);
  expect(reshaped[1]!.positions).toBe(made.positions);
});

test('bars that show the same are not drawn again', () => {
  for (let i = 0; i < 40; i++) world.update(0.05);
  expect(reshaped).toHaveLength(0);
});

test('asks for frames until late news is shown, and then rests, where nothing else moves', async () => {
  await open(true);
  scrolled = 1;
  world.update(0.1);
  expect(requestFrame).toHaveBeenCalled();
  world.update(0.5);
  requestFrame.mockClear();
  world.update(0.1);
  expect(requestFrame).not.toHaveBeenCalled();
});

test('the frame takes the new size of the terminal', async () => {
  view.frame = { ...view.frame, height: 1.2 };
  world.update(0.6);
  world.update(0.6);
  await vi.waitFor(() => expect(reshaped).toHaveLength(1));
  expect(reshaped[0]!.positions).not.toBe(made.positions);
});

test('the button puts the cursor in the terminal', () => {
  stage.act();
  expect(view.focused).toBe(true);
});

test('the frame glows for a moment when a command runs', () => {
  runs.forEach((run) => run());
  expect(swarm.glow.size).toBe(1);
  for (let i = 0; i < 20; i++) world.update(0.1);
  expect(swarm.glow.size).toBe(0);
});

test('hears nothing after it is left', () => {
  world.leave();
  expect([stage.listeners(), runs.size]).toEqual([0, 0]);
});

test('gives up when the frame cannot be drawn in its new size', async () => {
  const reason = new Error('No memory left');
  Object.assign(workshop, { terminal: () => Promise.reject(reason) });
  view.frame = { ...view.frame, height: 1.2 };
  world.update(0.6);
  await vi.waitFor(() => expect(giveUp).toHaveBeenCalledExactlyOnceWith(reason));
  expect(reshaped).toHaveLength(0);
});
