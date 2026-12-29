import { describe, expect, test } from 'vitest';
import { labelsVisible } from './labels.ts';

describe('labelsVisible', () => {
  test('holding Alt shows the labels and releasing it hides them', () => {
    expect(labelsVisible(false, { type: 'down', key: 'Alt', alt: true })).toBe(true);
    expect(labelsVisible(true, { type: 'up', key: 'Alt' })).toBe(false);
  });

  test.each([
    ['AltGraph', { type: 'down', key: 'AltGraph', alt: true }],
    ['Alt with Ctrl', { type: 'down', key: 'Alt', alt: true, ctrl: true }],
    ['Alt while typing', { type: 'down', key: 'Alt', alt: true, typing: true }],
    ['another key', { type: 'down', key: 'a' }],
  ] as const)('%s does not show them', (_, event) => {
    expect(labelsVisible(false, event)).toBe(false);
  });

  test('other keys leave shown labels alone', () => {
    expect(labelsVisible(true, { type: 'down', key: 'Tab', alt: true })).toBe(true);
    expect(labelsVisible(true, { type: 'up', key: 'Shift', alt: true })).toBe(true);
  });

  test('any key hides them once Alt is no longer held', () => {
    expect(labelsVisible(true, { type: 'up', key: 'Meta', alt: false })).toBe(false);
    expect(labelsVisible(true, { type: 'down', key: 'a', alt: false })).toBe(false);
  });

  test.each(['blur', 'hidden'] as const)('%s hides them', (type) => {
    expect(labelsVisible(true, { type })).toBe(false);
  });
});
