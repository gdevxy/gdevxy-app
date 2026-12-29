import { expect, test } from 'vitest';
import { askedCount } from './device.ts';

test.each([
  ['?particles=10000', 10_000],
  ['?particles=10050', 10_000],
  ['?particles=1', 100],
  ['?particles=999999999', 512 ** 2],
])('%s asks for %i particles', (search, count) => {
  expect(askedCount(search)).toBe(count);
});

test.each(['', '?particles=', '?particles=many', '?particles=-5'])('"%s" asks for nothing', (search) => {
  expect(askedCount(search)).toBeNull();
});
