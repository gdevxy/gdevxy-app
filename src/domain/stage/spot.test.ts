import { describe, expect, test } from 'vitest';
import { spotBetween, spotIn } from './spot.ts';

const stage = { left: 700, top: 100, width: 600, height: 800 };

describe('spotIn', () => {
  test('puts a shape in the middle of its stage, no wider than it', () => {
    const spot = spotIn(stage, 'axonia');
    expect(spot).toMatchObject({ x: 1000, y: 500 });
    expect(spot.scale).toBeGreaterThan(250);
    expect(spot.scale * 2 * (1.3 / 1.5)).toBeLessThanOrEqual(600);
  });

  test('a low stage makes the shape smaller', () => {
    expect(spotIn({ ...stage, height: 300 }, 'axonia').scale).toBeLessThan(200);
  });

  test.each([
    ['tall', { ...stage, width: 370, height: 460 }],
    ['wide', { ...stage, width: 660, height: 290 }],
  ])('the terminal has room for a pane as large as its %s stage', (_, area) => {
    const unit = spotIn(area, 'claude-plus').scale / 1.5;
    expect(Math.max(area.width, area.height) / 2 / unit).toBeLessThan(1.45);
  });

  test('the ground runs past both sides of its stage and ends at the bottom', () => {
    const wide = { left: 0, top: 200, width: 1440, height: 700 };
    const { x, y, scale } = spotIn(wide, 'drop');
    expect(x).toBe(720);
    expect(scale).toBeGreaterThan(720);
    expect(y).toBeLessThan(900);
    expect(y + scale).toBeGreaterThan(900);
  });
});

describe('spotBetween', () => {
  const from = { x: 1000, y: -100, scale: 100 };
  const to = { x: 400, y: 700, scale: 400 };

  test('starts at one stage and ends at the other', () => {
    expect(spotBetween(from, to, 0)).toEqual(from);
    expect(spotBetween(from, to, 1)).toEqual(to);
  });

  test('is on the way in between, and grows evenly to the eye', () => {
    const { x, y, scale } = spotBetween(from, to, 0.5);
    expect([x, y]).toEqual([700, 300]);
    expect(scale).toBeCloseTo(200);
  });

  test('hurries past the words between two stages that lie above each other', () => {
    const above = { x: 200, y: 0, scale: 200 };
    const below = { x: 200, y: 1000, scale: 200 };
    const at = (share: number) => spotBetween(above, below, share).y;
    expect(at(0)).toBe(0);
    expect(at(0.05)).toBeLessThan(50);
    expect(at(0.5)).toBeGreaterThan(800);
    expect(at(0.8)).toBe(1000);
    expect(at(1)).toBe(1000);
  });

  test('comes down on the ground more slowly, since that lies below the words of its own world', () => {
    const above = { x: 200, y: 0, scale: 200 };
    const ground = { x: 200, y: 1000, scale: 200, belowWords: true };
    const at = (share: number) => spotBetween(above, ground, share).y;
    expect(at(0)).toBe(0);
    expect(at(0.5)).toBeGreaterThan(600);
    expect(at(0.5)).toBeLessThan(750);
    expect(at(1)).toBe(1000);
  });
});
