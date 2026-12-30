import { beforeEach, describe, expect, test, vi } from 'vitest';
import { NO_ROTATION, ORIGIN, type Quat } from '../domain/geometry/vector.ts';
import type { Shape } from '../domain/matter/shape.ts';
import type { Placement } from '../domain/stage/placement.ts';
import { WORLD_IDS, type WorldId } from '../domain/stage/world-id.ts';
import { morphAt } from '../domain/stage/pace.ts';
import { createDirector, type Director } from './director.ts';
import { createFakeStage, type FakeStage } from './testing/fake-stage.ts';
import { createFakeSwarm, type FakeSwarm } from './testing/fake-swarm.ts';
import { createFakeWorkshop } from './testing/fake-workshop.ts';
import type { WorldContext, WorldFactory } from './worlds/world.ts';

const UPSIDE_DOWN: Quat = [0, 0, 1, 0];
const emptyShape = (): Shape => ({ positions: new Float32Array(16), colors: new Float32Array(16) });
const byWorld = <T>(make: (id: WorldId) => T) =>
  Object.fromEntries(WORLD_IDS.map((id) => [id, make(id)])) as Record<WorldId, T>;

let swarm: FakeSwarm;
let story: string[];
let shapes: Record<WorldId, Shape>;
let busy: WorldId | null;
let contexts: Partial<Record<WorldId, WorldContext>>;
let stages: Record<WorldId, FakeStage>;
let director: Director;
let deliveries: Map<WorldId, () => void>;
let refusals: Map<WorldId, (reason: unknown) => void>;
const requestFrame = vi.fn();
const giveUp = vi.fn();

const recording =
  (id: WorldId): WorldFactory =>
  (context) => {
    contexts[id] = context;
    return {
      id,
      shape() {
        story.push(`shape ${id}`);
        return new Promise((resolve, reject) => {
          deliveries.set(id, () => resolve(shapes[id]));
          refusals.set(id, reject);
        });
      },
      enter: () => story.push(`enter ${id}`),
      leave: () => story.push(`leave ${id}`),
      update: (seconds) => story.push(`update ${id} ${seconds}`),
      isBusy: () => busy === id,
    };
  };

const open = (reducedMotion = false) =>
  createDirector({
    swarm,
    worlds: byWorld(recording),
    stages,
    announcer: { announce() {} },
    random: () => 0.5,
    reducedMotion,
    workshop: createFakeWorkshop(() => 0.5),
    requestFrame,
    giveUp,
  });

const whole = (id: WorldId): Placement => ({ from: id, to: id, progress: 0 });

async function deliver(id: WorldId): Promise<void> {
  await vi.waitFor(() => expect(deliveries.has(id)).toBe(true));
  deliveries.get(id)!();
  deliveries.delete(id);
  await Promise.resolve();
}

async function deliverAll(): Promise<void> {
  director.prepare(whole('card'));
  // oxlint-disable-next-line no-await-in-loop -- each shape is ordered when the one before has arrived
  for (const id of WORLD_IDS) await deliver(id);
}

/** What a visitor sees at `placement` for some seconds. */
function stay(placement: Placement, seconds: number): void {
  for (let frame = 0; frame < seconds * 60; frame++) {
    director.direct(placement);
    director.update(1 / 60);
  }
}

const made = () => story.filter((event) => event.startsWith('shape')).map((event) => event.slice(6));
const visits = () => story.filter((event) => /^(enter|leave)/.test(event));

beforeEach(async () => {
  swarm = createFakeSwarm();
  story = [];
  busy = null;
  contexts = {};
  deliveries = new Map();
  refusals = new Map();
  shapes = byWorld(emptyShape);
  stages = byWorld(createFakeStage);
  requestFrame.mockClear();
  giveUp.mockClear();
  director = open();
  await deliverAll();
});

describe('direct', () => {
  test('shows one world whole', () => {
    director.direct({ from: 'card', to: 'card', progress: 0 });
    expect(swarm).toMatchObject({ from: shapes.card, progress: 0 });
    expect(director.current).toBe('card');
    expect(visits()).toEqual(['enter card']);
  });

  test('holds a world near its section and morphs in between', () => {
    director.direct({ from: 'card', to: 'axonia', progress: 0.1 });
    expect(swarm).toMatchObject({ from: shapes.card, to: shapes.axonia, progress: 0 });
    director.direct({ from: 'card', to: 'axonia', progress: 0.5 });
    expect(swarm.progress).toBeCloseTo(0.5);
    director.direct({ from: 'card', to: 'axonia', progress: 0.95 });
    expect(swarm.progress).toBe(1);
  });

  test('arriving exactly at a world keeps the shapes in place', () => {
    director.direct({ from: 'card', to: 'axonia', progress: 0.9 });
    director.direct({ from: 'axonia', to: 'axonia', progress: 0 });
    expect(swarm).toMatchObject({ from: shapes.card, to: shapes.axonia, progress: 1 });
  });

  test('enters and leaves once per change of world', () => {
    for (const progress of [0, 0.2, 0.49, 0.5, 0.6, 1, 0.7, 0.5, 0.4]) {
      director.direct({ from: 'card', to: 'axonia', progress });
    }
    expect(visits()).toEqual(['enter card', 'leave card', 'enter axonia', 'leave axonia', 'enter card']);
  });

  test('jumps over the worlds in between', () => {
    director.direct({ from: 'card', to: 'card', progress: 0 });
    director.direct({ from: 'drop', to: 'drop', progress: 0 });
    expect(visits()).toEqual(['enter card', 'leave card', 'enter drop']);
    expect(swarm[swarm.progress === 1 ? 'to' : 'from']).toBe(shapes.drop);
  });

  test('makes each shape once', () => {
    director.direct({ from: 'card', to: 'axonia', progress: 0.3 });
    director.direct({ from: 'card', to: 'axonia', progress: 0.4 });
    expect(made()).toEqual(WORLD_IDS);
  });
});

test('only the current world is updated', () => {
  director.update(0.1);
  director.direct({ from: 'card', to: 'axonia', progress: 0.4 });
  director.update(0.2);
  director.direct({ from: 'card', to: 'axonia', progress: 0.6 });
  director.update(0.3);
  expect(story.filter((event) => event.startsWith('update'))).toEqual([
    'update card 0.2',
    'update axonia 0.3',
  ]);
});

const dieInMotion = () => {
  director.direct({ from: 'gemumasuta', to: 'gemumasuta', progress: 0 });
  const held = contexts.gemumasuta!.swarm;
  held.setTransform(UPSIDE_DOWN, [0, 1, 0]);
  held.setGlow(3, 1);
  held.setGlow(9, 0.5);
  held.setRelease(new Uint8Array(4));
  held.setWave(1);
  return held;
};

describe('what a world does to the swarm', () => {
  test('reaches it unchanged while the world is whole', () => {
    dieInMotion();
    expect(swarm).toMatchObject({ rotation: UPSIDE_DOWN, offset: [0, 1, 0], wave: 1 });
    expect([...swarm.glow]).toEqual([
      [3, 1],
      [9, 0.5],
    ]);
  });

  test('eases off on the way out, so that nothing jumps when the world changes', () => {
    dieInMotion();
    director.direct({ from: 'gemumasuta', to: 'claude-plus', progress: 0.4 });
    expect(swarm.wave).toBeGreaterThan(0);
    expect(swarm.wave).toBeLessThan(1);
    expect(Math.hypot(...swarm.rotation)).toBeCloseTo(1);
    director.direct({ from: 'gemumasuta', to: 'claude-plus', progress: 0.4999 });
    expect(swarm.wave).toBeCloseTo(0, 2);
    expect(swarm.offset[1]).toBeCloseTo(0, 2);
    expect(Math.abs(swarm.rotation[3])).toBeCloseTo(1, 2);
  });

  test('is undone when the world is left', () => {
    dieInMotion();
    director.direct({ from: 'claude-plus', to: 'claude-plus', progress: 0 });
    expect(swarm).toMatchObject({ rotation: NO_ROTATION, offset: ORIGIN, release: null, wave: 0 });
    expect(swarm.glow.size).toBe(0);
  });

  test('is ignored once the world has been left', () => {
    const held = dieInMotion();
    director.direct({ from: 'claude-plus', to: 'claude-plus', progress: 0 });
    held.setWave(1);
    held.setGlow(3, 1);
    held.burst(ORIGIN, 1);
    held.setTransform(UPSIDE_DOWN, ORIGIN);
    expect(swarm).toMatchObject({ rotation: NO_ROTATION, wave: 0, bursts: [] });
    expect(swarm.glow.size).toBe(0);
  });
});

describe('reshape', () => {
  test('replaces the shape on screen, and is remembered', () => {
    director.direct({ from: 'claude-plus', to: 'claude-plus', progress: 0 });
    const fuller = emptyShape();
    contexts['claude-plus']!.reshape(fuller);
    expect(swarm.from).toBe(fuller);
    director.direct({ from: 'gemumasuta', to: 'claude-plus', progress: 0.9 });
    expect(swarm.to).toBe(fuller);
  });
});

describe('the pointer', () => {
  test('pushes the matter of the world on screen', () => {
    director.direct({ from: 'card', to: 'card', progress: 0 });
    stages.axonia.move([1, 1, 0]);
    expect(swarm.pointer).toBeNull();
    stages.card.move([1, 0, 0]);
    expect(swarm.pointer).toEqual([1, 0, 0]);
    director.direct({ from: 'axonia', to: 'axonia', progress: 0 });
    expect(swarm.pointer).toBeNull();
    expect(stages.card.listeners()).toBe(0);
  });

  test('moves nothing when motion is reduced', async () => {
    director = open(true);
    await deliverAll();
    director.direct({ from: 'card', to: 'card', progress: 0 });
    stages.card.move([1, 0, 0]);
    expect(swarm.pointer).toBeNull();
  });
});

describe('while shapes are still being made', () => {
  beforeEach(() => {
    story = [];
    requestFrame.mockClear();
    director = open();
  });

  test('there is nothing to show until the world on screen has its shape', async () => {
    expect(director.prepare(whole('gemumasuta'))).toBe(false);
    director.direct(whole('gemumasuta'));
    expect(director.current).toBeNull();
    await deliver('gemumasuta');
    expect(requestFrame).toHaveBeenCalled();
    expect(director.prepare(whole('gemumasuta'))).toBe(true);
    stay(whole('gemumasuta'), 0.1);
    expect(swarm.from).toBe(shapes.gemumasuta);
    expect(director.current).toBe('gemumasuta');
  });

  test('they are made one at a time, the closest to the visitor first', async () => {
    director.prepare(whole('card'));
    expect(made()).toEqual(['card']);
    director.prepare(whole('dustythready'));
    expect(made()).toEqual(['card']);
    await deliver('card');
    await deliver('dustythready');
    await deliver('claude-plus');
    await deliver('talks');
    expect(made()).toEqual(['card', 'dustythready', 'claude-plus', 'talks', 'gemumasuta']);
  });

  test('the world on screen stays until the next one is there, and then turns into it gradually', async () => {
    director.prepare(whole('card'));
    await deliver('card');
    stay(whole('card'), 0.1);
    stay(whole('drop'), 0.5);
    expect(swarm).toMatchObject({ from: shapes.card, to: shapes.card });
    expect(director.current).toBe('card');

    await deliver('axonia');
    await deliver('drop');
    const steps: number[] = [];
    for (let frame = 0; frame < 120; frame++) {
      stay(whole('drop'), 1 / 60);
      steps.push(swarm.progress);
    }
    expect(swarm).toMatchObject({ from: shapes.card, to: shapes.drop, progress: 1 });
    expect(director.current).toBe('drop');
    const largest = Math.max(...steps.map((step, i) => Math.abs(step - (steps[i - 1] ?? 0))));
    expect(largest).toBeLessThan(0.05);
  });

  test('a morph towards a world without a shape waits, and then catches up with the visitor', async () => {
    const halfway: Placement = { from: 'card', to: 'axonia', progress: 0.6 };
    director.prepare(whole('card'));
    await deliver('card');
    stay(halfway, 0.5);
    expect(swarm).toMatchObject({ from: shapes.card, progress: 0 });
    expect(director.current).toBe('card');
    await deliver('axonia');
    stay(halfway, 0.05);
    expect(swarm).toMatchObject({ from: shapes.card, to: shapes.axonia });
    expect(swarm.progress).toBeLessThan(0.2);
    stay(halfway, 2);
    expect(swarm.progress).toBeCloseTo(morphAt(0.6));
    director.direct({ ...halfway, progress: 0.4 });
    expect(swarm.progress).toBeCloseTo(morphAt(0.4));
  });

  test('a visitor who turns back halfway sees the matter turn back', async () => {
    director.prepare(whole('card'));
    await deliver('card');
    stay(whole('card'), 0.1);
    stay(whole('axonia'), 0.1);
    await deliver('axonia');
    stay(whole('axonia'), 0.2);
    const reached = swarm.progress;
    expect(reached).toBeGreaterThan(0);
    expect(reached).toBeLessThan(1);
    stay(whole('card'), 1 / 60);
    expect(swarm.progress).toBeLessThan(reached);
    expect(swarm.progress).toBeGreaterThan(reached - 0.05);
    stay(whole('card'), 1);
    expect(swarm.progress).toBe(0);
    expect(director.current).toBe('card');
  });

  test('with reduced motion the world on screen is replaced at once', async () => {
    director = open(true);
    director.prepare(whole('card'));
    await deliver('card');
    stay(whole('card'), 0.1);
    stay(whole('axonia'), 0.1);
    requestFrame.mockClear();
    await deliver('axonia');
    expect(requestFrame).toHaveBeenCalled();
    director.direct(whole('axonia'));
    expect(director.current).toBe('axonia');
    expect(swarm[swarm.progress === 1 ? 'to' : 'from']).toBe(shapes.axonia);
  });

  test('a shape that arrives after the end is ignored', async () => {
    director.prepare(whole('card'));
    director.stop();
    await deliver('card');
    expect(made()).toEqual(['card']);
    expect(requestFrame).not.toHaveBeenCalled();
    contexts.card!.reshape(emptyShape());
    expect(requestFrame).not.toHaveBeenCalled();
  });
});

describe('a shape that cannot be made', () => {
  const reason = new Error('No memory left');

  test('ends the swarm, and no other shape is ordered', async () => {
    story = [];
    director = open();
    director.prepare(whole('card'));
    refusals.get('card')!(reason);
    await vi.waitFor(() => expect(giveUp).toHaveBeenCalledExactlyOnceWith(reason));
    director.prepare(whole('drop'));
    expect(made()).toEqual(['card']);
  });

  test('is no news after the end', async () => {
    director = open();
    director.prepare(whole('card'));
    director.stop();
    refusals.get('card')!(reason);
    await new Promise((resolve) => setTimeout(resolve));
    expect(giveUp).not.toHaveBeenCalled();
  });

  test('ends the swarm when a world orders it again too', () => {
    contexts['claude-plus']!.giveUp(reason);
    expect(giveUp).toHaveBeenCalledExactlyOnceWith(reason);
  });
});

test('stopping leaves the current world', () => {
  director.direct({ from: 'card', to: 'card', progress: 0 });
  director.stop();
  expect(visits()).toEqual(['enter card', 'leave card']);
  expect(director.current).toBeNull();
});

test('only the world on screen can be busy', () => {
  busy = 'axonia';
  expect(director.isBusy).toBe(false);
  director.direct({ from: 'card', to: 'card', progress: 0 });
  expect(director.isBusy).toBe(false);
  director.direct({ from: 'axonia', to: 'axonia', progress: 0 });
  expect(director.isBusy).toBe(true);
});
