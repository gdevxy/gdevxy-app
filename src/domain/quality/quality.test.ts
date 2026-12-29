import { describe, expect, test } from 'vitest';
import { createQualityGovernor, initialQuality, type Quality } from './quality.ts';

const laptop: Quality = { count: 102_400, maxPixelRatio: 2 };

function governed(start: Quality) {
  const changes: Quality[] = [];
  const governor = createQualityGovernor(start, (quality) => changes.push(quality));
  const frames = (amount: number, ms: number) => {
    for (let i = 0; i < amount; i++) governor.frame(ms);
  };
  return { changes, governor, frames };
}

describe('initial quality', () => {
  test('a laptop gets the full swarm', () => {
    expect(initialQuality({ coarsePointer: false, width: 1440 })).toEqual(laptop);
  });

  test.each([
    { coarsePointer: true, width: 1366 },
    { coarsePointer: false, width: 799 },
  ])('a touch device or a narrow window gets the light swarm: %o', (device) => {
    expect(initialQuality(device)).toEqual({ count: 30_276, maxPixelRatio: 1.5 });
  });

  test('a width of 800 is wide enough', () => {
    expect(initialQuality({ coarsePointer: false, width: 800 })).toEqual(laptop);
  });
});

describe('quality governor', () => {
  test('sixty slow frames step down to about 60 percent', () => {
    const { changes, frames } = governed(laptop);
    frames(59, 41);
    expect(changes).toEqual([]);
    frames(1, 41);
    expect(changes).toHaveLength(1);
    expect(changes[0]!.count / laptop.count).toBeCloseTo(0.6, 1);
    expect(changes[0]!.maxPixelRatio).toBe(2);
  });

  test('each level is judged on its own sixty frames', () => {
    const { changes, frames } = governed(laptop);
    frames(119, 50);
    expect(changes).toHaveLength(1);
    frames(1, 50);
    expect(changes).toHaveLength(2);
  });

  test('every count is a square and the floor is 10,000', () => {
    const { changes, frames } = governed(laptop);
    frames(2_000, 50);
    expect(changes.every(({ count }) => Number.isInteger(Math.sqrt(count)))).toBe(true);
    expect(changes.at(-1)!.count).toBe(10_000);
    expect(changes.filter(({ count }) => count === 10_000)).toHaveLength(1);
  });

  test.each([
    ['locked to 30 frames per second to save battery', 1000 / 30],
    ['at exactly 40 ms', 40],
  ])('a device %s keeps its particles', (_, ms) => {
    const { changes, frames } = governed(laptop);
    frames(300, ms);
    expect(changes).toEqual([]);
  });

  test('one slow frame changes nothing', () => {
    const { changes, frames } = governed(laptop);
    frames(100, 16.7);
    frames(1, 240);
    frames(100, 16.7);
    expect(changes).toEqual([]);
  });

  test('a gap over 250 ms is not a frame, and starts the count again', () => {
    const { changes, governor, frames } = governed(laptop);
    frames(59, 50);
    governor.frame(5_000);
    frames(59, 50);
    expect(changes).toEqual([]);
    expect(governor.averageMs()).toBeCloseTo(50);
  });

  test('the average follows the latest sixty frames and survives a step down', () => {
    const { governor, frames } = governed(laptop);
    expect(governor.averageMs()).toBe(0);
    frames(60, 10);
    frames(30, 20);
    expect(governor.averageMs()).toBeCloseTo(15);
    frames(60, 60);
    expect(governor.averageMs()).toBeGreaterThan(40);
  });
});
