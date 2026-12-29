import { expect, test } from 'vitest';
import { timePlayed } from './time-played.ts';

const born = new Date('1986-12-09T14:04:00+01:00');
const at = (now: string) => timePlayed(born, new Date(now));

test('counts the whole life and the time since the last birthday', () => {
  expect(at('2026-12-29T17:16:09Z')).toEqual({
    level: 40,
    totalSeconds: 14_630 * 86_400 + 4 * 3600 + 12 * 60 + 9,
    levelSeconds: 20 * 86_400 + 4 * 3600 + 12 * 60 + 9,
  });
});

test('gains a level at the minute of birth', () => {
  expect(at('2026-12-09T13:03:59Z').level).toBe(39);
  expect(at('2026-12-09T13:04:00Z')).toMatchObject({ level: 40, levelSeconds: 0 });
});
