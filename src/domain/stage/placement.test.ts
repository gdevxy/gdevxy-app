import { describe, expect, test } from 'vitest';
import { currentWorld, placementAt } from './placement.ts';

const sections = [
  { id: 'card', top: 0, height: 800 },
  { id: 'axonia', top: 800, height: 1200 },
  { id: 'drop', top: 2000, height: 800 },
] as const;
const viewport = 800;
const scrollToMiddle = (top: number, height: number) => top + height / 2 - viewport / 2;

describe('placementAt', () => {
  test('the top of the page is the card', () => {
    expect(placementAt(0, viewport, sections)).toEqual({ from: 'card', to: 'card', progress: 0 });
  });

  test.each(sections)('the middle of the $id section is exactly that world', ({ id, top, height }) => {
    expect(placementAt(scrollToMiddle(top, height), viewport, sections)).toEqual({
      from: id,
      to: id,
      progress: 0,
    });
  });

  test('halfway between two middles is half a morph', () => {
    expect(placementAt(500, viewport, sections)).toEqual({ from: 'card', to: 'axonia', progress: 0.5 });
  });

  test('progress grows from the section above to the one below', () => {
    expect(placementAt(250, viewport, sections)).toEqual({ from: 'card', to: 'axonia', progress: 0.25 });
  });

  test('positions beyond both ends are clamped', () => {
    expect(placementAt(-300, viewport, sections)).toEqual({ from: 'card', to: 'card', progress: 0 });
    expect(placementAt(9000, viewport, sections)).toEqual({ from: 'drop', to: 'drop', progress: 0 });
  });

  test('one section alone is always on screen', () => {
    const alone = [{ id: 'gemumasuta', top: 0, height: 800 }] as const;
    for (const scrollY of [-100, 0, 400, 5000]) {
      expect(placementAt(scrollY, viewport, alone)).toEqual({
        from: 'gemumasuta',
        to: 'gemumasuta',
        progress: 0,
      });
    }
  });
});

describe('currentWorld', () => {
  test('is the world being left until halfway, then the one being reached', () => {
    expect(currentWorld({ from: 'card', to: 'axonia', progress: 0.49 })).toBe('card');
    expect(currentWorld({ from: 'card', to: 'axonia', progress: 0.5 })).toBe('axonia');
  });
});
