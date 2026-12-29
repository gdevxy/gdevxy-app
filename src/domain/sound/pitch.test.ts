import { expect, test } from 'vitest';
import { pitchAfter } from './pitch.ts';

test.each([Infinity, 5, 1])('%d seconds apart is the lowest note', (gap) => {
  expect(pitchAfter(gap)).toBeCloseTo(196);
});

test.each([1 / 8, 1 / 30, 0])('%d seconds apart is the highest note', (gap) => {
  expect(pitchAfter(gap)).toBeCloseTo(1568);
});

test('twice the pace is an octave higher', () => {
  expect(pitchAfter(1 / 2)).toBeCloseTo(392);
  expect(pitchAfter(1 / 4)).toBeCloseTo(784);
});

test('only plays notes of the pentatonic scale', () => {
  for (let gap = 0.1; gap < 1.2; gap += 0.01) {
    const semitones = Math.round(12 * Math.log2(pitchAfter(gap) / 196)) % 12;
    expect([0, 2, 4, 7, 9]).toContain(semitones);
  }
});
