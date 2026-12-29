import { expect, test } from 'vitest';
import { rollD20 } from '../domain/dice/roll.ts';
import { systemDice } from './system-dice.ts';

test('gives unsigned 32-bit whole numbers that differ', () => {
  const values = Array.from({ length: 100 }, systemDice);
  expect(values.every((value) => Number.isInteger(value) && value >= 0 && value < 2 ** 32)).toBe(true);
  expect(new Set(values).size).toBeGreaterThan(90);
});

test('rolls every face of a d20', () => {
  const faces = new Set(Array.from({ length: 2_000 }, () => rollD20(systemDice)));
  expect([...faces].toSorted((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
});
