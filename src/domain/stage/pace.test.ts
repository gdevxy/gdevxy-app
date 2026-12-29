import { expect, test } from 'vitest';
import { morphAt, withoutMorph } from './pace.ts';

test('a world holds still for a good part of its section', () => {
  expect(morphAt(0)).toBe(0);
  expect(morphAt(0.2)).toBe(0);
  expect(morphAt(0.8)).toBe(1);
  expect(morphAt(1)).toBe(1);
});

test('the change happens in between, evenly around the middle', () => {
  expect(morphAt(0.5)).toBeCloseTo(0.5);
  expect(morphAt(0.4) + morphAt(0.6)).toBeCloseTo(1);
  const steps = Array.from({ length: 101 }, (_, step) => morphAt(step / 100));
  expect(steps).toEqual(steps.toSorted((a, b) => a - b));
});

test('without a morph, the world on screen is shown whole', () => {
  expect(withoutMorph({ from: 'card', to: 'axonia', progress: 0.4 })).toEqual({
    from: 'card',
    to: 'card',
    progress: 0,
  });
  expect(withoutMorph({ from: 'card', to: 'axonia', progress: 0.6 })).toEqual({
    from: 'axonia',
    to: 'axonia',
    progress: 0,
  });
});
